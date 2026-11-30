import { Body, Controller, Get, HttpCode, Post, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/types';
import { clientIp } from '../common/utils/request.util';
import { CreateScheduledStreamDto, StreamHistoryQueryDto, StreamerQueryDto } from './dto/stream.dto';
import { StreamSyncService } from './stream-sync.service';
import { StreamsService } from './streams.service';

@ApiTags('streams')
@Controller('streams')
export class StreamsController {
  constructor(
    private readonly streams: StreamsService,
    private readonly sync: StreamSyncService,
  ) {}

  @Get('current')
  @SkipThrottle()
  @ResponseMessage('Stream information retrieved')
  current(@Query() q: StreamerQueryDto) {
    return this.streams.current(q.streamer);
  }

  @Get('history')
  @ResponseMessage('Stream history retrieved')
  history(@Query() q: StreamHistoryQueryDto) {
    return this.streams.history(q);
  }

  @Get('schedule')
  @ResponseMessage('Stream schedule retrieved')
  schedule(@Query() q: StreamerQueryDto) {
    return this.streams.schedule(q.streamer);
  }

  @Post('schedule')
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Scheduled stream created')
  createScheduled(@Body() dto: CreateScheduledStreamDto, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.streams.createScheduled(dto, user, clientIp(req));
  }

  /** Force a sync with YouTube / Twitch now (normally runs every 60s). */
  @Post('sync')
  @HttpCode(200)
  @Roles(Role.ADMIN)
  @ResponseMessage('Stream status synchronised')
  async syncNow(@Query() q: StreamerQueryDto) {
    const results = await this.sync.syncAll();
    return { results, current: await this.streams.current(q.streamer) };
  }
}
