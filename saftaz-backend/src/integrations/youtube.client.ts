import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LiveCheck, ScheduledBroadcast } from './live-status.types';
import { FeedVideo, parseIsoDuration, parseYouTubeFeed } from './youtube-feed';

const API = 'https://www.googleapis.com/youtube/v3';

interface VideoItem {
  id: string;
  snippet?: { title: string; thumbnails?: Record<string, { url: string }> };
  liveStreamingDetails?: {
    actualStartTime?: string;
    actualEndTime?: string;
    scheduledStartTime?: string;
    concurrentViewers?: string;
  };
}

/**
 * YouTube Data API v3 client.
 *
 * Quota-friendly live detection: instead of `search.list` (100 units per call),
 * we read the channel's uploads playlist (1 unit) and check the latest items with
 * `videos.list` (1 unit). At one check per minute this is ~2.9k units/day,
 * well below the default 10k/day quota.
 */
@Injectable()
export class YouTubeClient {
  private readonly logger = new Logger(YouTubeClient.name);
  private readonly uploadsPlaylist = new Map<string, string>();

  constructor(private readonly config: ConfigService) {}

  get enabled(): boolean {
    return !!this.config.get<string>('YOUTUBE_API_KEY');
  }

  async checkChannel(channelId: string): Promise<{ live: LiveCheck; scheduled: ScheduledBroadcast[] }> {
    if (!this.enabled) return { live: { status: 'skipped', reason: 'YOUTUBE_API_KEY not set' }, scheduled: [] };

    const playlistId = await this.getUploadsPlaylist(channelId);
    const items = await this.get<{ items: { contentDetails: { videoId: string } }[] }>('playlistItems', {
      part: 'contentDetails',
      playlistId,
      maxResults: '8',
    });
    const ids = items.items.map((i) => i.contentDetails.videoId);
    if (!ids.length) return { live: { status: 'offline' }, scheduled: [] };

    const videos = await this.get<{ items: VideoItem[] }>('videos', {
      part: 'snippet,liveStreamingDetails',
      id: ids.join(','),
    });

    const thumb = (v: VideoItem) =>
      v.snippet?.thumbnails?.maxres?.url ?? v.snippet?.thumbnails?.high?.url ?? v.snippet?.thumbnails?.default?.url ?? null;

    const liveVideo = videos.items.find(
      (v) => v.liveStreamingDetails?.actualStartTime && !v.liveStreamingDetails.actualEndTime,
    );
    const scheduled: ScheduledBroadcast[] = videos.items
      .filter((v) => v.liveStreamingDetails?.scheduledStartTime && !v.liveStreamingDetails.actualStartTime)
      .map((v) => ({
        externalId: v.id,
        title: v.snippet?.title ?? 'Upcoming stream',
        thumbnailUrl: thumb(v),
        scheduledAt: new Date(v.liveStreamingDetails!.scheduledStartTime!),
      }));

    if (!liveVideo) return { live: { status: 'offline' }, scheduled };
    return {
      live: {
        status: 'live',
        externalId: liveVideo.id,
        title: liveVideo.snippet?.title ?? 'LIVE',
        viewerCount: Number(liveVideo.liveStreamingDetails?.concurrentViewers ?? 0),
        thumbnailUrl: thumb(liveVideo),
        gameName: null,
        startedAt: new Date(liveVideo.liveStreamingDetails!.actualStartTime!),
      },
      scheduled,
    };
  }

  /** Resolves a handle (`@name`) to a channel id (1 quota unit). Null if no such channel. */
  async resolveHandle(handle: string): Promise<string | null> {
    if (!this.enabled) throw new Error('YOUTUBE_API_KEY not set');
    const h = handle.startsWith('@') ? handle : `@${handle}`;
    const res = await this.get<{ items?: { id: string }[] }>('channels', { part: 'id', forHandle: h });
    return res.items?.[0]?.id ?? null;
  }

  /** Channel statistics (1 quota unit). Subscriber count is null when the channel hides it. */
  async channelStatistics(
    channelId: string,
  ): Promise<{ subscribers: number | null; views: bigint | null; videos: number | null } | null> {
    if (!this.enabled) return null;
    const res = await this.get<{
      items?: { statistics?: { subscriberCount?: string; viewCount?: string; videoCount?: string; hiddenSubscriberCount?: boolean } }[];
    }>('channels', { part: 'statistics', id: channelId });
    const st = res.items?.[0]?.statistics;
    if (!st) return null;
    const int = (v?: string) => (v !== undefined && /^\d+$/.test(v) ? Number(v) : null);
    return {
      subscribers: st.hiddenSubscriberCount ? null : int(st.subscriberCount),
      views: st.viewCount !== undefined && /^\d+$/.test(st.viewCount) ? BigInt(st.viewCount) : null,
      videos: int(st.videoCount),
    };
  }

  /** Duration and view count for up to 50 videos per call (1 quota unit per call). */
  async videoDetails(ids: string[]): Promise<Map<string, { durationSec: number | null; viewCount: number | null }>> {
    const out = new Map<string, { durationSec: number | null; viewCount: number | null }>();
    if (!this.enabled) return out;
    for (let i = 0; i < ids.length; i += 50) {
      const batch = ids.slice(i, i + 50);
      const res = await this.get<{ items?: { id: string; contentDetails?: { duration?: string }; statistics?: { viewCount?: string } }[] }>(
        'videos',
        { part: 'contentDetails,statistics', id: batch.join(','), maxResults: '50' },
      );
      for (const v of res.items ?? []) {
        const views = v.statistics?.viewCount;
        out.set(v.id, {
          durationSec: parseIsoDuration(v.contentDetails?.duration),
          viewCount: views !== undefined && /^\d+$/.test(views) ? Number(views) : null,
        });
      }
    }
    return out;
  }

  /** Latest ~15 uploads from the public RSS feed. Needs no API key and costs no quota. */
  async fetchFeed(channelId: string): Promise<FeedVideo[]> {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, {
      signal: AbortSignal.timeout(10_000),
      headers: { Accept: 'application/atom+xml, application/xml;q=0.9' },
    });
    if (!res.ok) throw new Error(`YouTube feed HTTP ${res.status}`);
    return parseYouTubeFeed(await res.text());
  }

  private async getUploadsPlaylist(channelId: string): Promise<string> {
    const cached = this.uploadsPlaylist.get(channelId);
    if (cached) return cached;
    const res = await this.get<{ items: { contentDetails: { relatedPlaylists: { uploads: string } } }[] }>('channels', {
      part: 'contentDetails',
      id: channelId,
    });
    const uploads = res.items[0]?.contentDetails.relatedPlaylists.uploads;
    if (!uploads) throw new Error(`YouTube channel ${channelId} not found`);
    this.uploadsPlaylist.set(channelId, uploads);
    return uploads;
  }

  private async get<T>(resource: string, params: Record<string, string>): Promise<T> {
    const qs = new URLSearchParams({ ...params, key: this.config.get<string>('YOUTUBE_API_KEY')! });
    const res = await fetch(`${API}/${resource}?${qs.toString()}`, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) {
      this.logger.warn(`YouTube ${resource} failed: HTTP ${res.status}`);
      throw new Error(`YouTube API ${resource} HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  }
}
