import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Put, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/types';
import { clientIp } from '../common/utils/request.util';
import { PutSocialsDto, UpdateStreamerDto } from './dto/streamer.dto';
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
