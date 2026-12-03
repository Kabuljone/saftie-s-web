export interface StreamInterval {
  start: Date;
  /** null = still live (counts until `now`). */
  end: Date | null;
}

/**
 * Total streamed time in whole hours. Overlapping intervals are merged first, so a broadcast
 * simulcast on YouTube and Kick at the same time is counted once, not twice.
 */
export function streamedHours(intervals: StreamInterval[], now = new Date()): number {
  const spans = intervals
    .map((i) => [i.start.getTime(), (i.end ?? now).getTime()] as const)
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a)
    .sort((x, y) => x[0] - y[0]);
  let total = 0;
  let curStart = -Infinity;
  let curEnd = -Infinity;
  for (const [a, b] of spans) {
    if (a > curEnd) {
      if (curEnd > curStart) total += curEnd - curStart;
      curStart = a;
      curEnd = b;
    } else if (b > curEnd) {
      curEnd = b;
    }
  }
  if (curEnd > curStart) total += curEnd - curStart;
  return Math.round(total / 3_600_000);
}

export interface TopHero {
  name: string;
  matches: number | null;
  winRate: number | null;
}

/** Reads the `top_heroes` JSON column defensively (bad data never breaks the profile page). */
export function parseTopHeroes(value: unknown): TopHero[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((h): h is Record<string, unknown> => !!h && typeof h === 'object' && typeof (h as { name?: unknown }).name === 'string')
    .map((h) => ({
      name: String(h.name).slice(0, 40),
      matches: typeof h.matches === 'number' && Number.isFinite(h.matches) ? h.matches : null,
      winRate: typeof h.winRate === 'number' && Number.isFinite(h.winRate) ? h.winRate : null,
    }));
}
