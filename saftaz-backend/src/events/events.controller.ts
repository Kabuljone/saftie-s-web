import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/types';
import { clientIp } from '../common/utils/request.util';
import { CreateEventDto, EventQueryDto, UpdateEventDto } from './dto/event.dto';
import { EventsService } from './events.service';

@ApiTags('events')
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  @ResponseMessage('Events retrieved')
  list(@Query() q: EventQueryDto) {
    return this.events.list(q);
  }

  @Post()
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Event created')
  create(@Body() dto: CreateEventDto, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.events.create(dto, user, clientIp(req));
  }

  @Patch(':id')
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Event updated')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEventDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.events.update(id, dto, user, clientIp(req));
  }

  @Delete(':id')
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Event deleted')
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.events.remove(id, user, clientIp(req));
  }
}
