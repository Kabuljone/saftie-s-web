import { cacheLife } from "next/cache";
import { siteConfig } from "@/lib/config";
import * as mock from "@/lib/mock-data";
import { mlbbHeroes } from "@/lib/mlbb-heroes";
import type {
  CurrentStream,
  GameStat,
  Giveaway,
  Hero,
  LeaderboardEntry,
  Paginated,
  SaftazEvent,
  Stream,
  Streamer,
  Video,
} from "@/types";
import { apiGet, apiGetPage } from "./api";

/*
 * Server-side, cached reads for public pages. Each getter tries the API and
 * falls back to demo data so pages always render. The backend scheduler
 * refreshes LIVE status every 60s, so the frontend caches for ~1 minute too.
 */

async function withFallback<T>(load: () => Promise<T>, fallback: () => T): Promise<T> {
  try {
    return await load();
  } catch {
    return fallback();
  }
}

export async function getStreamer(): Promise<Streamer> {
  "use cache";
  try {
    const streamer = await apiGet<Streamer>(`/streamers/${siteConfig.streamerSlug}`);
    cacheLife("hours");
    return streamer;
  } catch {
    // Demo fallback (API down, e.g. during `next build`): keep it only briefly.
    cacheLife("minutes");
    return mock.mockStreamer;
  }
}

export async function getCurrentStream(): Promise<CurrentStream> {
  "use cache";
  cacheLife("minutes");
  const now = Date.now();
  return withFallback(
    () => apiGet<CurrentStream>("/streams/current", { streamer: siteConfig.streamerSlug }),
    () => mock.mockCurrentStream(now),
  );
}

export async function getSchedule(): Promise<Stream[]> {
  "use cache";
  cacheLife("minutes");
  const now = Date.now();
  return withFallback(() => apiGet<Stream[]>("/streams/schedule"), () => mock.mockSchedule(now));
}

export async function getStreamHistory(): Promise<Stream[]> {
  "use cache";
  cacheLife("minutes");
  const now = Date.now();
  return withFallback(
    async () => (await apiGetPage<Stream>("/streams/history", { limit: 12 })).items,
    () => mock.mockHistory(now),
  );
}

export async function getLatestVideos(limit = 8, category?: Video["category"]): Promise<Video[]> {
  "use cache";
  cacheLife("minutes");
  const now = Date.now();
  return withFallback(
    async () => (await apiGetPage<Video>("/videos", { limit, category, sort: "publishedAt", order: "desc" })).items,
    () => mock.mockVideos(now).filter((v) => !category || v.category === category).slice(0, limit),
  );
}

export async function getVideo(id: string): Promise<Video | null> {
  "use cache";
  cacheLife("minutes");
  const now = Date.now();
  return withFallback(
    () => apiGet<Video>(`/videos/${id}`),
    () => mock.mockVideos(now).find((v) => v.id === id) ?? null,
  );
}

export async function getGameStats(): Promise<GameStat[]> {
  "use cache";
  try {
    const stats = await apiGet<GameStat[]>(`/streamers/${siteConfig.streamerSlug}/game-stats`);
    cacheLife("hours");
    return stats;
  } catch {
    cacheLife("minutes");
    return mock.mockGameStats;
  }
}

export async function getHeroes(): Promise<Hero[]> {
  "use cache";
  cacheLife("days");
  return withFallback(
    async () => {
      const heroes = await apiGet<Hero[]>("/games/mlbb/heroes");
      return heroes.length > 0 ? heroes : mlbbHeroes;
    },
    () => mlbbHeroes,
  );
}

export async function getLeaderboard(page = 1, limit = 10): Promise<Paginated<LeaderboardEntry>> {
  "use cache";
  cacheLife("minutes");
  return withFallback(
    () => apiGetPage<LeaderboardEntry>("/community/leaderboard", { page, limit }),
    () => {
      const all = mock.mockLeaderboard;
      const totalPages = Math.max(1, Math.ceil(all.length / limit));
      return { items: all.slice((page - 1) * limit, page * limit), meta: { page, limit, total: all.length, totalPages } };
    },
  );
}

export async function getGiveaways(): Promise<Giveaway[]> {
  "use cache";
  cacheLife("minutes");
  const now = Date.now();
  return withFallback(
    async () => (await apiGetPage<Giveaway>("/giveaways", { limit: 50 })).items,
    () => mock.mockGiveaways(now),
  );
}

export async function getEvents(): Promise<SaftazEvent[]> {
  "use cache";
  cacheLife("minutes");
  const now = Date.now();
  return withFallback(
    async () => (await apiGetPage<SaftazEvent>("/events", { upcoming: true, limit: 20 })).items,
    () => mock.mockEvents(now),
  );
}
