import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LiveCheck } from './live-status.types';

interface HelixStream {
  id: string;
  user_login: string;
  title: string;
  viewer_count: number;
  game_name: string;
  started_at: string;
  thumbnail_url: string;
}

/** Twitch Helix client using an app access token (client-credentials grant). */
@Injectable()
export class TwitchClient {
  private readonly logger = new Logger(TwitchClient.name);
  private appToken: { value: string; expiresAt: number } | null = null;

  constructor(private readonly config: ConfigService) {}

  get enabled(): boolean {
    return !!this.config.get<string>('TWITCH_CLIENT_ID') && !!this.config.get<string>('TWITCH_CLIENT_SECRET');
  }

  async checkUser(login: string): Promise<LiveCheck> {
    if (!this.enabled) return { status: 'skipped', reason: 'TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET not set' };
    const res = await this.helix<{ data: HelixStream[] }>(`streams?user_login=${encodeURIComponent(login)}`);
    const s = res.data[0];
    if (!s) return { status: 'offline' };
    return {
      status: 'live',
      externalId: s.id,
      title: s.title,
      viewerCount: s.viewer_count,
      thumbnailUrl: s.thumbnail_url.replace('{width}', '1280').replace('{height}', '720'),
      gameName: s.game_name || null,
      startedAt: new Date(s.started_at),
    };
  }

  private async token(): Promise<string> {
    if (this.appToken && this.appToken.expiresAt > Date.now() + 60_000) return this.appToken.value;
    const res = await fetch('https://id.twitch.tv/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.config.get<string>('TWITCH_CLIENT_ID')!,
        client_secret: this.config.get<string>('TWITCH_CLIENT_SECRET')!,
        grant_type: 'client_credentials',
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Twitch token request failed: HTTP ${res.status}`);
    const body = (await res.json()) as { access_token: string; expires_in: number };
    this.appToken = { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
    return body.access_token;
  }

  private async helix<T>(path: string, retry = true): Promise<T> {
    const res = await fetch(`https://api.twitch.tv/helix/${path}`, {
      headers: { 'Client-Id': this.config.get<string>('TWITCH_CLIENT_ID')!, Authorization: `Bearer ${await this.token()}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 401 && retry) {
      this.appToken = null;
      return this.helix<T>(path, false);
    }
    if (!res.ok) {
      this.logger.warn(`Twitch ${path} failed: HTTP ${res.status}`);
      throw new Error(`Twitch API HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  }
}
