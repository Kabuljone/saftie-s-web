import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { StreamerQueryDto } from '../streams/dto/stream.dto';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/types';
import { clientIp } from '../common/utils/request.util';
import { CreateVideoDto, UpdateVideoDto, VideoQueryDto } from './dto/video.dto';
import { VideoImportService } from './video-import.service';
import { VideosService } from './videos.service';

@ApiTags('videos')
@Controller('videos')
export class VideosController {
  constructor(
    private readonly videos: VideosService,
    private readonly importer: VideoImportService,
  ) {}

  @Get()
  @ResponseMessage('Videos retrieved')
  list(@Query() q: VideoQueryDto) {
    return this.videos.list(q);
  }

  @Get(':id')
  @ResponseMessage('Video retrieved')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.videos.get(id);
  }

  @Post()
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Video created')
  create(@Body() dto: CreateVideoDto, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.videos.create(dto, user, clientIp(req));
  }

  @Post('sync')
  @HttpCode(200)
  @Roles(Role.STREAMER, Role.ADMIN)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Import latest YouTube uploads now',
    description:
      'Reads the channel RSS feed (no quota). New videos are added (Shorts as CLIP, others as VOD); ' +
      'existing ones get fresh view counts. Admin-edited videos keep their title/category/description/thumbnail. ' +
      'Returns { streamerId, status, fetched, created, updated }.',
  })
  @ResponseMessage('Videos synced')
  sync(@Query() q: StreamerQueryDto, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.videos.sync(q.streamer, user, clientIp(req), this.importer);
  }

  @Patch(':id')
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Video updated')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVideoDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.videos.update(id, dto, user, clientIp(req));
  }

  @Delete(':id')
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Video deleted')
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.videos.remove(id, user, clientIp(req));
  }
}
