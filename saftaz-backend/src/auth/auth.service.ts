import { ConflictException, ForbiddenException, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthMethod, OAuthProvider, OtpPurpose, Prisma, Role, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { AuditService } from '../common/audit.service';
import { deviceName } from './device.util';
import { OAuthService } from './oauth.service';
import { OtpChallengeView, OtpService } from './otp.service';
import { PasswordService } from './password.service';
import { IssuedTokens, SessionMeta, TokenService } from './token.service';

export { WELCOME_BONUS_POINTS } from '../users/users.service';

/** 10 wrong passwords within 15 minutes lock the account for 15 minutes. */
export const MAX_FAILED_LOGINS = 10;
export const FAILED_LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOCK_MS = 15 * 60 * 1000;

export interface DeviceMeta extends SessionMeta {
  deviceHash: string;
}

export interface SignedIn {
  user: User;
  tokens: IssuedTokens;
  next: string;
}

export type LoginOutcome = ({ otpRequired: false } & SignedIn) | ({ otpRequired: true } & OtpChallengeView);

const INVALID_CREDENTIALS = { message: 'Wrong e-mail or password', code: 'INVALID_CREDENTIALS' } as const;
const SUSPENDED = { message: 'This account has been suspended', code: 'ACCOUNT_SUSPENDED' } as const;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Same-site path only (no open redirects); used for `next` after sign-in. */
export function safePath(next: string | undefined | null, fallback = '/profile'): string {
  return next && /^\/(?!\/)[\w\-/?=&%.]*$/.test(next) && !next.includes('|') ? next : fallback;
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
    private readonly passwords: PasswordService,
    private readonly otp: OtpService,
  ) {}

  /** Where to go after signing in: unfinished sign-ups pick a username on /welcome first. */
  nextFor(user: Pick<User, 'onboarded'>, next?: string | null): string {
    const target = safePath(next);
    return user.onboarded ? target : `/welcome?next=${encodeURIComponent(target)}`;
  }

  /**
   * Sign in (or sign up) with Google / Discord. A first login creates the account with
   * onboarded=false; the welcome bonus is granted when the viewer finishes /welcome.
   */
  async loginWithOAuth(provider: OAuthProvider, code: string, meta: SessionMeta): Promise<{ user: User; tokens: IssuedTokens; isNew: boolean }> {
    const { tokens: providerTokens, profile } = await this.oauth.exchangeCode(provider, code);
    const { user, isNew } = await this.users.upsertFromOAuth(provider, profile, providerTokens);
    if (user.isBanned || user.deletedAt) throw new ForbiddenException(SUSPENDED);
    await this.audit.log({
      actorId: user.id,
      action: isNew ? `auth.signup.${provider}` : `auth.login.${provider}`,
      entityType: 'user',
      entityId: user.id,
      ip: meta.ip,
    });
    return { user, isNew, tokens: await this.tokens.issue(user.id, user.role, { ...meta, method: provider as AuthMethod }) };
  }

  // ---- E-mail + password -----------------------------------------------------------------

  /** Step 1 of sign-up: check the e-mail and password, e-mail a code. The account is created on verify. */
  async signup(rawEmail: string, password: string, meta: DeviceMeta): Promise<OtpChallengeView> {
    this.otp.assertAvailable();
    const email = normalizeEmail(rawEmail);
    this.passwords.assertStrong(password, email);
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing?.isBanned || existing?.deletedAt) throw new ForbiddenException(SUSPENDED);
    if (existing?.passwordHash) {
      throw new ConflictException({ message: 'An account with this e-mail already exists. Sign in instead.', code: 'EMAIL_TAKEN' });
    }
    const passwordHash = await this.passwords.hash(password);
    return this.otp.create({
      email,
      purpose: OtpPurpose.SIGNUP,
      userId: existing?.id ?? null,
      deviceHash: meta.deviceHash,
      payload: { passwordHash },
      ip: meta.ip,
    });
  }

  /** E-mail + password login. Unknown device → e-mail code first (LOGIN_DEVICE). */
  async login(rawEmail: string, password: string, meta: DeviceMeta, next?: string): Promise<LoginOutcome> {
    this.otp.assertAvailable();
    const email = normalizeEmail(rawEmail);
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (user?.lockedUntil && user.lockedUntil > new Date()) throw this.locked(user.lockedUntil);
    const ok = await this.passwords.verify(user?.passwordHash, password);
    if (!user || !ok) {
      if (user) await this.recordFailure(user, meta.ip);
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    if (user.isBanned || user.deletedAt) throw new ForbiddenException(SUSPENDED);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: 0,
        failedLoginAt: null,
        lockedUntil: null,
        ...(this.passwords.needsRehash(user.passwordHash!) ? { passwordHash: await this.passwords.hash(password) } : {}),
      },
    });

    const device = await this.prisma.trustedDevice.findUnique({
      where: { userId_deviceHash: { userId: user.id, deviceHash: meta.deviceHash } },
    });
    if (device && !device.revokedAt) {
      await this.prisma.trustedDevice.update({ where: { id: device.id }, data: { lastUsedAt: new Date(), ip: meta.ip ?? null } });
      await this.audit.log({ actorId: user.id, action: 'auth.login.password', entityType: 'user', entityId: user.id, ip: meta.ip });
      const tokens = await this.tokens.issue(user.id, user.role, { ...meta, method: AuthMethod.password, deviceId: device.id });
      return { otpRequired: false, user, tokens, next: this.nextFor(user, next) };
    }

    const challenge = await this.otp.create({
      email: user.email,
      purpose: OtpPurpose.LOGIN_DEVICE,
      userId: user.id,
      deviceHash: meta.deviceHash,
      ip: meta.ip,
    });
    await this.audit.log({ actorId: user.id, action: 'auth.login.new_device', entityType: 'user', entityId: user.id, ip: meta.ip });
    return { otpRequired: true, ...challenge };
  }

  /** Step 2 of sign-up and of a new-device login. */
  async verifyOtp(challengeId: string, code: string, meta: DeviceMeta, next?: string): Promise<SignedIn> {
    const c = await this.otp.consume(challengeId, code, [OtpPurpose.SIGNUP, OtpPurpose.LOGIN_DEVICE], meta.deviceHash);

    let user: User;
    if (c.purpose === OtpPurpose.SIGNUP) {
      const passwordHash = (c.payload as { passwordHash?: string } | null)?.passwordHash;
      if (!passwordHash) throw new UnauthorizedException({ message: 'Start the sign-up again', code: 'OTP_EXPIRED' });
      user = await this.createPasswordAccount(c.email, passwordHash, meta.ip ?? null);
    } else {
      user = await this.prisma.user.findUniqueOrThrow({ where: { id: c.userId! } });
      if (user.isBanned || user.deletedAt) throw new ForbiddenException(SUSPENDED);
      await this.audit.log({ actorId: user.id, action: 'auth.login.password', entityType: 'user', entityId: user.id, ip: meta.ip, metadata: { newDevice: true } });
    }
    const deviceId = await this.trustDevice(user.id, meta);
    const tokens = await this.tokens.issue(user.id, user.role, { ...meta, method: AuthMethod.password, deviceId });
    return { user, tokens, next: this.nextFor(user, next) };
  }

  resendOtp(challengeId: string): Promise<OtpChallengeView> {
    return this.otp.resend(challengeId);
  }

  /** Always answers with a challenge, whether or not the e-mail has an account (no account enumeration). */
  async forgotPassword(rawEmail: string, meta: DeviceMeta): Promise<OtpChallengeView> {
    this.otp.assertAvailable();
    const email = normalizeEmail(rawEmail);
    const user = await this.prisma.user.findUnique({ where: { email } });
    const real = !!user && !user.isBanned && !user.deletedAt;
    return this.otp.create(
      { email, purpose: OtpPurpose.PASSWORD_RESET, userId: real ? user.id : null, deviceHash: meta.deviceHash, ip: meta.ip },
      real,
    );
  }

  /** Sets a new password, signs out everywhere else, trusts this device and signs in. */
  async resetPassword(challengeId: string, code: string, password: string, meta: DeviceMeta, next?: string): Promise<SignedIn> {
    const c = await this.otp.consume(challengeId, code, [OtpPurpose.PASSWORD_RESET], meta.deviceHash);
    const current = await this.prisma.user.findUniqueOrThrow({ where: { id: c.userId! } });
    if (current.isBanned || current.deletedAt) throw new ForbiddenException(SUSPENDED);
    this.passwords.assertStrong(password, current.email);
    const user = await this.prisma.user.update({
      where: { id: current.id },
      data: {
        passwordHash: await this.passwords.hash(password),
        passwordChangedAt: new Date(),
        emailVerifiedAt: current.emailVerifiedAt ?? new Date(),
        failedLoginCount: 0,
        failedLoginAt: null,
        lockedUntil: null,
      },
    });
    await this.tokens.revokeAllForUser(user.id, 'password_reset');
    await this.prisma.trustedDevice.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.audit.log({ actorId: user.id, action: 'auth.password.reset', entityType: 'user', entityId: user.id, ip: meta.ip });
    const deviceId = await this.trustDevice(user.id, meta);
    const tokens = await this.tokens.issue(user.id, user.role, { ...meta, method: AuthMethod.password, deviceId });
    return { user, tokens, next: this.nextFor(user, next) };
  }

  /** Change (or first set) the password of a signed-in user. Ends the user's other sessions. */
  async changePassword(userId: string, sessionId: string | undefined, currentPassword: string | undefined, newPassword: string, ip: string | null) {
    const user = await this.users.findById(userId);
    if (user.passwordHash && !(await this.passwords.verify(user.passwordHash, currentPassword ?? ''))) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    this.passwords.assertStrong(newPassword, user.email);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await this.passwords.hash(newPassword), passwordChangedAt: new Date() },
    });
    await this.tokens.revokeAllForUser(user.id, 'password_changed', sessionId);
    const session = sessionId ? await this.prisma.session.findUnique({ where: { id: sessionId }, select: { deviceId: true } }) : null;
    await this.prisma.trustedDevice.updateMany({
      where: { userId: user.id, revokedAt: null, ...(session?.deviceId ? { NOT: { id: session.deviceId } } : {}) },
      data: { revokedAt: new Date() },
    });
    await this.audit.log({ actorId: user.id, action: user.passwordHash ? 'auth.password.change' : 'auth.password.set', entityType: 'user', entityId: user.id, ip });
  }

  private async createPasswordAccount(email: string, passwordHash: string, ip: string | null): Promise<User> {
    const user = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { email } });
      if (existing?.isBanned || existing?.deletedAt) throw new ForbiddenException(SUSPENDED);
      if (existing?.passwordHash) {
        throw new ConflictException({ message: 'An account with this e-mail already exists. Sign in instead.', code: 'EMAIL_TAKEN' });
      }
      if (existing) {
        // Google/Discord account with the same (now proven) e-mail: add the password to it.
        return tx.user.update({
          where: { id: existing.id },
          data: { passwordHash, passwordChangedAt: new Date(), emailVerifiedAt: existing.emailVerifiedAt ?? new Date() },
        });
      }
      return tx.user.create({
        data: {
          email,
          username: await this.users.uniqueUsername(email.split('@')[0], tx),
          role: this.users.isAdminEmail(email) ? Role.ADMIN : Role.VIEWER,
          onboarded: false,
          passwordHash,
          passwordChangedAt: new Date(),
          emailVerifiedAt: new Date(),
        },
      });
    });
    await this.audit.log({ actorId: user.id, action: 'auth.signup.password', entityType: 'user', entityId: user.id, ip });
    return user;
  }

  private async trustDevice(userId: string, meta: DeviceMeta): Promise<string> {
    const data = { revokedAt: null, lastUsedAt: new Date(), ip: meta.ip ?? null, name: deviceName(meta.userAgent) };
    const device = await this.prisma.trustedDevice.upsert({
      where: { userId_deviceHash: { userId, deviceHash: meta.deviceHash } },
      create: { userId, deviceHash: meta.deviceHash, ...data },
      update: data,
    });
    return device.id;
  }

  private async recordFailure(user: User, ip: string | null | undefined): Promise<void> {
    const now = Date.now();
    const inWindow = user.failedLoginAt && now - user.failedLoginAt.getTime() < FAILED_LOGIN_WINDOW_MS;
    const count = (inWindow ? user.failedLoginCount : 0) + 1;
    const lock = count >= MAX_FAILED_LOGINS;
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: lock ? 0 : count,
        failedLoginAt: new Date(now),
        ...(lock ? { lockedUntil: new Date(now + LOCK_MS) } : {}),
      },
    });
    await this.audit.log({
      actorId: user.id,
      action: lock ? 'auth.login.locked' : 'auth.login.failed',
      entityType: 'user',
      entityId: user.id,
      ip,
      metadata: { failedCount: count } as Prisma.InputJsonValue,
    });
  }

  private locked(until: Date): HttpException {
    const retryAfter = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 1000));
    return new HttpException(
      { message: 'Too many wrong passwords. Try again later.', code: 'ACCOUNT_LOCKED', errors: [{ retryAfter }] },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  // ---- Development ------------------------------------------------------------------------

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
    if (user.isBanned || user.deletedAt) throw new ForbiddenException(SUSPENDED);
    return { user, tokens: await this.tokens.issue(user.id, user.role, { ...meta, method: AuthMethod.dev }) };
  }
}
