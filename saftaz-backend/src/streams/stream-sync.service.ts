import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { StreamPlatform, StreamStatus, Streamer } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LiveCheck, ScheduledBroadcast } from '../integrations/live-status.types';
import { TwitchClient } from '../integrations/twitch.client';
import { YouTubeClient } from '../integrations/youtube.client';
import { RealtimeGateway } from '../notifications/realtime.gateway';
import { StreamsService } from './streams.service';

export const STREAM_SYNC_INTERVAL_MS = 60_000;

export interface SyncResult {
  streamerId: string;
  youtube: LiveCheck['status'] | 'error' | 'not_linked';
  twitch: LiveCheck['status'] | 'error' | 'not_linked';
}

/**
 * Scheduler (spec §4.8): every 60 seconds ask YouTube / Twitch whether each streamer
 * is live and store the result in `streams`. Visitors only ever read the stored state.
 * If credentials are missing for a platform it is skipped and stored data is left as is.
 */
@Injectable()
export class StreamSyncService implements OnApplicationBootstrap {
  private readonly logger = new Logger(StreamSyncService.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly youtube: YouTubeClient,
    private readonly twitch: TwitchClient,
    private readonly streams: StreamsService,
    private readonly realtime: RealtimeGateway,
    private readonly config: ConfigService,
  ) {}

  private get enabled(): boolean {
    return this.config.get('STREAM_SYNC_ENABLED') !== 'false' && this.config.get('NODE_ENV') !== 'test';
  }

  onApplicationBootstrap(): void {
    if (!this.enabled) return;
    if (!this.youtube.enabled && !this.twitch.enabled) {
      this.logger.warn('No YouTube/Twitch credentials configured — live-status sync will skip all platforms');
    }
    setTimeout(() => void this.tick(), 5_000).unref();
  }

  @Interval('stream-sync', STREAM_SYNC_INTERVAL_MS)
  async tick(): Promise<void> {
    if (!this.enabled) return;
    await this.syncAll();
  }

  /** Runs one sync pass. Overlapping runs are skipped. */
  async syncAll(): Promise<SyncResult[]> {
    if (this.running) return [];
    this.running = true;
    try {
      const streamers = await this.prisma.streamer.findMany({
        where: { OR: [{ youtubeChannelId: { not: null } }, { twitchLogin: { not: null } }] },
      });
      const results: SyncResult[] = [];
      for (const s of streamers) results.push(await this.syncStreamer(s));
      return results;
    } finally {
      this.running = false;
    }
  }

  async syncStreamer(streamer: Streamer): Promise<SyncResult> {
    const wasLive = await this.prisma.stream.count({ where: { streamerId: streamer.id, status: StreamStatus.LIVE } });
    const result: SyncResult = { streamerId: streamer.id, youtube: 'not_linked', twitch: 'not_linked' };

    if (streamer.youtubeChannelId) {
      try {
        const { live, scheduled } = await this.youtube.checkChannel(streamer.youtubeChannelId);
        await this.apply(streamer.id, 'youtube', live);
        await this.applyScheduled(streamer.id, scheduled);
        result.youtube = live.status;
      } catch (err) {
        result.youtube = 'error';
        this.logger.warn(`YouTube sync failed for ${streamer.slug}: ${(err as Error).message}`);
      }
    }
    if (streamer.twitchLogin) {
      try {
        const live = await this.twitch.checkUser(streamer.twitchLogin);
        await this.apply(streamer.id, 'twitch', live);
        result.twitch = live.status;
      } catch (err) {
        result.twitch = 'error';
        this.logger.warn(`Twitch sync failed for ${streamer.slug}: ${(err as Error).message}`);
      }
    }

    this.streams.invalidate(streamer.id);
    const state = await this.streams.current(streamer.slug);
    if (state.live !== wasLive > 0) {
      this.realtime.emitStreamStatus({
        streamerId: streamer.id,
        live: state.live,
        platform: state.stream?.platform ?? null,
        title: state.stream?.title ?? null,
      });
    }
    return result;
  }

  private async apply(streamerId: string, platform: StreamPlatform, check: LiveCheck): Promise<void> {
    if (check.status === 'skipped') return;
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      if (check.status === 'live') {
        await tx.stream.upsert({
          where: { platform_externalId: { platform, externalId: check.externalId } },
          create: {
            streamerId,
            platform,
            externalId: check.externalId,
            title: check.title,
            status: StreamStatus.LIVE,
            viewerCount: check.viewerCount,
            thumbnailUrl: check.thumbnailUrl,
            gameName: check.gameName,
            startedAt: check.startedAt ?? now,
            lastCheckedAt: now,
          },
          update: {
            title: check.title,
            status: StreamStatus.LIVE,
            viewerCount: check.viewerCount,
            thumbnailUrl: check.thumbnailUrl,
            gameName: check.gameName,
            startedAt: check.startedAt ?? undefined,
            endedAt: null,
            lastCheckedAt: now,
          },
        });
      }
      // Anything else still marked LIVE on this platform has ended.
      await tx.stream.updateMany({
        where: {
          streamerId,
          platform,
          status: StreamStatus.LIVE,
          ...(check.status === 'live' ? { NOT: { externalId: check.externalId } } : {}),
        },
        data: { status: StreamStatus.OFFLINE, endedAt: now, viewerCount: 0, lastCheckedAt: now },
      });
    });
  }

  private async applyScheduled(streamerId: string, scheduled: ScheduledBroadcast[]): Promise<void> {
    for (const s of scheduled) {
      await this.prisma.stream.upsert({
        where: { platform_externalId: { platform: 'youtube', externalId: s.externalId } },
        create: {
          streamerId,
          platform: 'youtube',
          externalId: s.externalId,
          title: s.title,
          status: StreamStatus.SCHEDULED,
          scheduledAt: s.scheduledAt,
          thumbnailUrl: s.thumbnailUrl,
        },
        update: { title: s.title, scheduledAt: s.scheduledAt, thumbnailUrl: s.thumbnailUrl },
      });
    }
  }
}
