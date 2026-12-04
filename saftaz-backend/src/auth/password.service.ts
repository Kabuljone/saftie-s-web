import { BadRequestException, Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

/** OWASP Password Storage Cheat Sheet: Argon2id, m=19 MiB, t=2, p=1. */
const ARGON2_OPTIONS = { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/**
 * Password hashing. The stored string (`$argon2id$v=19$m=…,t=…,p=…$<salt>$<hash>`) carries its own
 * random salt and parameters, so `verify` re-hashes the typed password with that salt and compares
 * the result in constant time. The plain password is never stored or logged.
 */
@Injectable()
export class PasswordService {
  /** Hash of a random string, used so a login for an unknown e-mail costs the same time as a real one. */
  private dummyHash: Promise<string> | null = null;

  hash(password: string): Promise<string> {
    return argon2.hash(password, ARGON2_OPTIONS);
  }

  async verify(hash: string | null | undefined, password: string): Promise<boolean> {
    if (!hash) {
      this.dummyHash ??= argon2.hash('saftaz-timing-equaliser', ARGON2_OPTIONS);
      await argon2.verify(await this.dummyHash, password).catch(() => false);
      return false;
    }
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }

  /** True when the hash was made with weaker parameters than today's (re-hash after a successful login). */
  needsRehash(hash: string): boolean {
    return argon2.needsRehash(hash, ARGON2_OPTIONS);
  }

  /** Length rules only (NIST SP 800-63B): 8–128 characters, not the e-mail itself. */
  assertStrong(password: string, email?: string): void {
    const tooShort = password.length < PASSWORD_MIN;
    const tooLong = password.length > PASSWORD_MAX;
    const isEmail = !!email && password.trim().toLowerCase() === email.trim().toLowerCase();
    const blank = password.trim().length === 0;
    if (tooShort || tooLong || isEmail || blank) {
      throw new BadRequestException({
        message: `Password must be ${PASSWORD_MIN}–${PASSWORD_MAX} characters and different from your e-mail`,
        code: 'PASSWORD_WEAK',
      });
    }
  }
}
