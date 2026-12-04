import { BadRequestException, GoneException, HttpException, HttpStatus, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailOtp, OtpPurpose, Prisma } from '@prisma/client';
import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'crypto';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';

export const OTP_TTL_SECONDS = 10 * 60;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_SECONDS = 60;
export const OTP_MAX_SENDS = 5;

export interface OtpChallengeView {
  challengeId: string;
  email: string;
  purpose: OtpPurpose;
  expiresIn: number;
  resendIn: number;
}

interface CreateChallenge {
  email: string;
  purpose: OtpPurpose;
  userId?: string | null;
  deviceHash?: string | null;
  payload?: Prisma.InputJsonValue;
  ip?: string | null;
}

/** "saftaz@gmail.com" → "s****z@gmail.com" (shown on the code screen). */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return email;
  const shown = local.length <= 2 ? `${local[0] ?? ''}*` : `${local[0]}${'*'.repeat(Math.min(local.length - 2, 6))}${local[local.length - 1]}`;
  return `${shown}@${domain}`;
}

const tooMany = (message: string, code: string) => new HttpException({ message, code }, HttpStatus.TOO_MANY_REQUESTS);

/**
 * E-mail one-time codes. Only an HMAC-SHA256 of (challenge id, code) keyed with OTP_SECRET
 * (fallback JWT_SECRET) is stored; codes expire after 10 minutes and allow 5 wrong tries.
 */
@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  get available(): boolean {
    return this.mail.enabled;
  }

  assertAvailable(): void {
    if (!this.available) {
      throw new ServiceUnavailableException({ message: 'E-mail sign-in is not available on this server', code: 'EMAIL_UNAVAILABLE' });
    }
  }

  private hmac(challengeId: string, code: string): string {
    const secret = this.config.get<string>('OTP_SECRET') || this.config.getOrThrow<string>('JWT_SECRET');
    return createHmac('sha256', secret).update(`${challengeId}:${code}`).digest('hex');
  }

  private newCode(): string {
    return String(randomInt(0, 1_000_000)).padStart(6, '0');
  }

  view(c: Pick<EmailOtp, 'id' | 'email' | 'purpose' | 'expiresAt' | 'lastSentAt'>): OtpChallengeView {
    const now = Date.now();
    return {
      challengeId: c.id,
      email: maskEmail(c.email),
      purpose: c.purpose,
      expiresIn: Math.max(0, Math.round((c.expiresAt.getTime() - now) / 1000)),
      resendIn: Math.max(0, Math.round((c.lastSentAt.getTime() + OTP_RESEND_SECONDS * 1000 - now) / 1000)),
    };
  }

  /** Creates a challenge and e-mails the code. `send=false` makes a decoy (unknown e-mail on password reset). */
  async create(input: CreateChallenge, send = true): Promise<OtpChallengeView> {
    this.assertAvailable();
    const id = randomUUID();
    const code = this.newCode();
    const challenge = await this.prisma.emailOtp.create({
      data: {
        id,
        email: input.email,
        purpose: input.purpose,
        userId: input.userId ?? null,
        deviceHash: input.deviceHash ?? null,
        payload: input.payload,
        // A decoy can never be verified: its hash is of a code nobody knows.
        codeHash: this.hmac(id, send ? code : this.newCode() + 'x'),
        expiresAt: new Date(Date.now() + OTP_TTL_SECONDS * 1000),
        ip: input.ip ?? null,
      },
    });
    if (send) await this.deliver(challenge.email, code, challenge.purpose);
    return this.view(challenge);
  }

  async resend(challengeId: string): Promise<OtpChallengeView> {
    this.assertAvailable();
    const c = await this.findOpen(challengeId);
    if (Date.now() - c.lastSentAt.getTime() < OTP_RESEND_SECONDS * 1000) {
      throw tooMany('Please wait before asking for a new code', 'OTP_RESEND_TOO_SOON');
    }
    if (c.sendCount >= OTP_MAX_SENDS) throw tooMany('Too many codes requested. Start again.', 'OTP_TOO_MANY_ATTEMPTS');
    const code = this.newCode();
    const decoy = c.purpose === OtpPurpose.PASSWORD_RESET && !c.userId;
    const updated = await this.prisma.emailOtp.update({
      where: { id: c.id },
      data: {
        codeHash: this.hmac(c.id, decoy ? this.newCode() + 'x' : code),
        attempts: 0,
        sendCount: { increment: 1 },
        lastSentAt: new Date(),
        expiresAt: new Date(Date.now() + OTP_TTL_SECONDS * 1000),
      },
    });
    if (!decoy) await this.deliver(updated.email, code, updated.purpose);
    return this.view(updated);
  }

  /**
   * Checks the code and marks the challenge used (once, atomically). Wrong code → OTP_INVALID with
   * attempts left; after 5 wrong tries the challenge is closed.
   */
  async consume(challengeId: string, code: string, purposes: OtpPurpose[], deviceHash?: string): Promise<EmailOtp> {
    const c = await this.findOpen(challengeId);
    if (!purposes.includes(c.purpose)) throw new BadRequestException({ message: 'Invalid code', code: 'OTP_INVALID' });
    // The code must be entered in the same browser that asked for it (that browser becomes trusted).
    if (c.deviceHash && c.deviceHash !== deviceHash) {
      throw new BadRequestException({ message: 'Enter the code on the device where you started', code: 'OTP_DEVICE_MISMATCH' });
    }
    if (c.attempts >= OTP_MAX_ATTEMPTS) throw tooMany('Too many wrong codes. Start again.', 'OTP_TOO_MANY_ATTEMPTS');

    const expected = Buffer.from(c.codeHash, 'hex');
    const given = Buffer.from(this.hmac(c.id, String(code).trim()), 'hex');
    const ok = expected.length === given.length && timingSafeEqual(expected, given);
    if (!ok) {
      const after = await this.prisma.emailOtp.update({ where: { id: c.id }, data: { attempts: { increment: 1 } } });
      const attemptsLeft = Math.max(0, OTP_MAX_ATTEMPTS - after.attempts);
      if (attemptsLeft === 0) throw tooMany('Too many wrong codes. Start again.', 'OTP_TOO_MANY_ATTEMPTS');
      throw new BadRequestException({ message: 'Invalid code', code: 'OTP_INVALID', errors: [{ attemptsLeft }] });
    }
    const done = await this.prisma.emailOtp.updateMany({ where: { id: c.id, consumedAt: null }, data: { consumedAt: new Date() } });
    if (done.count !== 1) throw new GoneException({ message: 'This code was already used', code: 'OTP_EXPIRED' });
    return c;
  }

  private async findOpen(challengeId: string): Promise<EmailOtp> {
    const c = /^[0-9a-f-]{36}$/i.test(challengeId) ? await this.prisma.emailOtp.findUnique({ where: { id: challengeId } }) : null;
    if (!c || c.consumedAt || c.expiresAt < new Date()) {
      throw new GoneException({ message: 'The code has expired. Request a new one.', code: 'OTP_EXPIRED' });
    }
    return c;
  }

  private async deliver(email: string, code: string, purpose: OtpPurpose): Promise<void> {
    try {
      await this.mail.sendOtp(email, code, purpose, OTP_TTL_SECONDS / 60);
    } catch (err) {
      this.logger.error(`Could not send ${purpose} code: ${err instanceof Error ? err.message : String(err)}`);
      throw new ServiceUnavailableException({ message: 'Could not send the e-mail. Try again later.', code: 'EMAIL_UNAVAILABLE' });
    }
  }
}
