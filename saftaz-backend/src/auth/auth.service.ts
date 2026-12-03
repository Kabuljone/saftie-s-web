import { ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuthProvider, Role, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { AuditService } from '../common/audit.service';
import { OAuthService } from './oauth.service';
import { IssuedTokens, TokenService } from './token.service';

export { WELCOME_BONUS_POINTS } from '../users/users.service';

interface SessionMeta {
  userAgent?: string | null;
  ip?: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly oauth: OAuthService,
    private readonly users: UsersService,
    private readonly tokens: TokenService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Sign in (or sign up) with Google / Discord. A first login creates the account with
   * onboarded=false; the welcome bonus is granted when the viewer finishes /welcome.
   */
  async loginWithOAuth(provider: OAuthProvider, code: string, meta: SessionMeta): Promise<{ user: User; tokens: IssuedTokens; isNew: boolean }> {
    const { tokens: providerTokens, profile } = await this.oauth.exchangeCode(provider, code);
    const { user, isNew } = await this.users.upsertFromOAuth(provider, profile, providerTokens);
    if (user.isBanned || user.deletedAt) throw new ForbiddenException('This account has been suspended');
    await this.audit.log({
      actorId: user.id,
      action: isNew ? `auth.signup.${provider}` : `auth.login.${provider}`,
      entityType: 'user',
      entityId: user.id,
      ip: meta.ip,
    });
    return { user, isNew, tokens: await this.tokens.issue(user.id, user.role, meta) };
  }

  /** Local/dev only: sign in as any e-mail without OAuth. Never available in production. */
  devLoginEnabled(): boolean {
    return this.config.get('NODE_ENV') !== 'production' && process.env.NODE_ENV !== 'production' && this.config.get('DEV_LOGIN_ENABLED') === 'true';
  }

  async devLogin(email: string, username: string | undefined, meta: SessionMeta) {
    const normalized = email.toLowerCase();
    let user = await this.prisma.user.findUnique({ where: { email: normalized } });
    if (!user) {
      user = await this.prisma.$transaction(async (tx) =>
        tx.user.create({
          data: {
            email: normalized,
            username: await this.users.uniqueUsername(username || normalized.split('@')[0], tx),
            role: this.users.isAdminEmail(normalized) ? Role.ADMIN : Role.VIEWER,
            // Dev accounts skip the sign-up step.
            onboarded: true,
            termsAcceptedAt: new Date(),
          },
        }),
      );
      await this.users.grantWelcome(user);
    }
    if (user.isBanned || user.deletedAt) throw new ForbiddenException('This account has been suspended');
    return { user, tokens: await this.tokens.issue(user.id, user.role, meta) };
  }
}
