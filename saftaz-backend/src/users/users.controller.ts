import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Query, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiCookieAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { clearSessionCookies } from '../auth/cookies.util';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Authenticated } from '../common/decorators/roles.decorator';
import { toUser } from '../common/mappers';
import type { AuthUser, AuthedRequest } from '../common/types';
import { clientIp } from '../common/utils/request.util';
import { OnboardDto, UpdateMeDto, UsernameQueryDto } from './dto/users.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly config: ConfigService,
  ) {}

  @Get('username-available')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Check a username',
    description: "{ available, reason?: 'taken' | 'invalid' | 'reserved' }. A signed-in user's own name counts as available.",
  })
  @ResponseMessage('Username checked')
  available(@Query() q: UsernameQueryDto, @Req() req: AuthedRequest) {
    return this.users.availability(q.username, req.user?.id);
  }

  @Post('me/onboard')
  @HttpCode(200)
  @Authenticated()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiBearerAuth()
  @ApiCookieAuth('saftaz_at')
  @ApiOperation({ summary: 'Finish sign-up', description: 'Pick a username and accept the terms. Grants the welcome bonus. Returns User.' })
  @ApiResponse({ status: 400, description: 'USERNAME_INVALID or terms not accepted' })
  @ApiResponse({ status: 409, description: 'USERNAME_TAKEN, USERNAME_RESERVED or ALREADY_ONBOARDED' })
  @ResponseMessage('Sign-up complete')
  async onboard(@CurrentUser() user: AuthUser, @Body() dto: OnboardDto, @Req() req: Request) {
    return toUser(await this.users.onboard(user.id, dto.username, clientIp(req)));
  }

  @Patch('me')
  @Authenticated()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiBearerAuth()
  @ApiCookieAuth('saftaz_at')
  @ApiOperation({ summary: 'Update my profile', description: 'Change the username (same rules as sign-up). Returns User.' })
  @ResponseMessage('Profile updated')
  async updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateMeDto, @Req() req: Request) {
    return toUser(await this.users.updateMe(user.id, dto, clientIp(req)));
  }

  @Delete('me')
  @HttpCode(204)
  @Authenticated()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiBearerAuth()
  @ApiCookieAuth('saftaz_at')
  @ApiOperation({
    summary: 'Delete my account',
    description: 'Removes logins, sessions, notifications and balances; the account is anonymised. The last admin cannot delete themselves (409 LAST_ADMIN).',
  })
  async deleteMe(@CurrentUser() user: AuthUser, @Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.users.deleteMe(user.id, clientIp(req));
    clearSessionCookies(res, this.config);
  }
}
