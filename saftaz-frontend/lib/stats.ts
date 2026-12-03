import type { GameStat, StreamerStats } from "@/types";
import { compactNumber } from "./utils";

export interface StatItem {
  label: string;
  value: string;
}

/**
 * Figures shown in the hero / about page. Unknown (null) figures are dropped, and so are
 * zero counters (a brand-new site shouldn't advertise "0"), so nothing is ever invented.
 */
export function statItems(stats: StreamerStats | null): StatItem[] {
  if (!stats) return [];
  const items: [string, number | null][] = [
    ["YouTube subscribers", stats.youtubeSubscribers],
    ["YouTube үзэлт", stats.youtubeViews],
    ["Kick followers", stats.kickFollowers],
    ["Стриймсэн цаг", stats.hoursStreamed],
    ["Community", stats.communityMembers],
  ];
  return items
    .filter((x): x is [string, number] => typeof x[1] === "number" && x[1] > 0)
    .slice(0, 4)
    .map(([label, n]) => ({ label, value: compactNumber(n) }));
}

/** "MLBB · <rank>" line for the hero, from the real MLBB game stat when there is one. */
export function mlbbTagline(gameStats: GameStat[]): string {
  const mlbb = gameStats.find((g) => g.game.slug === "mlbb");
  return mlbb?.rank ? `MLBB · ${mlbb.rank}` : "Mobile Legends: Bang Bang";
}
