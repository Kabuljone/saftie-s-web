import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { GiveawayStatus, Prisma, Role, StreamStatus, StreamerMemberRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { StreamerContextService } from '../common/streamer-context.service';
import { orderBy, pageArgs, paginate } from '../common/dto/pagination.dto';
import { toPublicUser, toUser, toVideo } from '../common/mappers';
import type { AuthUser } from '../common/types';
import { AdminUsersQueryDto, AnalyticsQueryDto, AuditLogQueryDto, UpdateRoleDto } from './dto/admin.dto';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ctx: StreamerContextService,
    private readonly audit: AuditService,
  ) {}

  async dashboard() {
    const streamerId = await this.ctx.resolveId();
    const [users, viewers, videos, openGiveaways, points, live, recent] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { role: Role.VIEWER, deletedAt: null } }),
      this.prisma.video.count({ where: { streamerId } }),
      this.prisma.giveaway.count({ where: { streamerId, status: GiveawayStatus.OPEN } }),
      this.prisma.point.aggregate({ where: { streamerId }, _sum: { balance: true } }),
      this.prisma.stream.count({ where: { streamerId, status: StreamStatus.LIVE } }),
      this.prisma.user.findMany({ where: { deletedAt: null }, orderBy: { createdAt: 'desc' }, take: 5 }),
    ]);
    return {
      users,
      viewers,
      videos,
      openGiveaways,
      totalPoints: points._sum.balance ?? 0,
      live: live > 0,
      recentSignups: recent.map(toUser),
    };
  }

  async users(q: AdminUsersQueryDto) {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(q.role ? { role: q.role } : {}),
      ...(q.q
        ? { OR: [{ username: { contains: q.q, mode: 'insensitive' } }, { email: { contains: q.q, mode: 'insensitive' } }] }
        : {}),
    };
    const { skip, take } = pageArgs(q);
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: orderBy(q, ['createdAt', 'username', 'email', 'role'], { field: 'createdAt', order: 'desc' }),
        skip,
        take,
      }),
      this.prisma.user.count({ where }),
    ]);
    return paginate(items.map(toUser), total, q);
  }

  async updateRole(id: string, dto: UpdateRoleDto, actor: AuthUser, ip: string | null) {
    if (id === actor.id) throw new BadRequestException('You cannot change your own role');
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target || target.deletedAt) throw new NotFoundException('User not found');
    const streamerId = await this.ctx.resolveId();

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({ where: { id }, data: { role: dto.role } });
      if (dto.role === Role.STREAMER) {
        // v1: a STREAMER manages the deployment's default streamer.
        await tx.streamerMember.upsert({
          where: { userId_streamerId: { userId: id, streamerId } },
          create: { userId: id, streamerId, role: StreamerMemberRole.EDITOR },
          update: {},
        });
      }
      if (dto.role !== target.role) {
        // Force re-login so the new role is reflected in fresh tokens.
        await tx.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      await this.audit.log(
        {
          actorId: actor.id,
          streamerId,
          action: 'admin.user.role',
          entityType: 'user',
          entityId: id,
          metadata: { from: target.role, to: dto.role },
          ip,
        },
        tx,
      );
      return user;
    });
    return toUser(updated);
  }

  async auditLogs(q: AuditLogQueryDto) {
    const where: Prisma.AuditLogWhereInput = {
      ...(q.action ? { action: { startsWith: q.action } } : {}),
      ...(q.actorId ? { actorId: q.actorId } : {}),
    };
    const { skip, take } = pageArgs(q);
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: q.order ?? 'desc' },
        skip,
        take,
        include: { actor: { select: { id: true, username: true, avatarUrl: true } } },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return paginate(
      items.map((a) => ({
        id: a.id,
        actor: a.actor ? toPublicUser(a.actor) : null,
        action: a.action,
        entityType: a.entityType,
        entityId: a.entityId,
        metadata: a.metadata,
        ip: a.ip,
        createdAt: a.createdAt.toISOString(),
      })),
      total,
      q,
    );
  }

  async analytics(q: AnalyticsQueryDto) {
    const days = q.days ?? 30;
    const streamerId = await this.ctx.resolveId();
    const since = new Date(Date.now() - (days - 1) * 86_400_000);
    since.setUTCHours(0, 0, 0, 0);

    const [signups, points, topVideos] = await Promise.all([
      this.prisma.$queryRaw<{ date: Date; count: bigint }[]>`
        SELECT date_trunc('day', created_at AT TIME ZONE 'UTC') AS date, COUNT(*)::bigint AS count
        FROM users WHERE created_at >= ${since}
        GROUP BY 1 ORDER BY 1`,
      this.prisma.$queryRaw<{ date: Date; amount: bigint }[]>`
        SELECT date_trunc('day', created_at AT TIME ZONE 'UTC') AS date, COALESCE(SUM(amount), 0)::bigint AS amount
        FROM point_transactions WHERE created_at >= ${since} AND streamer_id = ${streamerId}::uuid AND amount > 0
        GROUP BY 1 ORDER BY 1`,
      this.prisma.video.findMany({ where: { streamerId }, orderBy: { viewCount: 'desc' }, take: 5 }),
    ]);

    const key = (d: Date) => d.toISOString().slice(0, 10);
    const signupMap = new Map(signups.map((r) => [key(new Date(r.date)), Number(r.count)]));
    const pointMap = new Map(points.map((r) => [key(new Date(r.date)), Number(r.amount)]));
    const series = Array.from({ length: days }, (_, i) => key(new Date(since.getTime() + i * 86_400_000)));

    return {
      signupsByDay: series.map((date) => ({ date, count: signupMap.get(date) ?? 0 })),
      pointsByDay: series.map((date) => ({ date, amount: pointMap.get(date) ?? 0 })),
      topVideos: topVideos.map(toVideo),
    };
  }
}
