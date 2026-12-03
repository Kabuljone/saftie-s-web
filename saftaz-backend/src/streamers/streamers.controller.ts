import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Put, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/types';
import { clientIp } from '../common/utils/request.util';
import { PutChannelsDto, PutGameStatsDto, PutSocialsDto, UpdateStreamerDto } from './dto/streamer.dto';
import { StreamersService } from './streamers.service';

@ApiTags('streamers')
@Controller('streamers')
export class StreamersController {
  constructor(private readonly streamers: StreamersService) {}

  @Get(':slug')
  @ResponseMessage('Streamer profile retrieved')
  get(@Param('slug') slug: string) {
    return this.streamers.getBySlug(slug);
  }

  @Get(':slug/game-stats')
  @ResponseMessage('Game stats retrieved')
  gameStats(@Param('slug') slug: string) {
    return this.streamers.gameStats(slug);
  }

  @Get(':slug/stats')
  @ApiOperation({
    summary: 'Channel statistics',
    description:
      '{ youtubeSubscribers, youtubeViews, youtubeVideos, kickFollowers, hoursStreamed, communityMembers, updatedAt }. ' +
      'External numbers are refreshed every 30 min; null means unknown (hide it).',
  })
  @ResponseMessage('Streamer stats retrieved')
  stats(@Param('slug') slug: string) {
    return this.streamers.stats(slug);
  }

  @Put(':id/channels')
  @Roles(Role.STREAMER, Role.ADMIN)
  @ApiOperation({
    summary: 'Link YouTube / Kick channels',
    description: 'Omit a field to keep it, null to unlink. A YouTube handle is resolved to a channel id when YOUTUBE_API_KEY is set.',
  })
  @ResponseMessage('Channels updated')
  putChannels(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PutChannelsDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.streamers.putChannels(id, dto, user, clientIp(req));
  }

  @Put(':id/game-stats')
  @Roles(Role.STREAMER, Role.ADMIN)
  @ApiOperation({ summary: 'Update game stats', description: 'Upserts the listed games; games not listed are left unchanged. Returns GameStat[].' })
  @ResponseMessage('Game stats updated')
  putGameStats(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PutGameStatsDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.streamers.putGameStats(id, dto, user, clientIp(req));
  }

  @Patch(':id')
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Streamer profile updated')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStreamerDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.streamers.update(id, dto, user, clientIp(req));
  }

  @Get(':id/socials')
  @ResponseMessage('Social links retrieved')
  socials(@Param('id', ParseUUIDPipe) id: string) {
    return this.streamers.getSocials(id);
  }

  @Put(':id/socials')
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Social links updated')
  putSocials(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PutSocialsDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.streamers.putSocials(id, dto, user, clientIp(req));
  }
}
