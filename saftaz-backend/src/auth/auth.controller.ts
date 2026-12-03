import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { OAuthProvider } from '@prisma/client';
import type { CookieOptions, Request, Response } from 'express';
import { Authenticated } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { toUser } from '../common/mappers';
import type { AuthUser } from '../common/types';
import { randomToken } from '../common/utils/crypto.util';
import { clientIp } from '../common/utils/request.util';
import { UsersService } from '../users/users.service';
import {
  ACCESS_COOKIE,
  ACCESS_TTL_SECONDS,
  OAUTH_STATE_COOKIE,
  REFRESH_COOKIE,
  REFRESH_TTL_SECONDS,
} from './auth.constants';
import { AuthService } from './auth.service';
import { clearSessionCookies, sessionCookieBase } from './cookies.util';
import { DevLoginDto, RefreshDto } from './dto/auth.dto';
import { isOAuthProvider } from './oauth-providers';
import { OAuthService } from './oauth.service';
import { IssuedTokens, TokenService } from './token.service';

@ApiTags('auth')
@Throttle({ default: { limit: 30, ttl: 60_000 } })
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly oauth: OAuthService,
    private readonly tokens: TokenService,
    private readonly users: UsersService,
    private readonly config: ConfigService,
  ) {}

  /** Which social logins this server has credentials for (the login page hides the others). */
  @Get('providers')
  @ResponseMessage('Login providers')
  providers(): { google: boolean; discord: boolean } {
    return { google: this.oauth.isConfigured('google'), discord: this.oauth.isConfigured('discord') };
  }

  @Get('google')
  google(@Res() res: Response, @Query('redirect') redirect?: string): void {
    this.startOAuth('google', res, redirect);
  }

  @Get('discord')
  discord(@Res() res: Response, @Query('redirect') redirect?: string): void {
    this.startOAuth('discord', res, redirect);
  }

  @Get('callback/:provider')
  async callback(
    @Param('provider') provider: string,
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    if (!isOAuthProvider(provider)) throw new NotFoundException('Unknown provider');
    const stored = (req.signedCookies as Record<string, string | false> | undefined)?.[OAUTH_STATE_COOKIE];
    res.clearCookie(OAUTH_STATE_COOKIE, this.cookieBase('/api/v1/auth'));

    const [expectedState, redirectPath = '/profile'] = typeof stored === 'string' ? stored.split('|') : [];
    if (error) return res.redirect(this.frontendUrl(`/login?error=${encodeURIComponent(error)}`));
    if (!code || !state || !expectedState || state !== expectedState) {
      return res.redirect(this.frontendUrl('/login?error=invalid_state'));
    }

    try {
      const { tokens, user } = await this.auth.loginWithOAuth(provider, code, this.meta(req));
      this.setSessionCookies(res, tokens);
      // New (or not yet finished) sign-ups pick a username and accept the terms first.
      const target = user.onboarded ? redirectPath : `/welcome?next=${encodeURIComponent(redirectPath)}`;
      res.redirect(this.frontendUrl(target));
    } catch {
      res.redirect(this.frontendUrl('/login?error=oauth_failed'));
    }
  }

  @Post('logout')
  @HttpCode(200)
  @ResponseMessage('Logged out')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<null> {
    const refresh = (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE];
    if (refresh) await this.tokens.revoke(refresh);
    this.clearSessionCookies(res);
    return null;
  }

  @Get('me')
  @Authenticated()
  @ResponseMessage('Authenticated user')
  async me(@CurrentUser() user: AuthUser) {
    return toUser(await this.users.findById(user.id));
  }

  @Post('refresh')
  @HttpCode(200)
  @ResponseMessage('Session refreshed')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Body() body: RefreshDto) {
    const token = (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE] || body?.refreshToken;
    if (!token) throw new UnauthorizedException('No refresh token');
    try {
      const tokens = await this.tokens.rotate(token, this.meta(req));
      this.setSessionCookies(res, tokens);
      return { accessToken: tokens.accessToken, expiresIn: tokens.accessExpiresIn };
    } catch (err) {
      this.clearSessionCookies(res);
      throw err;
    }
  }

  /** Development-only shortcut (NODE_ENV != production and DEV_LOGIN_ENABLED=true). */
  @Post('dev-login')
  @HttpCode(200)
  @ResponseMessage('Logged in (development)')
  @ApiExcludeEndpoint()
  async devLogin(@Body() dto: DevLoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    if (!this.auth.devLoginEnabled()) throw new NotFoundException();
    const { user, tokens } = await this.auth.devLogin(dto.email, dto.username, this.meta(req));
    this.setSessionCookies(res, tokens);
    return { user: toUser(user), accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
  }

  // ---------------------------------------------------------------------------

  private startOAuth(provider: OAuthProvider, res: Response, redirect?: string): void {
    const safeRedirect = redirect && /^\/(?!\/)[\w\-/?=&%.]*$/.test(redirect) ? redirect : '/profile';
    if (safeRedirect.includes('|')) throw new BadRequestException('Invalid redirect');
    // Browser navigation: send the user back to the login page instead of showing raw JSON.
    if (!this.oauth.isConfigured(provider)) return res.redirect(this.frontendUrl('/login?error=provider_unavailable'));
    const state = randomToken(24);
    const url = this.oauth.authorizationUrl(provider, state);
    res.cookie(OAUTH_STATE_COOKIE, `${state}|${safeRedirect}`, {
      ...this.cookieBase('/api/v1/auth'),
      signed: true,
      maxAge: 10 * 60 * 1000,
    });
    res.redirect(url);
  }

  private meta(req: Request) {
    return { userAgent: req.headers['user-agent'] ?? null, ip: clientIp(req) };
  }

  private frontendUrl(path: string): string {
    return `${(this.config.get<string>('FRONTEND_URL') || 'http://localhost:3000').replace(/\/$/, '')}${path}`;
  }

  private cookieBase(path = '/'): CookieOptions {
    return sessionCookieBase(this.config, path);
  }

  private setSessionCookies(res: Response, tokens: IssuedTokens): void {
    res.cookie(ACCESS_COOKIE, tokens.accessToken, { ...this.cookieBase('/'), maxAge: ACCESS_TTL_SECONDS * 1000 });
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
      ...this.cookieBase('/api/v1/auth'),
      maxAge: REFRESH_TTL_SECONDS * 1000,
    });
  }

  private clearSessionCookies(res: Response): void {
    clearSessionCookies(res, this.config);
  }
}
