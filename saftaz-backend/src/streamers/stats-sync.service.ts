import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { Streamer } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { YouTubeClient } from '../integrations/youtube.client';

export const STATS_SYNC_INTERVAL_MS = 30 * 60_000;

/**
 * Every 30 minutes (and shortly after boot) stores external channel statistics in
 * `streamer_stats`. YouTube: channels.list part=statistics (1 quota unit per streamer).
 * Kick: the official public API exposes no follower count, so kickFollowers stays null.
 */
@Injectable()
export class StatsSyncService implements OnApplicationBootstrap {
  private readonly logger = new Logger(StatsSyncService.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly youtube: YouTubeClient,
    private readonly config: ConfigService,
  ) {}

  private get enabled(): boolean {
    return this.config.get('STREAM_SYNC_ENABLED') !== 'false' && this.config.get('NODE_ENV') !== 'test';
  }

  onApplicationBootstrap(): void {
    if (!this.enabled) return;
    setTimeout(() => void this.tick(), 20_000).unref();
  }

  @Interval('stats-sync', STATS_SYNC_INTERVAL_MS)
  async tick(): Promise<void> {
    if (!this.enabled || this.running || !this.youtube.enabled) return;
    this.running = true;
    try {
      const streamers = await this.prisma.streamer.findMany({ where: { youtubeChannelId: { not: null } } });
      for (const s of streamers) await this.syncStreamer(s);
    } finally {
      this.running = false;
    }
  }

  async syncStreamer(streamer: Streamer): Promise<boolean> {
    if (!streamer.youtubeChannelId) return false;
    try {
      const yt = await this.youtube.channelStatistics(streamer.youtubeChannelId);
      if (!yt) return false;
      const data = { youtubeSubscribers: yt.subscribers, youtubeViews: yt.views, youtubeVideos: yt.videos, syncedAt: new Date() };
      await this.prisma.streamerStat.upsert({
        where: { streamerId: streamer.id },
        create: { streamerId: streamer.id, ...data },
        update: data,
      });
      return true;
    } catch (err) {
      this.logger.warn(`Stats sync failed for ${streamer.slug}: ${(err as Error).message}`);
      return false;
    }
  }
}
