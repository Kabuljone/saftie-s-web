import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { randomToken, sha256 } from '../common/utils/crypto.util';
import { DEVICE_COOKIE, DEVICE_TTL_SECONDS } from './auth.constants';
import { sessionCookieBase } from './cookies.util';

/**
 * Returns this browser's device id from the httpOnly `saftaz_did` cookie, creating it when missing.
 * Only its SHA-256 is stored (trusted_devices.device_hash).
 */
export function ensureDeviceId(req: Request, res: Response, config: ConfigService): { deviceId: string; deviceHash: string } {
  const existing = (req.signedCookies as Record<string, string | false> | undefined)?.[DEVICE_COOKIE];
  let deviceId = typeof existing === 'string' && /^[A-Za-z0-9_-]{20,64}$/.test(existing) ? existing : null;
  if (!deviceId) {
    deviceId = randomToken(24);
    res.cookie(DEVICE_COOKIE, deviceId, {
      ...sessionCookieBase(config, '/api/v1/auth'),
      signed: true,
      maxAge: DEVICE_TTL_SECONDS * 1000,
    });
  }
  return { deviceId, deviceHash: sha256(deviceId) };
}

/** Short human label for a device ("Safari · iPhone"), shown in e-mails / account settings. */
export function deviceName(userAgent: string | null | undefined): string {
  const ua = userAgent ?? '';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\//.test(ua) || /CriOS\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'Browser';
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Mac OS X/.test(ua)
            ? 'Mac'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'Unknown';
  return `${browser} · ${os}`;
}
