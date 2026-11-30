import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuthProvider } from '@prisma/client';
import { OAUTH_PROVIDERS, OAuthProfile, OAuthTokenResponse } from './oauth-providers';

/** OAuth 2.0 authorization-code flow for Google and Discord (no passport needed). */
@Injectable()
export class OAuthService {
  constructor(private readonly config: ConfigService) {}

  isConfigured(provider: OAuthProvider): boolean {
    const p = OAUTH_PROVIDERS[provider];
    return !!this.config.get(p.clientIdEnv) && !!this.config.get(p.clientSecretEnv);
  }

  redirectUri(provider: OAuthProvider): string {
    const backend = (this.config.get<string>('BACKEND_URL') || 'http://localhost:4000').replace(/\/$/, '');
    return `${backend}/api/v1/auth/callback/${provider}`;
  }

  authorizationUrl(provider: OAuthProvider, state: string): string {
    this.assertConfigured(provider);
    const p = OAUTH_PROVIDERS[provider];
    const params = new URLSearchParams({
      client_id: this.config.get<string>(p.clientIdEnv)!,
      redirect_uri: this.redirectUri(provider),
      response_type: 'code',
      scope: p.scope,
      state,
      ...(p.extraAuthParams ?? {}),
    });
    return `${p.authorizeUrl}?${params.toString()}`;
  }

  async exchangeCode(provider: OAuthProvider, code: string): Promise<{ tokens: OAuthTokenResponse; profile: OAuthProfile }> {
    this.assertConfigured(provider);
    const p = OAUTH_PROVIDERS[provider];
    const res = await fetch(p.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        client_id: this.config.get<string>(p.clientIdEnv)!,
        client_secret: this.config.get<string>(p.clientSecretEnv)!,
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.redirectUri(provider),
      }),
    });
    if (!res.ok) throw new BadRequestException(`OAuth code exchange failed (${res.status})`);
    const tokens = (await res.json()) as OAuthTokenResponse;
    if (!tokens.access_token) throw new BadRequestException('OAuth provider returned no access token');
    const profile = await p.fetchProfile(tokens.access_token);
    return { tokens, profile };
  }

  private assertConfigured(provider: OAuthProvider): void {
    if (!this.isConfigured(provider)) {
      throw new ServiceUnavailableException(`${provider} login is not configured on this server`);
    }
  }
}
