import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { decrypt, encrypt, parseKey } from './utils/crypto.util';

/** Encrypts OAuth tokens at rest with AES-256-GCM (ENCRYPTION_KEY). */
@Injectable()
export class CryptoService {
  private readonly logger = new Logger(CryptoService.name);
  private readonly key: Buffer;

  constructor(config: ConfigService) {
    const raw = config.get<string>('ENCRYPTION_KEY');
    if (raw) {
      this.key = parseKey(raw);
    } else {
      if (config.get<string>('NODE_ENV') === 'production') {
        throw new Error('ENCRYPTION_KEY is required in production');
      }
      this.logger.warn('ENCRYPTION_KEY not set — deriving a development key from JWT_SECRET');
      this.key = createHash('sha256')
        .update(config.get<string>('JWT_SECRET') ?? 'dev')
        .digest();
    }
  }

  encrypt(plain: string): string {
    return encrypt(plain, this.key);
  }

  decrypt(payload: string): string {
    return decrypt(payload, this.key);
  }
}
