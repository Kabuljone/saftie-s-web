import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuthProvider, Prisma, Role, User } from '@prisma/client';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { CryptoService } from '../common/crypto.service';
import { StreamerContextService } from '../common/streamer-context.service';
import { PointsService } from '../community/points.service';
import type { OAuthProfile, OAuthTokenResponse } from '../auth/oauth-providers';
import { USERNAME_MAX, UsernameProblem, suggestUsername, usernameProblem } from './username.util';

export const WELCOME_BONUS_POINTS = 100;

/** @deprecated kept for callers that only need a cleaned-up name; use suggestUsername. */
export const sanitizeUsername = suggestUsername;

export type AvailabilityReason = 'taken' | UsernameProblem;

const isUniqueViolation = (err: unknown) => err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  private readonly adminEmails: Set<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly points: PointsService,
    private readonly streamers: StreamerContextService,
    private readonly audit: AuditService,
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
    if (!user || user.deletedAt) throw new NotFoundException('User not found');
    return user;
  }

  /** Case-insensitive lookup; `exceptUserId` lets a user keep (or re-case) their own name. */
  private async usernameTaken(name: string, exceptUserId?: string, tx: Tx = this.prisma): Promise<boolean> {
    const hit = await tx.user.findFirst({
      where: { username: { equals: name, mode: 'insensitive' }, ...(exceptUserId ? { NOT: { id: exceptUserId } } : {}) },
      select: { id: true },
    });
    return !!hit;
  }

  async availability(name: string, exceptUserId?: string): Promise<{ available: boolean; reason?: AvailabilityReason }> {
    const problem = usernameProblem(name);
    if (problem) return { available: false, reason: problem };
    if (await this.usernameTaken(name, exceptUserId)) return { available: false, reason: 'taken' };
    return { available: true };
  }

  /** Suggested, valid and currently free username for a new account. */
  async uniqueUsername(base: string, tx: Tx): Promise<string> {
    const name = suggestUsername(base);
    for (let i = 0; i < 20; i++) {
      const candidate = i === 0 ? name : `${name.slice(0, USERNAME_MAX - 5)}_${Math.floor(1000 + Math.random() * 9000)}`;
      if (!(await this.usernameTaken(candidate, undefined, tx))) return candidate;
    }
    return `${name.slice(0, 10)}_${Date.now().toString(36)}`.slice(0, USERNAME_MAX);
  }

  /** Validates a username a user picked; throws 400 (invalid) or 409 (reserved / taken). */
  private async assertUsernameUsable(name: string, userId: string): Promise<void> {
    const problem = usernameProblem(name);
    if (problem === 'invalid') {
      throw new BadRequestException({
        message: 'Username must be 3–20 characters: letters, digits, _ or . (no dot at the start or end)',
        code: 'USERNAME_INVALID',
      });
    }
    if (problem === 'reserved') throw new ConflictException({ message: 'This username is reserved', code: 'USERNAME_RESERVED' });
    if (await this.usernameTaken(name, userId)) {
      throw new ConflictException({ message: 'This username is already taken', code: 'USERNAME_TAKEN' });
    }
  }

  private takenError() {
    return new ConflictException({ message: 'This username is already taken', code: 'USERNAME_TAKEN' });
  }

  /** Finishes sign-up: username + terms. Grants the welcome bonus once. */
  async onboard(userId: string, username: string, ip: string | null): Promise<User> {
    const user = await this.findById(userId);
    if (user.onboarded) throw new ConflictException({ message: 'Sign-up is already complete', code: 'ALREADY_ONBOARDED' });
    await this.assertUsernameUsable(username, userId);
    let updated: User;
    try {
      updated = await this.prisma.user.update({
        where: { id: userId },
        data: { username, onboarded: true, termsAcceptedAt: new Date() },
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw this.takenError();
      throw err;
    }
    await this.grantWelcome(updated);
    await this.audit.log({ actorId: userId, action: 'user.onboard', entityType: 'user', entityId: userId, ip });
    return updated;
  }

  async updateMe(userId: string, dto: { username?: string }, ip: string | null): Promise<User> {
    const user = await this.findById(userId);
    if (dto.username === undefined || dto.username === user.username) return user;
    await this.assertUsernameUsable(dto.username, userId);
    try {
      const updated = await this.prisma.user.update({ where: { id: userId }, data: { username: dto.username } });
      await this.audit.log({
        actorId: userId,
        action: 'user.username.update',
        entityType: 'user',
        entityId: userId,
        metadata: { from: user.username, to: dto.username },
        ip,
      });
      return updated;
    } catch (err) {
      if (isUniqueViolation(err)) throw this.takenError();
      throw err;
    }
  }

  /**
   * Deletes an account: social logins, sessions, notifications, balances and memberships are
   * removed and the row is anonymised (kept so point history / giveaway results stay valid).
   * The last remaining admin cannot delete themselves.
   */
  async deleteMe(userId: string, ip: string | null): Promise<void> {
    await this.findById(userId);
    await this.prisma.$transaction(async (tx) => {
      // Lock every active admin row so two admins cannot delete themselves at the same time.
      const admins = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM users WHERE role = 'ADMIN' AND deleted_at IS NULL AND is_banned = false FOR UPDATE`;
      const me = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      if (me.role === Role.ADMIN && admins.length <= 1) {
        throw new ConflictException({
          message: 'You are the last admin. Make someone else an admin before deleting your account.',
          code: 'LAST_ADMIN',
        });
      }
      await tx.socialAccount.deleteMany({ where: { userId } });
      await tx.refreshToken.deleteMany({ where: { userId } });
      await tx.session.deleteMany({ where: { userId } });
      await tx.trustedDevice.deleteMany({ where: { userId } });
      await tx.emailOtp.deleteMany({ where: { userId } });
      await tx.notification.deleteMany({ where: { userId } });
      await tx.streamerMember.deleteMany({ where: { userId } });
      await tx.point.deleteMany({ where: { userId } });
      await tx.watchSession.deleteMany({ where: { userId } });
      const short = userId.replace(/-/g, '').slice(0, 12);
      await tx.user.update({
        where: { id: userId },
        data: {
          email: `deleted+${userId}@deleted.saftaz.invalid`,
          username: `deleted_${short}`,
          avatarUrl: null,
          role: Role.VIEWER,
          isBanned: true,
          onboarded: false,
          passwordHash: null,
          deletedAt: new Date(),
        },
      });
      await this.audit.log({ actorId: userId, action: 'user.delete', entityType: 'user', entityId: userId, ip }, tx);
    });
  }

  /** Welcome notification + starting points for the default streamer (one transaction). */
  async grantWelcome(user: User): Promise<void> {
    try {
      const streamerId = await this.streamers.resolveId();
      await this.points.transaction(async (tx) => {
        const already = await tx.pointTransaction.findFirst({ where: { userId: user.id, streamerId, refType: 'signup' }, select: { id: true } });
        if (already) return;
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
      this.logger.warn(`Welcome bonus skipped for ${user.id}: ${(err as Error).message}`);
    }
  }

  /**
   * Find or create the user for an OAuth login and store the provider tokens encrypted.
   * Links to an existing account with the same verified e-mail. New accounts start with
   * onboarded=false and a suggested username; the viewer confirms it on /welcome.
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
        if (existing && !existing.deletedAt) {
          user = existing;
        } else {
          isNew = true;
          user = await tx.user.create({
            data: {
              email,
              username: await this.uniqueUsername(profile.username, tx),
              avatarUrl: profile.avatarUrl,
              role: this.isAdminEmail(email) ? Role.ADMIN : Role.VIEWER,
              onboarded: false,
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
