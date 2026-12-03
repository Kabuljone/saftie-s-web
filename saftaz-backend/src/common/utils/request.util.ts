import { isIP } from 'node:net';
import type { Request } from 'express';

/**
 * The visitor's IP. Behind Cloudflare → Nginx → API, Express's `req.ip` (with TRUST_PROXY
 * set to the number of proxy hops) is the client. When the origin only accepts Cloudflare
 * traffic, set TRUST_CF_CONNECTING_IP=true to use Cloudflare's CF-Connecting-IP header instead.
 */
export function clientIp(req: Request): string | null {
  if (process.env.TRUST_CF_CONNECTING_IP === 'true') {
    const cf = req.headers['cf-connecting-ip'];
    const value = Array.isArray(cf) ? cf[0] : cf;
    if (value && isIP(value.trim())) return value.trim().slice(0, 64);
  }
  return (req.ip || req.socket?.remoteAddress || null)?.slice(0, 64) ?? null;
}

/** Parses TRUST_PROXY for Express: hop count, boolean, or comma-separated addresses / subnets. Default: 1 hop. */
export function trustProxySetting(raw: string | undefined): boolean | number | string[] {
  if (raw === undefined || raw.trim() === '') return 1;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (/^\d+$/.test(raw)) return Number(raw);
  return raw.split(',').map((s) => s.trim()).filter(Boolean);
}
