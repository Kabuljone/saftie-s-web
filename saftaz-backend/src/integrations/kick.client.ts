import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LiveCheck } from './live-status.types';

const TOKEN_URL = 'https://id.kick.com/oauth/token';
const API = 'https://api.kick.com/public/v1';

/** Subset of the official `GET /public/v1/channels` item we use (docs.kick.com/apis/channels). */
export interface KickChannel {
  broadcaster_user_id?: number;
  slug?: string;
  stream_title?: string | null;
  category?: { id?: number; name?: string | null; thumbnail?: string | null } | null;
  stream?: {
    is_live?: boolean;
    viewer_count?: number | null;
    start_time?: string | null;
    thumbnail?: string | null;
  } | null;
}

/**
 * Turns one channels response into a LiveCheck. Missing `stream`, `is_live: false`
 * or an empty `data` array all mean offline. Kick exposes no stream id, so the
 * broadcast is identified by slug + start time (stable for the whole broadcast).
 */
export function parseKickChannel(slug: string, body: { data?: KickChannel[] } | null | undefined): LiveCheck {
  const ch = body?.data?.find((c) => c.slug?.toLowerCase() === slug.toLowerCase()) ?? body?.data?.[0];
  const stream = ch?.stream;
  if (!ch || !stream || stream.is_live !== true) return { status: 'offline' };
  const startedAt = stream.start_time ? new Date(stream.start_time) : null;
  const validStart = startedAt && !Number.isNaN(startedAt.getTime()) ? startedAt : null;
  return {
    status: 'live',
    externalId: `${slug.toLowerCase()}:${validStart ? validStart.toISOString() : 'live'}`,
    title: (ch.stream_title ?? '').trim() || 'LIVE',
    viewerCount: Math.max(0, Number(stream.viewer_count ?? 0) || 0),
    thumbnailUrl: stream.thumbnail || null,
    gameName: ch.category?.name || null,
    startedAt: validStart,
  };
}

/**
 * Kick official public API client (app access token via client credentials).
 * Kick documents no rate limit, so on 429 / 5xx we back off exponentially
 * (honouring Retry-After) and report `skipped`, which leaves stored state untouched.
 */
@Injectable()
export class KickClient {
  private readonly logger = new Logger(KickClient.name);
  private appToken: { value: string; expiresAt: number } | null = null;
  private backoffUntil = 0;
  private failures = 0;

  constructor(private readonly config: ConfigService) {}

  get enabled(): boolean {
    return !!this.config.get<string>('KICK_CLIENT_ID') && !!this.config.get<string>('KICK_CLIENT_SECRET');
  }

  async checkChannel(slug: string, now = Date.now()): Promise<LiveCheck> {
    if (!this.enabled) return { status: 'skipped', reason: 'KICK_CLIENT_ID / KICK_CLIENT_SECRET not set' };
    if (now < this.backoffUntil) return { status: 'skipped', reason: 'backing off after Kick API errors' };
    const body = await this.api<{ data?: KickChannel[] }>(`channels?slug=${encodeURIComponent(slug.toLowerCase())}`);
    if (!body) return { status: 'skipped', reason: 'Kick API temporarily unavailable' };
    return parseKickChannel(slug, body);
  }

  /** Cached app token; refreshed 60 s before it expires. */
  async token(): Promise<string> {
    if (this.appToken && this.appToken.expiresAt > Date.now() + 60_000) return this.appToken.value;
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: this.config.get<string>('KICK_CLIENT_ID')!,
        client_secret: this.config.get<string>('KICK_CLIENT_SECRET')!,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Kick token request failed: HTTP ${res.status}`);
    const body = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!body.access_token) throw new Error('Kick token response has no access_token');
    // expires_in is not documented; assume 1 hour if missing.
    const ttl = Number(body.expires_in) > 0 ? Number(body.expires_in) : 3600;
    this.appToken = { value: body.access_token, expiresAt: Date.now() + ttl * 1000 };
    return body.access_token;
  }

  /** Returns null when the call should be retried later (429 / 5xx / network). */
  private async api<T>(path: string, retry = true): Promise<T | null> {
    let res: Response;
    try {
      res = await fetch(`${API}/${path}`, {
        headers: { Authorization: `Bearer ${await this.token()}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      this.backOff(null, (err as Error).message);
      return null;
    }
    if (res.status === 401 && retry) {
      this.appToken = null;
      return this.api<T>(path, false);
    }
    if (res.status === 429 || res.status >= 500) {
      this.backOff(res.headers.get('retry-after'), `HTTP ${res.status}`);
      return null;
    }
    if (!res.ok) throw new Error(`Kick API ${path} HTTP ${res.status}`);
    this.failures = 0;
    this.backoffUntil = 0;
    return (await res.json()) as T;
  }

  private backOff(retryAfter: string | null, reason: string): void {
    this.failures += 1;
    const retrySeconds = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : 0;
    const expSeconds = Math.min(15 * 60, 60 * 2 ** (this.failures - 1));
    const wait = Math.max(retrySeconds, expSeconds);
    this.backoffUntil = Date.now() + wait * 1000;
    this.logger.warn(`Kick API unavailable (${reason}); pausing Kick checks for ${wait}s`);
  }
}
