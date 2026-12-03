import { BadRequestException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Prisma, StreamStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { YouTubeClient } from '../integrations/youtube.client';
import { AuditService } from '../common/audit.service';
import { StreamerContextService } from '../common/streamer-context.service';
import { toGameStat, toSocial, toStreamer } from '../common/mappers';
import type { AuthUser } from '../common/types';
import { PutChannelsDto, PutGameStatsDto, PutSocialsDto, UpdateStreamerDto } from './dto/streamer.dto';
import { streamedHours } from './stats.util';

@Injectable()
export class StreamersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ctx: StreamerContextService,
    private readonly audit: AuditService,
    private readonly youtube: YouTubeClient,
  ) {}

  async getBySlug(slug: string) {
    const streamer = await this.prisma.streamer.findUnique({
      where: { slug: slug.toLowerCase() },
      include: { socials: true },
    });
    if (!streamer) throw new NotFoundException('Streamer not found');
    return toStreamer(streamer);
  }

  async update(id: string, dto: UpdateStreamerDto, user: AuthUser, ip: string | null) {
    await this.ensureExists(id);
    await this.ctx.assertCanManage(user, id);
    const updated = await this.prisma.streamer.update({ where: { id }, data: dto, include: { socials: true } });
    this.ctx.invalidate();
    await this.audit.log({
      actorId: user.id,
      streamerId: id,
      action: 'streamer.update',
      entityType: 'streamer',
      entityId: id,
      metadata: { fields: Object.keys(dto) },
      ip,
    });
    return toStreamer(updated);
  }

  async getSocials(id: string) {
    await this.ensureExists(id);
    const socials = await this.prisma.streamerSocial.findMany({ where: { streamerId: id }, orderBy: { sortOrder: 'asc' } });
    return socials.map(toSocial);
  }

  async putSocials(id: string, dto: PutSocialsDto, user: AuthUser, ip: string | null) {
    await this.ensureExists(id);
    await this.ctx.assertCanManage(user, id);
    const platforms = dto.socials.map((s) => s.platform);
    if (new Set(platforms).size !== platforms.length) throw new BadRequestException('Each platform may appear once');

    const socials = await this.prisma.$transaction(async (tx) => {
      await tx.streamerSocial.deleteMany({ where: { streamerId: id } });
      await tx.streamerSocial.createMany({
        data: dto.socials.map((s, i) => ({ streamerId: id, platform: s.platform, url: s.url, handle: s.handle, sortOrder: i })),
      });
      await this.audit.log(
        { actorId: user.id, streamerId: id, action: 'streamer.socials.replace', entityType: 'streamer', entityId: id, metadata: { platforms }, ip },
        tx,
      );
      return tx.streamerSocial.findMany({ where: { streamerId: id }, orderBy: { sortOrder: 'asc' } });
    });
    return socials.map(toSocial);
  }

  async gameStats(slug: string) {
    const streamer = await this.ctx.resolve(slug);
    const stats = await this.prisma.gameStat.findMany({
      where: { streamerId: streamer.id },
      include: { game: true },
      orderBy: { updatedAt: 'desc' },
    });
    return stats.map(toGameStat);
  }

  /** Public numbers for the profile page. External figures come from the 30-min scheduler; null = unknown. */
  async stats(slug: string, now = new Date()) {
    const streamer = await this.ctx.resolve(slug);
    const [row, streams, communityMembers] = await Promise.all([
      this.prisma.streamerStat.findUnique({ where: { streamerId: streamer.id } }),
      this.prisma.stream.findMany({
        where: { streamerId: streamer.id, startedAt: { not: null }, status: { in: [StreamStatus.LIVE, StreamStatus.OFFLINE] } },
        select: { startedAt: true, endedAt: true, status: true },
      }),
      this.prisma.user.count({
        where: { deletedAt: null, isBanned: false, onboarded: true, points: { some: { streamerId: streamer.id } } },
      }),
    ]);
    const intervals = streams
      // An OFFLINE stream without an end time has unknown length: leave it out.
      .filter((st) => st.status === StreamStatus.LIVE || st.endedAt)
      .map((st) => ({ start: st.startedAt!, end: st.status === StreamStatus.LIVE ? null : st.endedAt }));
    return {
      youtubeSubscribers: row?.youtubeSubscribers ?? null,
      youtubeViews: row?.youtubeViews != null ? Number(row.youtubeViews) : null,
      youtubeVideos: row?.youtubeVideos ?? null,
      kickFollowers: row?.kickFollowers ?? null,
      hoursStreamed: streamedHours(intervals, now),
      communityMembers,
      updatedAt: row?.syncedAt ? row.syncedAt.toISOString() : null,
    };
  }

  /** Links the YouTube / Kick channels used by the live-status, stats and video import jobs. */
  async putChannels(id: string, dto: PutChannelsDto, user: AuthUser, ip: string | null) {
    const current = await this.prisma.streamer.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Streamer not found');
    await this.ctx.assertCanManage(user, id);

    const data: Prisma.StreamerUpdateInput = {};
    if (dto.kickSlug !== undefined) data.kickSlug = dto.kickSlug === null ? null : dto.kickSlug.toLowerCase();
    if (dto.youtubeChannelId !== undefined) data.youtubeChannelId = dto.youtubeChannelId;
    if (dto.youtubeHandle !== undefined) {
      const handle = dto.youtubeHandle === null ? null : dto.youtubeHandle.startsWith('@') ? dto.youtubeHandle : `@${dto.youtubeHandle}`;
      data.youtubeHandle = handle;
      if (handle && dto.youtubeChannelId === undefined && handle.toLowerCase() !== (current.youtubeHandle ?? '').toLowerCase()) {
        if (this.youtube.enabled) {
          let resolved: string | null;
          try {
            resolved = await this.youtube.resolveHandle(handle);
          } catch {
            throw new ServiceUnavailableException('Could not reach YouTube to look up the handle, try again later');
          }
          if (!resolved) throw new BadRequestException(`YouTube handle ${handle} was not found`);
          data.youtubeChannelId = resolved;
        } else {
          // No API key: the scheduler resolves the handle once YOUTUBE_API_KEY is configured.
          data.youtubeChannelId = null;
        }
      }
    }

    const updated = await this.prisma.streamer.update({ where: { id }, data, include: { socials: true } });
    this.ctx.invalidate();
    await this.audit.log({
      actorId: user.id,
      streamerId: id,
      action: 'streamer.channels.update',
      entityType: 'streamer',
      entityId: id,
      metadata: { youtubeChannelId: updated.youtubeChannelId, youtubeHandle: updated.youtubeHandle, kickSlug: updated.kickSlug },
      ip,
    });
    return toStreamer(updated);
  }

  /** Upserts the listed games' stats (rank, win rate, role, matches, top heroes). */
  async putGameStats(id: string, dto: PutGameStatsDto, user: AuthUser, ip: string | null) {
    const streamer = await this.prisma.streamer.findUnique({ where: { id } });
    if (!streamer) throw new NotFoundException('Streamer not found');
    await this.ctx.assertCanManage(user, id);
    const slugs = dto.items.map((i) => i.gameSlug.toLowerCase());
    if (new Set(slugs).size !== slugs.length) throw new BadRequestException('Each game may appear once');
    const games = await this.prisma.game.findMany({ where: { slug: { in: slugs } } });
    const bySlug = new Map(games.map((g) => [g.slug, g]));
    const unknown = slugs.filter((sl) => !bySlug.has(sl));
    if (unknown.length) throw new BadRequestException(`Unknown game: ${unknown.join(', ')}`);

    await this.prisma.$transaction(async (tx) => {
      for (const item of dto.items) {
        const gameId = bySlug.get(item.gameSlug.toLowerCase())!.id;
        const fields: Prisma.GameStatUncheckedUpdateInput = {};
        if (item.rank !== undefined) fields.rank = item.rank;
        if (item.winRate !== undefined) fields.winRate = item.winRate;
        if (item.mainRole !== undefined) fields.mainRole = item.mainRole;
        if (item.matches !== undefined) fields.matches = item.matches;
        if (item.topHeroes !== undefined) {
          fields.topHeroes = item.topHeroes.map((h) => ({ name: h.name, matches: h.matches ?? null, winRate: h.winRate ?? null }));
        }
        await tx.gameStat.upsert({
          where: { streamerId_gameId: { streamerId: id, gameId } },
          create: { ...(fields as Prisma.GameStatUncheckedCreateInput), streamerId: id, gameId },
          update: fields,
        });
      }
      await this.audit.log(
        { actorId: user.id, streamerId: id, action: 'streamer.game-stats.update', entityType: 'streamer', entityId: id, metadata: { games: slugs }, ip },
        tx,
      );
    });
    return this.gameStats(streamer.slug);
  }

  private async ensureExists(id: string): Promise<void> {
    const found = await this.prisma.streamer.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new NotFoundException('Streamer not found');
  }
}
