import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthedRequest } from '../common/types';
import { ACCESS_COOKIE } from './auth.constants';
import { clearSessionCookies } from './cookies.util';
import { TokenService } from './token.service';

/** Methods that are a user action (and so count as activity). Background polling uses GET. */
const ACTIVE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Global, non-blocking authentication guard: if a valid access token is present
 * (Authorization: Bearer … or the `saftaz_at` httpOnly cookie) its session is checked in the DB
 * (not revoked, not past its maximum age, not idle longer than SESSION_IDLE_SECONDS) and the user
 * is attached to `req.user`. An idle session is revoked here and its cookies cleared; protected
 * routes then answer 401 SESSION_EXPIRED. Enforcement happens in RolesGuard.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly tokens: TokenService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== 'http') return true;
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const token = JwtAuthGuard.extractToken(req);
    if (!token) return true;

    const payload = this.tokens.verifyAccess(token);
    if (!payload) return true;

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            username: true,
            avatarUrl: true,
            role: true,
            onboarded: true,
            createdAt: true,
            isBanned: true,
            deletedAt: true,
          },
        },
      },
    });
    if (!session || session.userId !== payload.sub) return this.expired(ctx, req);

    const state = this.tokens.state(session);
    if (state !== 'active') {
      if (state === 'expired') await this.tokens.revokeSession(session.id, 'idle');
      return this.expired(ctx, req);
    }

    const { isBanned, deletedAt, ...authUser } = session.user;
    if (isBanned || deletedAt) {
      await this.tokens.revokeSession(session.id, 'banned');
      return this.expired(ctx, req);
    }
    req.user = authUser;
    req.sessionId = session.id;
    if (ACTIVE_METHODS.has(req.method)) await this.tokens.touch(session.id);
    return true;
  }

  private expired(ctx: ExecutionContext, req: AuthedRequest): boolean {
    req.authError = 'SESSION_EXPIRED';
    clearSessionCookies(ctx.switchToHttp().getResponse<Response>(), this.config);
    return true;
  }

  static extractToken(req: AuthedRequest): string | null {
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) return header.slice(7).trim() || null;
    const cookie = (req.cookies as Record<string, string> | undefined)?.[ACCESS_COOKIE];
    return cookie || null;
  }
}
