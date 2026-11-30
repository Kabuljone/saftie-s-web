import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/types';
import { clientIp } from '../common/utils/request.util';
import { CreateVideoDto, UpdateVideoDto, VideoQueryDto } from './dto/video.dto';
import { VideosService } from './videos.service';

@ApiTags('videos')
@Controller('videos')
export class VideosController {
  constructor(private readonly videos: VideosService) {}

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
