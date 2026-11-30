import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { randomToken, sha256 } from '../common/utils/crypto.util';
import { ACCESS_TTL_SECONDS, REFRESH_TTL_SECONDS } from './auth.constants';

export interface AccessPayload {
  sub: string;
  role: Role;
  typ: 'access';
}

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  accessExpiresIn: number;
  refreshExpiresIn: number;
}

interface SessionMeta {
  userAgent?: string | null;
  ip?: string | null;
}

/**
 * Issues short-lived JWT access tokens and long-lived rotating refresh tokens.
 * Only SHA-256 hashes of refresh tokens are stored. Reusing a rotated (revoked)
 * refresh token revokes every session of that user (token theft detection).
 */
@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  signAccess(userId: string, role: Role): string {
    const payload: AccessPayload = { sub: userId, role, typ: 'access' };
    return this.jwt.sign(payload, { expiresIn: ACCESS_TTL_SECONDS });
  }

  verifyAccess(token: string): AccessPayload | null {
    try {
      const payload = this.jwt.verify<AccessPayload>(token);
      return payload.typ === 'access' ? payload : null;
    } catch {
      return null;
    }
  }

  async issue(userId: string, role: Role, meta: SessionMeta = {}): Promise<IssuedTokens> {
    const refreshToken = randomToken();
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TTL_SECONDS * 1000),
        userAgent: meta.userAgent?.slice(0, 512) ?? null,
        ip: meta.ip ?? null,
      },
    });
    return {
      accessToken: this.signAccess(userId, role),
      refreshToken,
      accessExpiresIn: ACCESS_TTL_SECONDS,
      refreshExpiresIn: REFRESH_TTL_SECONDS,
    };
  }

  async rotate(refreshToken: string, meta: SessionMeta = {}): Promise<IssuedTokens & { userId: string }> {
    const tokenHash = sha256(refreshToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, role: true, isBanned: true } } },
    });
    if (!existing) throw new UnauthorizedException('Invalid refresh token');

    if (existing.revokedAt) {
      // Refresh token reuse: assume it was stolen and end every session of this user.
      await this.revokeAllForUser(existing.userId);
      throw new UnauthorizedException('Refresh token has been revoked');
    }
    if (existing.expiresAt < new Date() || existing.user.isBanned) {
      throw new UnauthorizedException('Session expired');
    }

    // Atomically revoke the old token; if another request already rotated it, fail.
    const revoked = await this.prisma.refreshToken.updateMany({
      where: { id: existing.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (revoked.count !== 1) throw new UnauthorizedException('Refresh token has been revoked');

    const tokens = await this.issue(existing.user.id, existing.user.role, meta);
    return { ...tokens, userId: existing.user.id };
  }

  async revoke(refreshToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
