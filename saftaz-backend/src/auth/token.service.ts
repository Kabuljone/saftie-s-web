import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthMethod, Role, Session } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { randomToken, sha256 } from '../common/utils/crypto.util';
import { REFRESH_TTL_SECONDS, SESSION_MAX_SECONDS } from './auth.constants';

export interface AccessPayload {
  sub: string;
  role: Role;
  /** Session id (sessions table); checked on every request. */
  sid: string;
  typ: 'access';
}

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  accessExpiresIn: number;
  refreshExpiresIn: number;
  sessionId: string;
}

export interface SessionMeta {
  userAgent?: string | null;
  ip?: string | null;
}

export interface StartSession extends SessionMeta {
  method: AuthMethod;
  deviceId?: string | null;
}

export type SessionState = 'active' | 'expired' | 'revoked';

/** Requests that count as user activity refresh `last_activity_at` at most this often. */
const TOUCH_EVERY_MS = 15_000;

export const SESSION_EXPIRED = { message: 'Your session ended. Please sign in again.', code: 'SESSION_EXPIRED' } as const;

/**
 * Server-side sessions. Each sign-in creates a `sessions` row; the JWT access token carries its id
 * (`sid`) and every request checks the row (revoked, past expires_at, or idle longer than
 * SESSION_IDLE_SECONDS). Refresh tokens are rotating, stored as SHA-256 only, and belong to a
 * session; reusing a rotated one revokes every session of the user (token theft detection).
 */
@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /** Inactivity limit in seconds (default 300 = 5 minutes). */
  get idleSeconds(): number {
    const v = Number(this.config.get('SESSION_IDLE_SECONDS'));
    return Number.isFinite(v) && v >= 30 ? v : 300;
  }

  signAccess(userId: string, role: Role, sessionId: string): string {
    const payload: AccessPayload = { sub: userId, role, sid: sessionId, typ: 'access' };
    return this.jwt.sign(payload, { expiresIn: SESSION_MAX_SECONDS });
  }

  verifyAccess(token: string): AccessPayload | null {
    try {
      const payload = this.jwt.verify<AccessPayload>(token);
      return payload.typ === 'access' && typeof payload.sid === 'string' ? payload : null;
    } catch {
      return null;
    }
  }

  /** Starts a new session (any sign-in method) and returns its tokens. */
  async issue(userId: string, role: Role, meta: StartSession): Promise<IssuedTokens> {
    const session = await this.prisma.session.create({
      data: {
        userId,
        method: meta.method,
        deviceId: meta.deviceId ?? null,
        ip: meta.ip ?? null,
        userAgent: meta.userAgent?.slice(0, 512) ?? null,
        expiresAt: new Date(Date.now() + SESSION_MAX_SECONDS * 1000),
      },
    });
    return this.tokensFor(session, role, meta);
  }

  private async tokensFor(session: Session, role: Role, meta: SessionMeta): Promise<IssuedTokens> {
    const refreshToken = randomToken();
    const refreshTtl = Math.min(REFRESH_TTL_SECONDS, Math.max(60, Math.round((session.expiresAt.getTime() - Date.now()) / 1000)));
    await this.prisma.refreshToken.create({
      data: {
        userId: session.userId,
        sessionId: session.id,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + refreshTtl * 1000),
        userAgent: meta.userAgent?.slice(0, 512) ?? null,
        ip: meta.ip ?? null,
      },
    });
    return {
      accessToken: this.signAccess(session.userId, role, session.id),
      refreshToken,
      accessExpiresIn: SESSION_MAX_SECONDS,
      refreshExpiresIn: refreshTtl,
      sessionId: session.id,
    };
  }

  /** active / expired (idle or past its maximum age) / revoked. */
  state(session: Pick<Session, 'revokedAt' | 'expiresAt' | 'lastActivityAt'>, now = Date.now()): SessionState {
    if (session.revokedAt) return 'revoked';
    if (session.expiresAt.getTime() <= now) return 'expired';
    if (now - session.lastActivityAt.getTime() > this.idleSeconds * 1000) return 'expired';
    return 'active';
  }

  /** True when the token's session exists, belongs to its user and is still active (Socket.IO). */
  async isActive(payload: AccessPayload): Promise<boolean> {
    const session = await this.prisma.session.findUnique({ where: { id: payload.sid } });
    return !!session && session.userId === payload.sub && this.state(session) === 'active';
  }

  /** Records user activity (throttled to one write per 15 s per session). Returns the idle deadline. */
  async touch(sessionId: string, force = false): Promise<Date> {
    const now = new Date();
    await this.prisma.session.updateMany({
      where: {
        id: sessionId,
        revokedAt: null,
        ...(force ? {} : { lastActivityAt: { lt: new Date(now.getTime() - TOUCH_EVERY_MS) } }),
      },
      data: { lastActivityAt: now },
    });
    return new Date(now.getTime() + this.idleSeconds * 1000);
  }

  async rotate(refreshToken: string, meta: SessionMeta = {}): Promise<IssuedTokens & { userId: string }> {
    const tokenHash = sha256(refreshToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { session: true, user: { select: { id: true, role: true, isBanned: true, deletedAt: true } } },
    });
    if (!existing) throw new UnauthorizedException('Invalid refresh token');

    if (existing.revokedAt) {
      // Refresh token reuse: assume it was stolen and end every session of this user.
      await this.revokeAllForUser(existing.userId, 'token_reuse');
      throw new UnauthorizedException('Refresh token has been revoked');
    }
    if (existing.expiresAt < new Date() || existing.user.isBanned || existing.user.deletedAt) {
      throw new UnauthorizedException(SESSION_EXPIRED);
    }
    const state = this.state(existing.session);
    if (state !== 'active') {
      if (state === 'expired') await this.revokeSession(existing.sessionId, 'idle');
      throw new UnauthorizedException(SESSION_EXPIRED);
    }

    // Atomically revoke the old token; if another request already rotated it, fail.
    const revoked = await this.prisma.refreshToken.updateMany({
      where: { id: existing.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (revoked.count !== 1) throw new UnauthorizedException('Refresh token has been revoked');

    const tokens = await this.tokensFor(existing.session, existing.user.role, meta);
    return { ...tokens, userId: existing.user.id };
  }

  /** Logout with the refresh token (when the access token is already gone). */
  async revoke(refreshToken: string, reason = 'logout'): Promise<void> {
    const rt = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(refreshToken) }, select: { sessionId: true } });
    if (rt) await this.revokeSession(rt.sessionId, reason);
  }

  async revokeSession(sessionId: string, reason: string): Promise<void> {
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.session.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: now, revokeReason: reason } }),
      this.prisma.refreshToken.updateMany({ where: { sessionId, revokedAt: null }, data: { revokedAt: now } }),
    ]);
  }

  /** Ends every session of a user, optionally keeping the current one. */
  async revokeAllForUser(userId: string, reason: string, exceptSessionId?: string): Promise<void> {
    const now = new Date();
    const except = exceptSessionId ? { NOT: { id: exceptSessionId } } : {};
    const exceptRt = exceptSessionId ? { NOT: { sessionId: exceptSessionId } } : {};
    await this.prisma.$transaction([
      this.prisma.session.updateMany({ where: { userId, revokedAt: null, ...except }, data: { revokedAt: now, revokeReason: reason } }),
      this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null, ...exceptRt }, data: { revokedAt: now } }),
    ]);
  }
}
