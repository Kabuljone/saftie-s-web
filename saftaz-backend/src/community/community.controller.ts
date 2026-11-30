import { Body, Controller, Get, HttpCode, Post, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, NotEquals } from 'class-validator';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { AuditService } from '../common/audit.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Authenticated, Roles } from '../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { StreamerContextService } from '../common/streamer-context.service';
import type { AuthUser } from '../common/types';
import { clientIp } from '../common/utils/request.util';
import { LeaderboardService } from '../leaderboard/leaderboard.service';
import { PointsService } from './points.service';

export class CommunityQueryDto extends PaginationQueryDto {
  @IsOptional() @IsString() @MaxLength(64) streamer?: string;
}

export class AwardPointsDto {
  @IsUUID() userId: string;
  @Type(() => Number) @IsInt() @Min(-100000) @Max(100000) @NotEquals(0) amount: number;
  @IsString() @MaxLength(255) reason: string;
  @IsOptional() @IsString() @MaxLength(64) streamer?: string;
}

@ApiTags('community')
@Controller('community')
export class CommunityController {
  constructor(
    private readonly leaderboardService: LeaderboardService,
    private readonly points: PointsService,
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
