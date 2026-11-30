import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationQueryDto, pageArgs, paginate } from '../common/dto/pagination.dto';
import { toPublicUser } from '../common/mappers';

/** Viewer ranking by point balance, scoped to one streamer. */
@Injectable()
export class LeaderboardService {
  constructor(private readonly prisma: PrismaService) {}

  async leaderboard(streamerId: string, q: PaginationQueryDto) {
    const where = { streamerId, balance: { gt: 0 }, user: { isBanned: false } };
    const { skip, take } = pageArgs(q);
    const [rows, total] = await Promise.all([
      this.prisma.point.findMany({
        where,
        orderBy: [{ balance: 'desc' }, { updatedAt: 'asc' }],
        skip,
        take,
        include: { user: { select: { id: true, username: true, avatarUrl: true } } },
      }),
      this.prisma.point.count({ where }),
    ]);
    return paginate(
      rows.map((r, i) => ({ rank: skip + i + 1, user: toPublicUser(r.user), balance: r.balance })),
      total,
      q,
    );
  }
}
