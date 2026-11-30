import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuthProvider, Role, User } from '@prisma/client';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { CryptoService } from '../common/crypto.service';
import type { OAuthProfile, OAuthTokenResponse } from '../auth/oauth-providers';

export function sanitizeUsername(raw: string): string {
  const cleaned = raw
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}_.-]+/gu, '_')
    .replace(/_+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, 32);
  return cleaned.length >= 3 ? cleaned : `viewer_${cleaned}`.slice(0, 32);
}

@Injectable()
export class UsersService {
  private readonly adminEmails: Set<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    config: ConfigService,
  ) {
    this.adminEmails = new Set(
      (config.get<string>('ADMIN_EMAILS') ?? '')
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean),
    );
  }

  isAdminEmail(email: string): boolean {
    return this.adminEmails.has(email.toLowerCase());
  }

  async findById(id: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async uniqueUsername(base: string, tx: Tx): Promise<string> {
    const name = sanitizeUsername(base);
    for (let i = 0; i < 20; i++) {
      const candidate = i === 0 ? name : `${name.slice(0, 27)}_${Math.floor(1000 + Math.random() * 9000)}`;
      const taken = await tx.user.findUnique({ where: { username: candidate }, select: { id: true } });
      if (!taken) return candidate;
    }
    return `${name.slice(0, 20)}_${Date.now().toString(36)}`;
  }

  /**
   * Find or create the user for an OAuth login and store the provider tokens encrypted.
   * Links to an existing account with the same verified e-mail.
   */
  async upsertFromOAuth(
    provider: OAuthProvider,
    profile: OAuthProfile,
    tokens: OAuthTokenResponse,
  ): Promise<{ user: User; isNew: boolean }> {
    const email = (profile.email ?? `${provider}_${profile.providerId}@users.saftaz.mn`).toLowerCase();
    const tokenData = {
      accessTokenEncrypted: this.crypto.encrypt(tokens.access_token),
      refreshTokenEncrypted: tokens.refresh_token ? this.crypto.encrypt(tokens.refresh_token) : undefined,
      tokenExpiresAt: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null,
    };

    return this.prisma.$transaction(async (tx) => {
      const account = await tx.socialAccount.findUnique({
        where: { provider_providerId: { provider, providerId: profile.providerId } },
        include: { user: true },
      });

      let user: User;
      let isNew = false;
      if (account) {
        await tx.socialAccount.update({ where: { id: account.id }, data: tokenData });
        user = account.user;
      } else {
        const existing = profile.emailVerified ? await tx.user.findUnique({ where: { email } }) : null;
        if (existing) {
          user = existing;
        } else {
          isNew = true;
          user = await tx.user.create({
            data: {
              email,
              username: await this.uniqueUsername(profile.username, tx),
              avatarUrl: profile.avatarUrl,
              role: this.isAdminEmail(email) ? Role.ADMIN : Role.VIEWER,
            },
          });
        }
        await tx.socialAccount.upsert({
          where: { userId_provider: { userId: user.id, provider } },
          create: { userId: user.id, provider, providerId: profile.providerId, ...tokenData },
          update: { providerId: profile.providerId, ...tokenData },
        });
      }

      const updates: Partial<User> = {};
      if (!user.avatarUrl && profile.avatarUrl) updates.avatarUrl = profile.avatarUrl;
      if (user.role !== Role.ADMIN && this.isAdminEmail(user.email)) updates.role = Role.ADMIN;
      if (Object.keys(updates).length) {
        user = await tx.user.update({ where: { id: user.id }, data: updates });
      }
      return { user, isNew };
    });
  }
}
