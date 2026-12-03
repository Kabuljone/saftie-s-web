import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { RequireOnboarded, Roles } from '../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import type { AuthUser } from '../common/types';
import { clientIp } from '../common/utils/request.util';
import { CreateGiveawayDto, GiveawayQueryDto, UpdateGiveawayDto } from './dto/giveaway.dto';
import { GiveawaysService } from './giveaways.service';

@ApiTags('giveaways')
@Controller('giveaways')
export class GiveawaysController {
  constructor(private readonly giveaways: GiveawaysService) {}

  @Get()
  @ResponseMessage('Giveaways retrieved')
  list(@Query() q: GiveawayQueryDto, @CurrentUser() user?: AuthUser) {
    return this.giveaways.list(q, user);
  }

  @Get(':id')
  @ResponseMessage('Giveaway retrieved')
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user?: AuthUser) {
    return this.giveaways.get(id, user);
  }

  @Post(':id/enter')
  @HttpCode(200)
  @RequireOnboarded()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ResponseMessage('You have entered the giveaway')
  enter(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.giveaways.enter(id, user);
  }

  @Get(':id/entries')
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Giveaway entries retrieved')
  entries(@Param('id', ParseUUIDPipe) id: string, @Query() q: PaginationQueryDto, @CurrentUser() user: AuthUser) {
    return this.giveaways.entries(id, q, user);
  }

  @Post(':id/draw')
  @HttpCode(200)
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Winners drawn')
  draw(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.giveaways.draw(id, user, clientIp(req));
  }

  @Post()
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Giveaway created')
  create(@Body() dto: CreateGiveawayDto, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.giveaways.create(dto, user, clientIp(req));
  }

  @Patch(':id')
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Giveaway updated')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateGiveawayDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.giveaways.update(id, dto, user, clientIp(req));
  }
}
