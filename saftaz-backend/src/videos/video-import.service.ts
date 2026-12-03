import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { Prisma, Streamer, VideoCategory } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FeedVideo } from '../integrations/youtube-feed';
import { YouTubeClient } from '../integrations/youtube.client';

export const VIDEO_IMPORT_INTERVAL_MS = 30 * 60_000;
/** Videos up to this length are treated as Shorts and imported as CLIP. */
export const SHORTS_MAX_SECONDS = 60;

export interface VideoImportResult {
  streamerId: string;
  status: 'ok' | 'not_linked' | 'error';
  fetched: number;
  created: number;
  updated: number;
  error?: string;
}

export interface ImportPlanInput {
  feed: FeedVideo;
  details?: { durationSec: number | null; viewCount: number | null };
}

/** Category for a newly imported video: Shorts become CLIP, everything else VOD. */
export function importCategory({ feed, details }: ImportPlanInput): VideoCategory {
  const duration = details?.durationSec ?? null;
  return feed.isShort || (duration !== null && duration > 0 && duration <= SHORTS_MAX_SECONDS) ? 'CLIP' : 'VOD';
}

/**
 * Imports the latest uploads from the channel's public YouTube RSS feed (no API key, no quota)
 * every 30 minutes and on boot. With YOUTUBE_API_KEY set, duration and view count are filled
 * from videos.list (1 quota unit per 50 videos). Rows an admin edited are never overwritten.
 */
@Injectable()
export class VideoImportService implements OnApplicationBootstrap {
  private readonly logger = new Logger(VideoImportService.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly youtube: YouTubeClient,
    private readonly config: ConfigService,
  ) {}

  private get enabled(): boolean {
    return this.config.get('VIDEO_IMPORT_ENABLED') !== 'false' && this.config.get('NODE_ENV') !== 'test';
  }

  onApplicationBootstrap(): void {
    if (!this.enabled) return;
    setTimeout(() => void this.tick(), 15_000).unref();
  }

  @Interval('video-import', VIDEO_IMPORT_INTERVAL_MS)
  async tick(): Promise<void> {
    if (!this.enabled || this.running) return;
    this.running = true;
    try {
      const streamers = await this.prisma.streamer.findMany({ where: { youtubeChannelId: { not: null } } });
      for (const s of streamers) await this.importStreamer(s);
    } finally {
      this.running = false;
    }
  }

  async importStreamer(streamer: Streamer, fetchFeed = (id: string) => this.youtube.fetchFeed(id)): Promise<VideoImportResult> {
    const result: VideoImportResult = { streamerId: streamer.id, status: 'ok', fetched: 0, created: 0, updated: 0 };
    if (!streamer.youtubeChannelId) return { ...result, status: 'not_linked' };
    try {
      const feed = await fetchFeed(streamer.youtubeChannelId);
      result.fetched = feed.length;
      if (!feed.length) return result;

      const ids = feed.map((v) => v.videoId);
      let details = new Map<string, { durationSec: number | null; viewCount: number | null }>();
      if (this.youtube.enabled) {
        details = await this.youtube.videoDetails(ids).catch((err: Error) => {
          this.logger.warn(`YouTube videos.list failed, importing without durations: ${err.message}`);
          return details;
        });
      }

      const existing = await this.prisma.video.findMany({
        where: { streamerId: streamer.id, platform: 'youtube', externalId: { in: ids } },
      });
      const byId = new Map(existing.map((v) => [v.externalId!, v]));

      for (const fv of feed) {
        const d = details.get(fv.videoId);
        const viewCount = d?.viewCount ?? fv.viewCount;
        const row = byId.get(fv.videoId);
        if (!row) {
          try {
            await this.prisma.video.create({
              data: {
                streamerId: streamer.id,
                platform: 'youtube',
                externalId: fv.videoId,
                title: fv.title,
                description: fv.description,
                videoUrl: `https://www.youtube.com/watch?v=${fv.videoId}`,
                thumbnailUrl: fv.thumbnailUrl,
                category: importCategory({ feed: fv, details: d }),
                durationSec: d?.durationSec ?? null,
                viewCount: viewCount ?? 0,
                publishedAt: fv.publishedAt,
              },
            });
            result.created += 1;
          } catch (err) {
            // Same URL already added by hand without an external id: leave it alone.
            if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
          }
          continue;
        }

        const data: Prisma.VideoUpdateInput = {};
        if (viewCount !== null && viewCount !== row.viewCount) data.viewCount = viewCount;
        if (d?.durationSec != null && row.durationSec !== d.durationSec) data.durationSec = d.durationSec;
        if (!row.editedByAdmin) {
          if (row.title !== fv.title) data.title = fv.title;
          if ((row.description ?? null) !== fv.description) data.description = fv.description;
          if (row.thumbnailUrl !== fv.thumbnailUrl) data.thumbnailUrl = fv.thumbnailUrl;
          const category = importCategory({ feed: fv, details: d });
          if (category === 'CLIP' && row.category === 'VOD') data.category = 'CLIP';
        }
        if (Object.keys(data).length) {
          await this.prisma.video.update({ where: { id: row.id }, data });
          result.updated += 1;
        }
      }
      return result;
    } catch (err) {
      this.logger.warn(`Video import failed for ${streamer.slug}: ${(err as Error).message}`);
      return { ...result, status: 'error', error: (err as Error).message };
    }
  }
}
