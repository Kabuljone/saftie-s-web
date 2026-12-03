import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { StreamPlatform, StreamStatus, Streamer } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LiveCheck, ScheduledBroadcast } from '../integrations/live-status.types';
import { KickClient } from '../integrations/kick.client';
import { TwitchClient } from '../integrations/twitch.client';
import { YouTubeClient } from '../integrations/youtube.client';
import { RealtimeGateway } from '../notifications/realtime.gateway';
import { StreamsService } from './streams.service';

export const STREAM_SYNC_INTERVAL_MS = 60_000;

type PlatformResult = LiveCheck['status'] | 'error' | 'not_linked';

export interface SyncResult {
  streamerId: string;
  youtube: PlatformResult;
  kick: PlatformResult;
  twitch: PlatformResult;
}

/** Channel ids from the environment, used once on first boot when the DB has none. */
export function channelsFromEnv(env: { get(key: string): string | undefined }) {
  const clean = (v?: string) => (v && v.trim() ? v.trim() : null);
  const handle = clean(env.get('YOUTUBE_HANDLE'));
  return {
    youtubeChannelId: clean(env.get('YOUTUBE_CHANNEL_ID')),
    youtubeHandle: handle ? (handle.startsWith('@') ? handle : `@${handle}`) : null,
    kickSlug: clean(env.get('KICK_CHANNEL_SLUG'))?.toLowerCase() ?? null,
  };
}

/**
 * Scheduler (spec §4.8): every 60 seconds ask YouTube / Kick (and Twitch, optional) whether
 * each streamer is live and store the result in `streams`. Visitors only ever read the stored
 * state. If credentials are missing for a platform it is skipped and stored data is left as is.
 */
@Injectable()
export class StreamSyncService implements OnApplicationBootstrap {
  private readonly logger = new Logger(StreamSyncService.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly youtube: YouTubeClient,
    private readonly kick: KickClient,
    private readonly twitch: TwitchClient,
    private readonly streams: StreamsService,
    private readonly realtime: RealtimeGateway,
    private readonly config: ConfigService,
  ) {}

  private get enabled(): boolean {
    return this.config.get('STREAM_SYNC_ENABLED') !== 'false' && this.config.get('NODE_ENV') !== 'test';
  }

  async onApplicationBootstrap(): Promise<void> {
    if (this.config.get('NODE_ENV') !== 'test') {
      await this.applyEnvChannels().catch((err: Error) => this.logger.warn(`Could not apply channel env defaults: ${err.message}`));
    }
    if (!this.enabled) return;
    if (!this.youtube.enabled && !this.kick.enabled && !this.twitch.enabled) {
      this.logger.warn('No YouTube/Kick/Twitch credentials configured — live-status sync will skip all platforms');
    }
    setTimeout(() => void this.tick(), 5_000).unref();
  }

  /**
   * First boot: copy YOUTUBE_CHANNEL_ID / YOUTUBE_HANDLE / KICK_CHANNEL_SLUG into the default
   * streamer, only for fields that are still empty. After that the admin panel is the source of truth.
   */
  async applyEnvChannels(): Promise<void> {
    const env = channelsFromEnv(this.config);
    const slug = this.config.get<string>('DEFAULT_STREAMER_SLUG') || 'saftaz';
    const streamer = await this.prisma.streamer.findUnique({ where: { slug } });
    if (!streamer) return;
    const data: { youtubeChannelId?: string; youtubeHandle?: string; kickSlug?: string } = {};
    if (!streamer.youtubeChannelId && env.youtubeChannelId) data.youtubeChannelId = env.youtubeChannelId;
    if (!streamer.youtubeHandle && env.youtubeHandle) data.youtubeHandle = env.youtubeHandle;
    if (!streamer.kickSlug && env.kickSlug) data.kickSlug = env.kickSlug;
    if (Object.keys(data).length) {
      await this.prisma.streamer.update({ where: { id: streamer.id }, data });
      this.logger.log(`Applied channel defaults from env to "${slug}": ${Object.keys(data).join(', ')}`);
    }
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
        where: {
          OR: [
            { youtubeChannelId: { not: null } },
            { youtubeHandle: { not: null } },
            { kickSlug: { not: null } },
            { twitchLogin: { not: null } },
          ],
        },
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
    const result: SyncResult = { streamerId: streamer.id, youtube: 'not_linked', kick: 'not_linked', twitch: 'not_linked' };

    const youtubeChannelId = await this.ensureYouTubeChannelId(streamer);
    if (youtubeChannelId) {
      try {
        const { live, scheduled } = await this.youtube.checkChannel(youtubeChannelId);
        await this.apply(streamer.id, 'youtube', live);
        await this.applyScheduled(streamer.id, scheduled);
        result.youtube = live.status;
      } catch (err) {
        result.youtube = 'error';
        this.logger.warn(`YouTube sync failed for ${streamer.slug}: ${(err as Error).message}`);
      }
    }
    if (streamer.kickSlug) {
      try {
        const live = await this.kick.checkChannel(streamer.kickSlug);
        await this.apply(streamer.id, 'kick', live);
        result.kick = live.status;
      } catch (err) {
        result.kick = 'error';
        this.logger.warn(`Kick sync failed for ${streamer.slug}: ${(err as Error).message}`);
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
      this.realtime.emitStreamStatus(state);
    }
    return result;
  }

  /** Resolves a stored handle to a channel id once (when an API key is available) and saves it. */
  private async ensureYouTubeChannelId(streamer: Streamer): Promise<string | null> {
    if (streamer.youtubeChannelId) return streamer.youtubeChannelId;
    if (!streamer.youtubeHandle || !this.youtube.enabled) return null;
    try {
      const id = await this.youtube.resolveHandle(streamer.youtubeHandle);
      if (!id) {
        this.logger.warn(`YouTube handle ${streamer.youtubeHandle} not found`);
        return null;
      }
      await this.prisma.streamer.update({ where: { id: streamer.id }, data: { youtubeChannelId: id } });
      return id;
    } catch (err) {
      this.logger.warn(`Could not resolve YouTube handle ${streamer.youtubeHandle}: ${(err as Error).message}`);
      return null;
    }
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
