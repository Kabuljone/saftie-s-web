import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuthProvider, Role, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { PointsService } from '../community/points.service';
import { StreamerContextService } from '../common/streamer-context.service';
import { AuditService } from '../common/audit.service';
import { OAuthService } from './oauth.service';
import { IssuedTokens, TokenService } from './token.service';

export const WELCOME_BONUS_POINTS = 100;

interface SessionMeta {
  userAgent?: string | null;
  ip?: string | null;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly oauth: OAuthService,
    private readonly users: UsersService,
    private readonly tokens: TokenService,
    private readonly points: PointsService,
    private readonly streamers: StreamerContextService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  async loginWithOAuth(provider: OAuthProvider, code: string, meta: SessionMeta): Promise<{ user: User; tokens: IssuedTokens }> {
    const { tokens: providerTokens, profile } = await this.oauth.exchangeCode(provider, code);
    const { user, isNew } = await this.users.upsertFromOAuth(provider, profile, providerTokens);
    if (user.isBanned) throw new ForbiddenException('This account has been suspended');
    if (isNew) await this.onboard(user);
    await this.audit.log({ actorId: user.id, action: `auth.login.${provider}`, entityType: 'user', entityId: user.id, ip: meta.ip });
    return { user, tokens: await this.tokens.issue(user.id, user.role, meta) };
  }

  /** Local/dev only: sign in as any e-mail without OAuth (disabled in production). */
  devLoginEnabled(): boolean {
    return this.config.get('NODE_ENV') !== 'production' && this.config.get('DEV_LOGIN_ENABLED') === 'true';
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
          },
        }),
      );
      await this.onboard(user);
    }
    return { user, tokens: await this.tokens.issue(user.id, user.role, meta) };
  }

  /** New viewers get a welcome notification and starting points (one transaction). */
  private async onboard(user: User): Promise<void> {
    try {
      const streamerId = await this.streamers.resolveId();
      await this.prisma.$transaction(async (tx) => {
        await this.points.apply(tx, {
          userId: user.id,
          streamerId,
          amount: WELCOME_BONUS_POINTS,
          reason: 'Welcome bonus',
          refType: 'signup',
        });
        await tx.notification.create({
          data: {
            userId: user.id,
            title: 'SAFTAZ community-д тавтай морил!',
            body: `Бүртгүүлсний урамшуулал болгож ${WELCOME_BONUS_POINTS} оноо авлаа.`,
          },
        });
      });
    } catch (err) {
      this.logger.warn(`Onboarding skipped for ${user.id}: ${(err as Error).message}`);
    }
  }
}
