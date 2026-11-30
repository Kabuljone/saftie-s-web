import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { StreamerContextService } from '../common/streamer-context.service';
import { pageArgs, paginate } from '../common/dto/pagination.dto';
import { toEvent } from '../common/mappers';
import type { AuthUser } from '../common/types';
import { CreateEventDto, EventQueryDto, UpdateEventDto } from './dto/event.dto';

@Injectable()
export class EventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ctx: StreamerContextService,
    private readonly audit: AuditService,
  ) {}

  async list(q: EventQueryDto) {
    const streamerId = await this.ctx.resolveId(q.streamer);
    const now = new Date();
    const where: Prisma.EventWhereInput = {
      streamerId,
      ...(q.upcoming ? { OR: [{ startAt: { gte: now } }, { endAt: { gte: now } }] } : {}),
    };
    const { skip, take } = pageArgs(q);
    const [items, total] = await Promise.all([
      this.prisma.event.findMany({ where, orderBy: { startAt: q.order ?? (q.upcoming ? 'asc' : 'desc') }, skip, take }),
      this.prisma.event.count({ where }),
    ]);
    return paginate(items.map(toEvent), total, q);
  }

  async create(dto: CreateEventDto, user: AuthUser, ip: string | null) {
    const { streamer, startAt, endAt, ...data } = dto;
    const streamerId = await this.ctx.resolveId(streamer);
    await this.ctx.assertCanManage(user, streamerId);
    if (endAt && new Date(endAt) <= new Date(startAt)) throw new BadRequestException('endAt must be after startAt');
    const event = await this.prisma.event.create({
      data: { ...data, streamerId, startAt: new Date(startAt), endAt: endAt ? new Date(endAt) : null },
    });
    await this.audit.log({ actorId: user.id, streamerId, action: 'event.create', entityType: 'event', entityId: event.id, ip });
    return toEvent(event);
  }

  async update(id: string, dto: UpdateEventDto, user: AuthUser, ip: string | null) {
    const existing = await this.findOrThrow(id);
    await this.ctx.assertCanManage(user, existing.streamerId);
    const { streamer: _s, startAt, endAt, ...data } = dto;
    const start = startAt ? new Date(startAt) : existing.startAt;
    const end = endAt !== undefined ? (endAt ? new Date(endAt) : null) : existing.endAt;
    if (end && end <= start) throw new BadRequestException('endAt must be after startAt');
    const event = await this.prisma.event.update({ where: { id }, data: { ...data, startAt: start, endAt: end } });
    await this.audit.log({
      actorId: user.id,
      streamerId: existing.streamerId,
      action: 'event.update',
      entityType: 'event',
      entityId: id,
      metadata: { fields: Object.keys(dto) },
      ip,
    });
    return toEvent(event);
  }

  async remove(id: string, user: AuthUser, ip: string | null) {
    const existing = await this.findOrThrow(id);
    await this.ctx.assertCanManage(user, existing.streamerId);
    await this.prisma.event.delete({ where: { id } });
    await this.audit.log({
      actorId: user.id,
      streamerId: existing.streamerId,
      action: 'event.delete',
      entityType: 'event',
      entityId: id,
      metadata: { title: existing.title },
      ip,
    });
    return { id };
  }

  private async findOrThrow(id: string) {
    const e = await this.prisma.event.findUnique({ where: { id } });
    if (!e) throw new NotFoundException('Event not found');
    return e;
  }
}
