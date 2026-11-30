import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LiveCheck, ScheduledBroadcast } from './live-status.types';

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
