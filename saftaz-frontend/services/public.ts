import { cacheLife } from "next/cache";
import { siteConfig } from "@/lib/config";
import * as mock from "@/lib/mock-data";
import { snapshotRoster } from "@/lib/mlbb-heroes";
import type {
  CurrentStream,
  GameStat,
  Giveaway,
  Hero,
  HeroRoster,
  LeaderboardEntry,
  Paginated,
  SaftazEvent,
  Stream,
  Streamer,
  StreamerStats,
  Video,
} from "@/types";
import { apiGet, apiGetPage, apiRequest } from "./api";

/*
 * Server-side, cached reads for public pages.
 *
 * When the API answers, results are cached for their normal lifetime. When it fails:
 * - demo mode (NEXT_PUBLIC_ENABLE_DEMO != "false", the dev default) returns mock data;
 * - production (flag "false") returns empty/neutral values so pages show empty states —
 *   never invented content.
 * Either way a fallback is cached only briefly (cacheLife "minutes") so real data
 * replaces it quickly, e.g. after `next build` ran without an API.
 */

const demo = siteConfig.enableDemo;

/** Neutral streamer shown in production when the API is unreachable (no invented bio/stats). */
const neutralStreamer: Streamer = {
  id: "",
  slug: siteConfig.streamerSlug,
  displayName: "Saftaz",
  bio: "",
  avatarUrl: null,
  bannerUrl: null,
  socials: [],
  channels: { youtubeChannelId: siteConfig.youtubeChannelId, youtubeHandle: null, kickSlug: siteConfig.kickChannel },
};

const offline: CurrentStream = { live: false, stream: null, platforms: { youtube: null, kick: null, twitch: null } };

function emptyPage<T>(page: number, limit: number): Paginated<T> {
  return { items: [], meta: { page, limit, total: 0, totalPages: 1 } };
}

/** Older API builds may not send the phase 3 fields yet. */
function normalizeStreamer(s: Streamer): Streamer {
  return {
    ...s,
    socials: s.socials ?? [],
    channels: s.channels ?? { youtubeChannelId: siteConfig.youtubeChannelId, youtubeHandle: null, kickSlug: siteConfig.kickChannel },
  };
}

function normalizeCurrent(c: CurrentStream): CurrentStream {
  return { ...c, platforms: { youtube: c.platforms?.youtube ?? null, kick: c.platforms?.kick ?? null, twitch: c.platforms?.twitch ?? null } };
}

/** Is the API reachable? Used for a site-wide notice in production. */
export async function getApiStatus(): Promise<boolean> {
  "use cache";
  cacheLife("minutes");
  // `next build` (e.g. inside Docker) never has the API; don't bake a "down" banner into the prerender.
  if (process.env.NEXT_PHASE === "phase-production-build") return true;
  try {
    await apiGet<unknown>("/health");
    return true;
  } catch {
    return false;
  }
}

export async function getStreamer(): Promise<Streamer> {
  "use cache";
  try {
    const streamer = await apiGet<Streamer>(`/streamers/${siteConfig.streamerSlug}`);
    cacheLife("hours");
    return normalizeStreamer(streamer);
  } catch {
    cacheLife("minutes");
    return demo ? mock.mockStreamer : neutralStreamer;
  }
}

/** Channel statistics; null = unknown (the UI hides the figures). */
export async function getStreamerStats(): Promise<StreamerStats | null> {
  "use cache";
  try {
    const stats = await apiGet<StreamerStats>(`/streamers/${siteConfig.streamerSlug}/stats`);
    cacheLife("hours");
    return stats;
  } catch {
    cacheLife("minutes");
    return demo ? mock.mockStreamerStats : null;
  }
}

export async function getCurrentStream(): Promise<CurrentStream> {
  "use cache";
  cacheLife("minutes");
  try {
    return normalizeCurrent(await apiGet<CurrentStream>("/streams/current", { streamer: siteConfig.streamerSlug }));
  } catch {
    return demo ? mock.mockCurrentStream(Date.now()) : offline;
  }
}

export async function getSchedule(): Promise<Stream[]> {
  "use cache";
  cacheLife("minutes");
  try {
    return await apiGet<Stream[]>("/streams/schedule");
  } catch {
    return demo ? mock.mockSchedule(Date.now()) : [];
  }
}

export async function getStreamHistory(): Promise<Stream[]> {
  "use cache";
  cacheLife("minutes");
  try {
    return (await apiGetPage<Stream>("/streams/history", { limit: 12 })).items;
  } catch {
    return demo ? mock.mockHistory(Date.now()) : [];
  }
}

export async function getLatestVideos(limit = 8, category?: Video["category"]): Promise<Video[]> {
  "use cache";
  cacheLife("minutes");
  try {
    return (await apiGetPage<Video>("/videos", { limit, category, sort: "publishedAt", order: "desc" })).items;
  } catch {
    if (!demo) return [];
    return mock
      .mockVideos(Date.now())
      .filter((v) => !category || v.category === category)
      .slice(0, limit);
  }
}

export async function getVideo(id: string): Promise<Video | null> {
  "use cache";
  cacheLife("minutes");
  try {
    return await apiGet<Video>(`/videos/${id}`);
  } catch {
    return demo ? (mock.mockVideos(Date.now()).find((v) => v.id === id) ?? null) : null;
  }
}

export async function getGameStats(): Promise<GameStat[]> {
  "use cache";
  try {
    const stats = await apiGet<GameStat[]>(`/streamers/${siteConfig.streamerSlug}/game-stats`);
    cacheLife("hours");
    return stats.map((s) => ({ ...s, topHeroes: s.topHeroes ?? [] }));
  } catch {
    cacheLife("minutes");
    return demo ? mock.mockGameStats : [];
  }
}

/** MLBB hero dataset (the built-in list is real game data, so it is a valid fallback in production too). */
/**
 * Full MLBB roster with Moonton's relations. Falls back to the bundled snapshot (real game data,
 * so it is shown in production too) when the API is unreachable or returns an older shape.
 */
export async function getHeroes(): Promise<HeroRoster> {
  "use cache";
  try {
    const env = await apiRequest<Hero[]>("/games/mlbb/heroes");
    const heroes = env.data ?? [];
    const meta = (env.meta ?? {}) as { source?: string; updatedAt?: string };
    if (heroes.length >= 100 && heroes.every((h) => Array.isArray(h.roles) && Array.isArray(h.lanes))) {
      cacheLife("hours");
      return { heroes, source: meta.source ?? snapshotRoster.source, updatedAt: meta.updatedAt ?? snapshotRoster.updatedAt };
    }
    cacheLife("minutes");
    return snapshotRoster;
  } catch {
    cacheLife("minutes");
    return snapshotRoster;
  }
}

export async function getLeaderboard(page = 1, limit = 10): Promise<Paginated<LeaderboardEntry>> {
  "use cache";
  cacheLife("minutes");
  try {
    return await apiGetPage<LeaderboardEntry>("/community/leaderboard", { page, limit });
  } catch {
    if (!demo) return emptyPage<LeaderboardEntry>(page, limit);
    const all = mock.mockLeaderboard;
    const totalPages = Math.max(1, Math.ceil(all.length / limit));
    return { items: all.slice((page - 1) * limit, page * limit), meta: { page, limit, total: all.length, totalPages } };
  }
}

export async function getGiveaways(): Promise<Giveaway[]> {
  "use cache";
  cacheLife("minutes");
  try {
    return (await apiGetPage<Giveaway>("/giveaways", { limit: 50 })).items;
  } catch {
    return demo ? mock.mockGiveaways(Date.now()) : [];
  }
}

export async function getEvents(): Promise<SaftazEvent[]> {
  "use cache";
  cacheLife("minutes");
  try {
    return (await apiGetPage<SaftazEvent>("/events", { upcoming: true, limit: 20 })).items;
  } catch {
    return demo ? mock.mockEvents(Date.now()) : [];
  }
}
