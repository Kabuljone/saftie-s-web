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
import { ApiExcludeEndpoint, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { OAuthProvider } from '@prisma/client';
import type { CookieOptions, Request, Response } from 'express';
import { Authenticated } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { toUser } from '../common/mappers';
import type { AuthUser, AuthedRequest } from '../common/types';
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
import { AuthService, DeviceMeta, SignedIn } from './auth.service';
import { clearSessionCookies, sessionCookieBase } from './cookies.util';
import { ensureDeviceId } from './device.util';
import { DevLoginDto, ForgotPasswordDto, LoginDto, RefreshDto, ResendOtpDto, ResetPasswordDto, SignupDto, VerifyOtpDto } from './dto/auth.dto';
import { isOAuthProvider } from './oauth-providers';
import { OAuthService } from './oauth.service';
import { OtpService } from './otp.service';
import { IssuedTokens, SESSION_EXPIRED, TokenService } from './token.service';

/** Stricter limit for endpoints that check passwords or send e-mail. */
const STRICT = { default: { limit: 10, ttl: 60_000 } };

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
    private readonly otp: OtpService,
  ) {}

  /** Which login methods work on this server (the login page hides the others). */
  @Get('providers')
  @ResponseMessage('Login providers')
  providers(): { google: boolean; discord: boolean; password: boolean } {
    return { google: this.oauth.isConfigured('google'), discord: this.oauth.isConfigured('discord'), password: this.otp.available };
  }

  // ---- E-mail + password ----------------------------------------------------------------

  @Post('signup')
  @HttpCode(200)
  @Throttle(STRICT)
  @ResponseMessage('Verification code sent')
  @ApiOperation({ summary: 'Sign up with e-mail + password: e-mails a 6-digit code (account is created on /auth/otp/verify)' })
  @ApiResponse({ status: 409, description: 'EMAIL_TAKEN' })
  signup(@Body() dto: SignupDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.auth.signup(dto.email, dto.password, this.deviceMeta(req, res));
  }

  @Post('login')
  @HttpCode(200)
  @Throttle(STRICT)
  @ResponseMessage('Login')
  @ApiOperation({ summary: 'E-mail + password login. Unknown device → { otpRequired: true, challengeId } and a code by e-mail' })
  @ApiResponse({ status: 401, description: 'INVALID_CREDENTIALS' })
  @ApiResponse({ status: 429, description: 'ACCOUNT_LOCKED' })
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const out = await this.auth.login(dto.email, dto.password, this.deviceMeta(req, res), dto.next);
    if (!out.otpRequired) return this.signedIn(res, out);
    const { otpRequired, ...challenge } = out;
    return { otpRequired, ...challenge };
  }

  @Post('otp/verify')
  @HttpCode(200)
  @Throttle(STRICT)
  @ResponseMessage('Verified')
  @ApiOperation({ summary: 'Verify the e-mailed code (sign-up or new device); starts the session and trusts this device' })
  async verifyOtp(@Body() dto: VerifyOtpDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { otpRequired: _o, ...result } = this.signedIn(res, await this.auth.verifyOtp(dto.challengeId, dto.code, this.deviceMeta(req, res), dto.next));
    return result;
  }

  @Post('otp/resend')
  @HttpCode(200)
  @Throttle(STRICT)
  @ResponseMessage('Code sent again')
  resendOtp(@Body() dto: ResendOtpDto) {
    return this.auth.resendOtp(dto.challengeId);
  }

  @Post('password/forgot')
  @HttpCode(200)
  @Throttle(STRICT)
  @ResponseMessage('If the e-mail has an account, a code was sent')
  forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.auth.forgotPassword(dto.email, this.deviceMeta(req, res));
  }

  @Post('password/reset')
  @HttpCode(200)
  @Throttle(STRICT)
  @ResponseMessage('Password changed')
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { otpRequired: _o, ...result } = this.signedIn(
      res,
      await this.auth.resetPassword(dto.challengeId, dto.code, dto.password, this.deviceMeta(req, res), dto.next),
    );
    return result;
  }

  /** The browser reports user activity (keeps the session from timing out after SESSION_IDLE_SECONDS). */
  @Post('activity')
  @HttpCode(200)
  @Authenticated()
  @ResponseMessage('Activity recorded')
  async activity(@Req() req: AuthedRequest) {
    const expiresAt = await this.tokens.touch(req.sessionId!, true);
    return { idleTimeout: this.tokens.idleSeconds, expiresAt: expiresAt.toISOString() };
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
    const sessionId = (req as AuthedRequest).sessionId;
    if (sessionId) await this.tokens.revokeSession(sessionId, 'logout');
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
    if (!token) throw new UnauthorizedException(SESSION_EXPIRED);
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

  private deviceMeta(req: Request, res: Response): DeviceMeta {
    return { ...this.meta(req), deviceHash: ensureDeviceId(req, res, this.config).deviceHash };
  }

  private signedIn(res: Response, out: SignedIn) {
    this.setSessionCookies(res, out.tokens);
    return { otpRequired: false as const, user: toUser(out.user), next: out.next };
  }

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
