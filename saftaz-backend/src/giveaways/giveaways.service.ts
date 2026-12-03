import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { GiveawayStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { StreamerContextService } from '../common/streamer-context.service';
import { PaginationQueryDto, pageArgs, paginate } from '../common/dto/pagination.dto';
import { toGiveaway, toPublicUser } from '../common/mappers';
import type { AuthUser } from '../common/types';
import { PointsService } from '../community/points.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeGateway } from '../notifications/realtime.gateway';
import { pickWinners } from './draw.util';
import { CreateGiveawayDto, GiveawayQueryDto, UpdateGiveawayDto } from './dto/giveaway.dto';

const DETAIL_INCLUDE = {
  _count: { select: { entries: true } },
  entries: {
    where: { isWinner: true },
    include: { user: { select: { id: true, username: true, avatarUrl: true } } },
  },
} satisfies Prisma.GiveawayInclude;

@Injectable()
export class GiveawaysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ctx: StreamerContextService,
    private readonly points: PointsService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async list(q: GiveawayQueryDto, user?: AuthUser) {
    const streamerId = await this.ctx.resolveId(q.streamer);
    const staff = await this.ctx.canManage(user, streamerId);
    const where: Prisma.GiveawayWhereInput = {
      streamerId,
      ...(q.status ? { status: q.status } : {}),
      ...(!staff ? { status: q.status && q.status !== 'DRAFT' ? q.status : { not: GiveawayStatus.DRAFT } } : {}),
    };
    const { skip, take } = pageArgs(q);
    const [items, total] = await Promise.all([
      this.prisma.giveaway.findMany({ where, include: DETAIL_INCLUDE, orderBy: [{ createdAt: 'desc' }], skip, take }),
      this.prisma.giveaway.count({ where }),
    ]);
    const entered = await this.enteredSet(user, items.map((g) => g.id));
    return paginate(
      items.map((g) => toGiveaway(g, user ? entered.has(g.id) : undefined)),
      total,
      q,
    );
  }

  async get(id: string, user?: AuthUser) {
    const g = await this.prisma.giveaway.findUnique({ where: { id }, include: DETAIL_INCLUDE });
    if (!g) throw new NotFoundException('Giveaway not found');
    if (g.status === GiveawayStatus.DRAFT && !(await this.ctx.canManage(user, g.streamerId))) {
      throw new NotFoundException('Giveaway not found');
    }
    const entered = await this.enteredSet(user, [g.id]);
    return toGiveaway(g, user ? entered.has(g.id) : undefined);
  }

  /** Enter a giveaway. Entry creation and point payment are one transaction. */
  async enter(id: string, user: AuthUser) {
    await this.points.transaction(async (tx) => {
      const g = await tx.giveaway.findUnique({ where: { id } });
      if (!g || g.status === GiveawayStatus.DRAFT) throw new NotFoundException('Giveaway not found');
      if (g.status !== GiveawayStatus.OPEN) throw new BadRequestException('This giveaway is not open');
      const now = new Date();
      if (g.startsAt && g.startsAt > now) throw new BadRequestException('This giveaway has not started yet');
      if (g.endsAt && g.endsAt < now) throw new BadRequestException('This giveaway has ended');

      const existing = await tx.giveawayEntry.findUnique({ where: { giveawayId_userId: { giveawayId: id, userId: user.id } } });
      if (existing) throw new ConflictException('You have already entered this giveaway');

      const entry = await tx.giveawayEntry.create({ data: { giveawayId: id, userId: user.id } });
      if (g.costPoints > 0) {
        await this.points.apply(tx, {
          userId: user.id,
          streamerId: g.streamerId,
          amount: -g.costPoints,
          reason: `Giveaway entry: ${g.title}`.slice(0, 255),
          refType: 'giveaway_entry',
          refId: entry.id,
        });
      }
    });
    return this.get(id, user);
  }

  async entries(id: string, q: PaginationQueryDto, user: AuthUser) {
    const g = await this.findOrThrow(id);
    await this.ctx.assertCanManage(user, g.streamerId);
    const { skip, take } = pageArgs(q);
    const where = { giveawayId: id };
    const [rows, total] = await Promise.all([
      this.prisma.giveawayEntry.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip,
        take,
        include: { user: { select: { id: true, username: true, avatarUrl: true } } },
      }),
      this.prisma.giveawayEntry.count({ where }),
    ]);
    return paginate(
      rows.map((e) => ({ id: e.id, user: toPublicUser(e.user), isWinner: e.isWinner, createdAt: e.createdAt.toISOString() })),
      total,
      q,
    );
  }

  /**
   * Draw winners. Fair (CSPRNG), atomic (one transaction holding a row lock on the
   * giveaway) and idempotent: a giveaway can only ever be drawn once.
   */
  async draw(id: string, user: AuthUser, ip: string | null) {
    const g0 = await this.findOrThrow(id);
    await this.ctx.assertCanManage(user, g0.streamerId);

    const winners = await this.prisma.$transaction(async (tx) => {
      // Lock the giveaway row so two concurrent draws cannot both succeed.
      const locked = await tx.$queryRaw<{ status: GiveawayStatus; winner_count: number; title: string }[]>`
        SELECT status, winner_count, title FROM giveaways WHERE id = ${id}::uuid FOR UPDATE`;
      const g = locked[0];
      if (!g) throw new NotFoundException('Giveaway not found');
      if (g.status === GiveawayStatus.DRAWN) throw new ConflictException('Winners have already been drawn');
      if (g.status === GiveawayStatus.DRAFT) throw new BadRequestException('Publish the giveaway before drawing');

      const entries = await tx.giveawayEntry.findMany({
        where: { giveawayId: id, user: { isBanned: false } },
        select: { id: true, userId: true },
      });
      if (!entries.length) throw new BadRequestException('Nobody has entered this giveaway yet');

      const picked = pickWinners(entries, g.winner_count);
      const now = new Date();
      await tx.giveawayEntry.updateMany({ where: { id: { in: picked.map((p) => p.id) } }, data: { isWinner: true, wonAt: now } });
      await tx.giveaway.update({ where: { id }, data: { status: GiveawayStatus.DRAWN, drawnAt: now, drawnById: user.id } });
      await this.notifications.notifyMany(
        picked.map((p) => p.userId),
        '🎉 Та giveaway-д яллаа!',
        `"${g.title}" giveaway-н азтанаар шалгарлаа. Стример тантай удахгүй холбогдоно.`,
        tx,
      );
      await this.audit.log(
        {
          actorId: user.id,
          streamerId: g0.streamerId,
          action: 'giveaway.draw',
          entityType: 'giveaway',
          entityId: id,
          metadata: { entries: entries.length, winners: picked.map((p) => p.userId) },
          ip,
        },
        tx,
      );
      return picked;
    });

    const result = await this.get(id, user);
    this.realtime.emitGiveawayDrawn({ giveawayId: id, winners: result.winners });
    return { ...result, drawnWinnerIds: winners.map((w) => w.userId) };
  }

  async create(dto: CreateGiveawayDto, user: AuthUser, ip: string | null) {
    const { streamer, startsAt, endsAt, ...data } = dto;
    const streamerId = await this.ctx.resolveId(streamer);
    await this.ctx.assertCanManage(user, streamerId);
    this.assertDates(startsAt, endsAt);
    const g = await this.prisma.giveaway.create({
      data: {
        ...data,
        streamerId,
        startsAt: startsAt ? new Date(startsAt) : null,
        endsAt: endsAt ? new Date(endsAt) : null,
      },
      include: DETAIL_INCLUDE,
    });
    await this.audit.log({ actorId: user.id, streamerId, action: 'giveaway.create', entityType: 'giveaway', entityId: g.id, ip });
    return toGiveaway(g);
  }

  async update(id: string, dto: UpdateGiveawayDto, user: AuthUser, ip: string | null) {
    const existing = await this.findOrThrow(id);
    await this.ctx.assertCanManage(user, existing.streamerId);
    if (existing.status === GiveawayStatus.DRAWN) throw new ConflictException('A drawn giveaway cannot be edited');
    const { streamer: _s, startsAt, endsAt, ...data } = dto;
    this.assertDates(startsAt ?? existing.startsAt?.toISOString(), endsAt ?? existing.endsAt?.toISOString());
    const g = await this.prisma.giveaway.update({
      where: { id },
      data: {
        ...data,
        ...(startsAt !== undefined ? { startsAt: startsAt ? new Date(startsAt) : null } : {}),
        ...(endsAt !== undefined ? { endsAt: endsAt ? new Date(endsAt) : null } : {}),
      },
      include: DETAIL_INCLUDE,
    });
    await this.audit.log({
      actorId: user.id,
      streamerId: existing.streamerId,
      action: 'giveaway.update',
      entityType: 'giveaway',
      entityId: id,
      metadata: { fields: Object.keys(dto) },
      ip,
    });
    return toGiveaway(g);
  }

  private assertDates(startsAt?: string, endsAt?: string) {
    if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) {
      throw new BadRequestException('endsAt must be after startsAt');
    }
  }

  private async findOrThrow(id: string) {
    const g = await this.prisma.giveaway.findUnique({ where: { id } });
    if (!g) throw new NotFoundException('Giveaway not found');
    return g;
  }

  private async enteredSet(user: AuthUser | undefined, ids: string[]): Promise<Set<string>> {
    if (!user || !ids.length) return new Set();
    const rows = await this.prisma.giveawayEntry.findMany({
      where: { userId: user.id, giveawayId: { in: ids } },
      select: { giveawayId: true },
    });
    return new Set(rows.map((r) => r.giveawayId));
  }
}
