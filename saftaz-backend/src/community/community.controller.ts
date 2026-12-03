import { Body, Controller, Get, HttpCode, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiCookieAuth, ApiOperation, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, NotEquals } from 'class-validator';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { AuditService } from '../common/audit.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Authenticated, RequireOnboarded, Roles } from '../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { StreamerContextService } from '../common/streamer-context.service';
import type { AuthUser } from '../common/types';
import { clientIp } from '../common/utils/request.util';
import { LeaderboardService } from '../leaderboard/leaderboard.service';
import { EarnService } from './earn.service';
import { PointsService } from './points.service';

export class CommunityQueryDto extends PaginationQueryDto {
  @IsOptional() @IsString() @MaxLength(64) streamer?: string;
}

export class StreamerQueryDto {
  @IsOptional() @IsString() @MaxLength(64) streamer?: string;
}

export class AwardPointsDto {
  @IsUUID() userId: string;
  @Type(() => Number) @IsInt() @Min(-100000) @Max(100000) @NotEquals(0) amount: number;
  @IsString() @MaxLength(255) reason: string;
  @IsOptional() @IsString() @MaxLength(64) streamer?: string;
}

export class HeartbeatDto {
  @ApiProperty({ description: 'Id of the LIVE stream being watched (from GET /streams/current)', format: 'uuid' })
  @IsUUID()
  streamId: string;
}

@ApiTags('community')
@Controller('community')
export class CommunityController {
  constructor(
    private readonly leaderboardService: LeaderboardService,
    private readonly points: PointsService,
    private readonly earn: EarnService,
    private readonly ctx: StreamerContextService,
    private readonly audit: AuditService,
  ) {}

  @Get('leaderboard')
  @ResponseMessage('Leaderboard retrieved')
  async leaderboard(@Query() q: CommunityQueryDto) {
    return this.leaderboardService.leaderboard(await this.ctx.resolveId(q.streamer), q);
  }

  @Get('points')
  @Authenticated()
  @ResponseMessage('Points retrieved')
  async myPoints(@CurrentUser() user: AuthUser, @Query() q: CommunityQueryDto) {
    return this.points.summary(user.id, await this.ctx.resolveId(q.streamer));
  }

  @Get('checkin')
  @Authenticated()
  @ApiBearerAuth()
  @ApiCookieAuth('saftaz_at')
  @ApiOperation({
    summary: "Today's check-in state",
    description: 'Returns { checkedInToday, streak, reward, nextAt }. Days are Ulaanbaatar (UTC+8) calendar days.',
  })
  @ResponseMessage('Check-in state retrieved')
  async checkinState(@CurrentUser() user: AuthUser, @Query() q: StreamerQueryDto) {
    return this.earn.checkinStatus(user.id, await this.ctx.resolveId(q.streamer));
  }

  @Post('checkin')
  @HttpCode(200)
  @RequireOnboarded()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiBearerAuth()
  @ApiCookieAuth('saftaz_at')
  @ApiOperation({
    summary: 'Daily check-in',
    description: 'Once per Ulaanbaatar calendar day. Reward 50, +10 per consecutive day, max 100. Returns { awarded, balance, streak }.',
  })
  @ApiResponse({ status: 403, description: 'ONBOARDING_REQUIRED: sign-up not finished' })
  @ApiResponse({ status: 409, description: 'Already checked in today' })
  @ResponseMessage('Checked in')
  async checkin(@CurrentUser() user: AuthUser, @Query() q: StreamerQueryDto) {
    return this.earn.checkin(user.id, await this.ctx.resolveId(q.streamer));
  }

  @Post('watch/heartbeat')
  @HttpCode(200)
  @RequireOnboarded()
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @ApiBearerAuth()
  @ApiCookieAuth('saftaz_at')
  @ApiOperation({
    summary: 'LIVE watch heartbeat',
    description:
      'Send every 60 s while watching a LIVE stream. 1 point per accepted heartbeat, max 240 per day; ' +
      'heartbeats less than 50 s after the last accepted one return awarded: 0. Returns { awarded, balance, todayTotal, dailyCap }.',
  })
  @ApiResponse({ status: 404, description: 'Stream not found' })
  @ApiResponse({ status: 409, description: 'Stream is not live' })
  @ResponseMessage('Heartbeat recorded')
  async heartbeat(@CurrentUser() user: AuthUser, @Body() dto: HeartbeatDto) {
    return this.earn.heartbeat(user.id, dto.streamId);
  }

  /** Streamer/Admin: grant or remove points (e.g. for stream activity, events). */
  @Post('points/award')
  @HttpCode(200)
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Points updated')
  async award(@Body() dto: AwardPointsDto, @CurrentUser() user: AuthUser, @Req() req: Request) {
    const streamerId = await this.ctx.resolveId(dto.streamer);
    await this.ctx.assertCanManage(user, streamerId);
    const balance = await this.points.change({
      userId: dto.userId,
      streamerId,
      amount: dto.amount,
      reason: dto.reason,
      refType: 'manual',
    });
    await this.audit.log({
      actorId: user.id,
      streamerId,
      action: 'points.award',
      entityType: 'user',
      entityId: dto.userId,
      metadata: { amount: dto.amount, reason: dto.reason },
      ip: clientIp(req),
    });
    return { userId: dto.userId, balance };
  }
}
