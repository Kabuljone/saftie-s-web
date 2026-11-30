import { OAuthProvider } from '@prisma/client';

export interface OAuthProfile {
  providerId: string;
  email: string | null;
  emailVerified: boolean;
  username: string;
  avatarUrl: string | null;
}

export interface OAuthTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
}

export interface ProviderConfig {
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  clientIdEnv: string;
  clientSecretEnv: string;
  extraAuthParams?: Record<string, string>;
  fetchProfile(accessToken: string): Promise<OAuthProfile>;
}

async function getJson<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new Error(`Profile request failed with HTTP ${res.status}`);
  return (await res.json()) as T;
}

export const OAUTH_PROVIDERS: Record<OAuthProvider, ProviderConfig> = {
  google: {
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: 'openid email profile',
    clientIdEnv: 'GOOGLE_CLIENT_ID',
    clientSecretEnv: 'GOOGLE_CLIENT_SECRET',
    extraAuthParams: { access_type: 'offline', prompt: 'select_account' },
    async fetchProfile(accessToken) {
      const p = await getJson<{
        sub: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        given_name?: string;
        picture?: string;
      }>('https://openidconnect.googleapis.com/v1/userinfo', accessToken);
      return {
        providerId: p.sub,
        email: p.email ?? null,
        emailVerified: !!p.email_verified,
        username: p.name || p.given_name || (p.email ? p.email.split('@')[0] : 'viewer'),
        avatarUrl: p.picture ?? null,
      };
    },
  },
  discord: {
    authorizeUrl: 'https://discord.com/oauth2/authorize',
    tokenUrl: 'https://discord.com/api/oauth2/token',
    scope: 'identify email',
    clientIdEnv: 'DISCORD_CLIENT_ID',
    clientSecretEnv: 'DISCORD_CLIENT_SECRET',
    extraAuthParams: { prompt: 'none' },
    async fetchProfile(accessToken) {
      const p = await getJson<{
        id: string;
        username: string;
        global_name?: string | null;
        email?: string | null;
        verified?: boolean;
        avatar?: string | null;
      }>('https://discord.com/api/users/@me', accessToken);
      return {
        providerId: p.id,
        email: p.email ?? null,
        emailVerified: !!p.verified,
        username: p.global_name || p.username,
        avatarUrl: p.avatar ? `https://cdn.discordapp.com/avatars/${p.id}/${p.avatar}.png?size=256` : null,
      };
    },
  },
};

export function isOAuthProvider(value: string): value is OAuthProvider {
  return value === 'google' || value === 'discord';
}
