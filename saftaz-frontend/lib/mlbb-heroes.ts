import type { Hero, HeroLane, HeroRole, HeroRoster } from "@/types";
import snapshot from "./mlbb-heroes.snapshot.json";
import tips from "./mlbb-hero-tips.json";

/**
 * Full MLBB roster with Moonton's official hero relations (strong against / weak against /
 * best teammates), bundled as a fallback for when the API is unreachable. The backend
 * refreshes the same data weekly. Regenerate with `node scripts/mlbb-snapshot.mjs`.
 * Game data © Moonton, via Rone Arena API.
 */

type RawHero = {
  id: number;
  name: string;
  iconUrl: string | null;
  roles: string[];
  lanes: string[];
  strong: number[];
  weak: number[];
  assist: number[];
};

export const heroRoles: HeroRole[] = ["Tank", "Fighter", "Assassin", "Mage", "Marksman", "Support"];
export const heroLanes: HeroLane[] = ["exp", "mid", "roam", "jungle", "gold"];

/** Mongolian-site filter labels (lane names are game terms, kept in English). */
export const laneLabels: Record<HeroLane, string> = {
  exp: "EXP lane",
  mid: "Mid lane",
  roam: "Roam",
  jungle: "Jungle",
  gold: "Gold lane",
};

/** English lane names for the (English) suggestions panel. */
export const laneNamesEn: Record<HeroLane, string> = {
  exp: "EXP lane",
  mid: "Mid lane",
  roam: "Roam",
  jungle: "Jungle",
  gold: "Gold lane",
};

export function heroSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildHeroes(raw: RawHero[], tipMap: Record<string, string>): Hero[] {
  const ids = new Set(raw.map((h) => h.id));
  const clean = (list: number[], self: number) => [...new Set(list)].filter((id) => id > 0 && id !== self && ids.has(id));
  const slugById = new Map(raw.map((h) => [h.id, heroSlug(h.name)]));
  const nameById = new Map(raw.map((h) => [h.id, h.name]));
  const counters = new Map(raw.map((h) => [h.id, new Set(clean(h.strong, h.id))]));
  const counteredBy = new Map(raw.map((h) => [h.id, new Set(clean(h.weak, h.id))]));
  for (const h of raw) {
    for (const t of clean(h.strong, h.id)) counteredBy.get(t)?.add(h.id);
    for (const t of clean(h.weak, h.id)) counters.get(t)?.add(h.id);
  }
  const slugs = (list: Iterable<number>) =>
    [...list].sort((a, b) => nameById.get(a)!.localeCompare(nameById.get(b)!)).map((id) => slugById.get(id)!);
  return raw
    .map((h) => {
      const roles = h.roles
        .map((r) => heroRoles.find((x) => x.toLowerCase() === r.toLowerCase()))
        .filter((r): r is HeroRole => Boolean(r));
      const slug = slugById.get(h.id)!;
      return {
        id: h.id,
        slug,
        name: h.name,
        iconUrl: h.iconUrl,
        roles: roles.length ? roles : (["Fighter"] as HeroRole[]),
        role: roles[0] ?? "Fighter",
        lanes: h.lanes.filter((l): l is HeroLane => (heroLanes as string[]).includes(l)),
        counters: slugs(counters.get(h.id)!),
        counteredBy: slugs(counteredBy.get(h.id)!),
        synergy: slugs(clean(h.assist, h.id)),
        tips: tipMap[slug] ?? "",
      } satisfies Hero;
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export const mlbbHeroes: Hero[] = buildHeroes(snapshot.heroes as RawHero[], tips as Record<string, string>);

export const HERO_DATA_SOURCE = "Moonton (Rone Arena API)";

export const snapshotRoster: HeroRoster = {
  heroes: mlbbHeroes,
  source: HERO_DATA_SOURCE,
  updatedAt: snapshot.fetchedAt,
};

export interface CounterSuggestion {
  hero: Hero;
  score: number;
  beats: Hero[];
  weakTo: Hero[];
}

/**
 * Scores every non-picked hero against the enemy line-up: +2 per enemy it counters,
 * −1.5 per enemy that counters it. Tie-break: more enemies countered, then name.
 * `lane` limits candidates to heroes playable in that lane.
 */
export function suggestCounters(heroes: Hero[], enemySlugs: string[], lane: HeroLane | "ALL" = "ALL"): CounterSuggestion[] {
  if (enemySlugs.length === 0) return [];
  const bySlug = new Map(heroes.map((h) => [h.slug, h]));
  const enemies = new Set(enemySlugs);
  return heroes
    .filter((h) => !enemies.has(h.slug) && (lane === "ALL" || h.lanes.includes(lane)))
    .map((hero) => {
      const beats = hero.counters.filter((s) => enemies.has(s)).map((s) => bySlug.get(s)).filter((h): h is Hero => Boolean(h));
      const weakTo = hero.counteredBy.filter((s) => enemies.has(s)).map((s) => bySlug.get(s)).filter((h): h is Hero => Boolean(h));
      return { hero, beats, weakTo, score: beats.length * 2 - weakTo.length * 1.5 };
    })
    .filter((s) => s.beats.length > 0)
    .sort((a, b) => b.score - a.score || b.beats.length - a.beats.length || a.hero.name.localeCompare(b.hero.name));
}

/** Heroes that counter `enemy`, best first (those that are also safe against more of the line-up rank higher). */
export function countersOf(heroes: Hero[], enemy: Hero, lane: HeroLane | "ALL" = "ALL", limit = 6): Hero[] {
  const bySlug = new Map(heroes.map((h) => [h.slug, h]));
  return enemy.counteredBy
    .map((s) => bySlug.get(s))
    .filter((h): h is Hero => Boolean(h) && (lane === "ALL" || h!.lanes.includes(lane)))
    .sort((a, b) => b.counters.length - a.counters.length || a.name.localeCompare(b.name))
    .slice(0, limit);
}

const listNames = (slugs: string[], bySlug: Map<string, Hero>, max = 3) =>
  slugs
    .slice(0, max)
    .map((s) => bySlug.get(s)?.name)
    .filter(Boolean)
    .join(", ");

/**
 * English description for heroes without a hand-written tip, built only from the data
 * (roles, lanes, official relations) — never invents gameplay claims.
 */
export function describeHero(hero: Hero, bySlug: Map<string, Hero>): string {
  if (hero.tips) return hero.tips;
  const parts = [hero.roles.join(" / ") + (hero.lanes.length ? ` · ${hero.lanes.map((l) => laneNamesEn[l]).join(", ")}` : "") + "."];
  if (hero.counters.length) parts.push(`Strong against ${listNames(hero.counters, bySlug)}.`);
  if (hero.counteredBy.length) parts.push(`Risky against ${listNames(hero.counteredBy, bySlug)}.`);
  return parts.join(" ");
}
