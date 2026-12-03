import { Injectable } from '@nestjs/common';
import { Prisma, Stream, StreamStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { StreamerContextService } from '../common/streamer-context.service';
import { pageArgs, paginate } from '../common/dto/pagination.dto';
import { StreamDto, toStream } from '../common/mappers';
import type { AuthUser } from '../common/types';
import { CreateScheduledStreamDto, StreamHistoryQueryDto } from './dto/stream.dto';

export const LIVE_PLATFORMS = ['youtube', 'kick', 'twitch'] as const;
export type LivePlatform = (typeof LIVE_PLATFORMS)[number];

export interface CurrentStreamState {
  live: boolean;
  stream: StreamDto | null;
  platforms: Record<LivePlatform, StreamDto | null>;
}

/** Pick the stream to feature: the live one with most viewers; ties prefer YouTube, then Kick, then Twitch. */
export function buildCurrentState(liveStreams: Stream[], latestByPlatform: Partial<Record<LivePlatform, Stream>>): CurrentStreamState {
  const rank = (p: string) => LIVE_PLATFORMS.indexOf(p as LivePlatform);
  const live = [...liveStreams].sort((a, b) => b.viewerCount - a.viewerCount || rank(a.platform) - rank(b.platform));
  const pick = (p: LivePlatform) => {
    const s = live.find((x) => x.platform === p) ?? latestByPlatform[p];
    return s ? toStream(s) : null;
  };
  return {
    live: live.length > 0,
    stream: live[0] ? toStream(live[0]) : null,
    platforms: { youtube: pick('youtube'), kick: pick('kick'), twitch: pick('twitch') },
  };
}

/**
 * Read side of LIVE status. Never calls YouTube/Twitch: it reads what the
 * scheduler (StreamSyncService) stored, through a short in-memory cache.
 */
@Injectable()
export class StreamsService {
  private readonly cache = new Map<string, { state: CurrentStreamState; at: number }>();
  static readonly CACHE_TTL_MS = 30_000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ctx: StreamerContextService,
    private readonly audit: AuditService,
  ) {}

  async current(slug?: string): Promise<CurrentStreamState> {
    const streamer = await this.ctx.resolve(slug);
    const hit = this.cache.get(streamer.id);
    if (hit && Date.now() - hit.at < StreamsService.CACHE_TTL_MS) return hit.state;

    const [live, latestYt, latestKick, latestTw] = await Promise.all([
      this.prisma.stream.findMany({ where: { streamerId: streamer.id, status: StreamStatus.LIVE } }),
      this.latest(streamer.id, 'youtube'),
      this.latest(streamer.id, 'kick'),
      this.latest(streamer.id, 'twitch'),
    ]);
    const state = buildCurrentState(live, {
      youtube: latestYt ?? undefined,
      kick: latestKick ?? undefined,
      twitch: latestTw ?? undefined,
    });
    this.cache.set(streamer.id, { state, at: Date.now() });
    return state;
  }

  invalidate(streamerId?: string): void {
    if (streamerId) this.cache.delete(streamerId);
    else this.cache.clear();
  }

  async history(q: StreamHistoryQueryDto) {
    const streamerId = await this.ctx.resolveId(q.streamer);
    const where: Prisma.StreamWhereInput = {
      streamerId,
      status: StreamStatus.OFFLINE,
      startedAt: { not: null },
      ...(q.platform ? { platform: q.platform } : {}),
    };
    const { skip, take } = pageArgs(q);
    const [items, total] = await Promise.all([
      this.prisma.stream.findMany({ where, orderBy: { startedAt: q.order ?? 'desc' }, skip, take }),
      this.prisma.stream.count({ where }),
    ]);
    return paginate(items.map(toStream), total, q);
  }

  async schedule(slug?: string) {
    const streamerId = await this.ctx.resolveId(slug);
    const items = await this.prisma.stream.findMany({
      where: { streamerId, status: StreamStatus.SCHEDULED, scheduledAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
      orderBy: { scheduledAt: 'asc' },
      take: 50,
    });
    return items.map(toStream);
  }

  async createScheduled(dto: CreateScheduledStreamDto, user: AuthUser, ip: string | null) {
    const streamerId = await this.ctx.resolveId(dto.streamer);
    await this.ctx.assertCanManage(user, streamerId);
    const stream = await this.prisma.stream.create({
      data: {
        streamerId,
        platform: dto.platform,
        title: dto.title,
        status: StreamStatus.SCHEDULED,
        scheduledAt: new Date(dto.scheduledAt),
        gameName: dto.gameName,
        thumbnailUrl: dto.thumbnailUrl,
      },
    });
    await this.audit.log({ actorId: user.id, streamerId, action: 'stream.schedule.create', entityType: 'stream', entityId: stream.id, ip });
    return toStream(stream);
  }

  private latest(streamerId: string, platform: LivePlatform) {
    return this.prisma.stream.findFirst({
      where: { streamerId, platform, status: { not: StreamStatus.SCHEDULED } },
      orderBy: [{ startedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
    });
  }
}
