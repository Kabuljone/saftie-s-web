import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthedRequest } from '../common/types';
import { ACCESS_COOKIE } from './auth.constants';
import { TokenService } from './token.service';

/**
 * Global, non-blocking authentication guard: if a valid access token is present
 * (Authorization: Bearer … or the `saftaz_at` httpOnly cookie) the user is loaded
 * and attached to `req.user`. Enforcement happens in RolesGuard.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly tokens: TokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== 'http') return true;
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const token = JwtAuthGuard.extractToken(req);
    if (!token) return true;

    const payload = this.tokens.verifyAccess(token);
    if (!payload) return true;

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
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
    });
    if (user && !user.isBanned && !user.deletedAt) {
      const { isBanned: _banned, deletedAt: _deleted, ...authUser } = user;
      req.user = authUser;
    }
    return true;
  }

  static extractToken(req: AuthedRequest): string | null {
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) return header.slice(7).trim() || null;
    const cookie = (req.cookies as Record<string, string> | undefined)?.[ACCESS_COOKIE];
    return cookie || null;
  }
}
