import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Response } from 'express';
import { ACCESS_COOKIE, REFRESH_COOKIE } from './auth.constants';

/**
 * Session cookie options. Production: Secure, SameSite=Lax, Domain from COOKIE_DOMAIN
 * (e.g. `.saftaz.mn`, so saftaz.mn and api.saftaz.mn share the session).
 */
export function sessionCookieBase(config: ConfigService, path = '/'): CookieOptions {
  const domain = config.get<string>('COOKIE_DOMAIN') || undefined;
  return {
    httpOnly: true,
    secure: config.get('NODE_ENV') === 'production',
    sameSite: 'lax',
    path,
    domain,
  };
}

export function clearSessionCookies(res: Response, config: ConfigService): void {
  res.clearCookie(ACCESS_COOKIE, sessionCookieBase(config, '/'));
  res.clearCookie(REFRESH_COOKIE, sessionCookieBase(config, '/api/v1/auth'));
}
