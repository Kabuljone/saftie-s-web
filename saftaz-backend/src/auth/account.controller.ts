import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Authenticated } from '../common/decorators/roles.decorator';
import type { AuthUser, AuthedRequest } from '../common/types';
import { clientIp } from '../common/utils/request.util';
import { AuthService } from './auth.service';
import { ChangePasswordDto } from './dto/auth.dto';

/** Password management for the signed-in user (lives here because it needs the auth services). */
@ApiTags('users')
@Controller('users')
export class AccountController {
  constructor(private readonly auth: AuthService) {}

  @Post('me/password')
  @HttpCode(200)
  @Authenticated()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ResponseMessage('Password saved')
  @ApiOperation({ summary: 'Change (or first set) my password; signs out my other sessions' })
  @ApiResponse({ status: 401, description: 'INVALID_CREDENTIALS (wrong current password)' })
  async changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto, @Req() req: AuthedRequest): Promise<null> {
    await this.auth.changePassword(user.id, req.sessionId, dto.currentPassword, dto.newPassword, clientIp(req));
    return null;
  }
}
