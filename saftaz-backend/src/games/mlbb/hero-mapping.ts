/**
 * Mobile Legends hero data mapping. Source: Moonton's official hero relations
 * (strong against / weak against / best teammates) served by Rone Arena API.
 * Game data © Moonton.
 */
import snapshotJson from './mlbb-heroes.snapshot.json';
import tipsJson from './hero-tips.json';

export const HERO_ROLES = ['Tank', 'Fighter', 'Assassin', 'Mage', 'Marksman', 'Support'] as const;
export const HERO_LANES = ['exp', 'mid', 'roam', 'jungle', 'gold'] as const;
export type HeroRole = (typeof HERO_ROLES)[number];
export type HeroLane = (typeof HERO_LANES)[number];

/** Minimal source record (as stored in `mlbb_heroes` and the bundled snapshot). */
export interface RawHero {
  id: number;
  name: string;
  /** Original Moonton CDN icon (https://akmweb.youngjoygame.com/...), or null. */
  iconUrl?: string | null;
  roles: string[];
  lanes: string[];
  strong: number[];
  weak: number[];
  assist: number[];
  tips?: string;
}

/** API shape (docs/API_CONTRACT.md). */
export interface Hero {
  id: number;
  slug: string;
  name: string;
  /** Official hero icon on Moonton's CDN, or null (clients fall back to initials). */
  iconUrl: string | null;
  roles: HeroRole[];
  /** First role, kept for older clients. */
  role: HeroRole;
  lanes: HeroLane[];
  /** Slugs this hero is strong against (own "strong" ∪ heroes that list this hero as "weak"). */
  counters: string[];
  /** Slugs that are strong against this hero (own "weak" ∪ heroes that list this hero as "strong"). */
  counteredBy: string[];
  /** Good teammates ("assist"). */
  synergy: string[];
  tips: string;
}

export interface HeroSnapshot {
  source: string;
  fetchedAt: string;
  heroes: RawHero[];
}

export const HERO_SNAPSHOT = snapshotJson as HeroSnapshot;
export const HERO_TIPS = tipsJson as Record<string, string>;
export const HERO_SOURCE = 'Moonton (Rone Arena API)';

/** "Yi Sun-shin" → yi-sun-shin, "X.Borg" → x-borg, "Chang'e" → change, "Popol and Kupa" → popol-and-kupa. */
export function heroSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const ROLE_BY_KEY = new Map(HERO_ROLES.map((r) => [r.toLowerCase(), r]));
const LANE_SET = new Set<string>(HERO_LANES);

export function normalizeRoles(values: string[]): HeroRole[] {
  const out: HeroRole[] = [];
  for (const v of values) {
    const r = ROLE_BY_KEY.get(v.toLowerCase());
    if (r && !out.includes(r)) out.push(r);
  }
  return out;
}

export function normalizeLanes(values: string[]): HeroLane[] {
  const out: HeroLane[] = [];
  for (const v of values) {
    const l = v.toLowerCase();
    if (LANE_SET.has(l) && !out.includes(l as HeroLane)) out.push(l as HeroLane);
  }
  return out;
}

/** Drops placeholder ids (0), unknown ids, self references and duplicates. */
export function cleanRaw(raw: RawHero[]): RawHero[] {
  const ids = new Set(raw.filter((h) => h.id > 0).map((h) => h.id));
  const clean = (list: number[], self: number) => [...new Set(list)].filter((id) => id > 0 && id !== self && ids.has(id));
  return raw
    .filter((h) => h.id > 0 && h.name.trim())
    .map((h) => ({
      ...h,
      name: h.name.trim(),
      strong: clean(h.strong, h.id),
      weak: clean(h.weak, h.id),
      assist: clean(h.assist, h.id),
    }));
}

/** Builds the API hero list with symmetric counters / counteredBy. Sorted by name. */
export function buildHeroes(rawInput: RawHero[], tips: Record<string, string> = HERO_TIPS): Hero[] {
  const raw = cleanRaw(rawInput);
  const slugById = new Map(raw.map((h) => [h.id, heroSlug(h.name)]));
  const counters = new Map<number, Set<number>>(raw.map((h) => [h.id, new Set(h.strong)]));
  const counteredBy = new Map<number, Set<number>>(raw.map((h) => [h.id, new Set(h.weak)]));
  for (const h of raw) {
    for (const t of h.strong) counteredBy.get(t)?.add(h.id); // h beats t → t is countered by h
    for (const t of h.weak) counters.get(t)?.add(h.id); // h is weak to t → t beats h
  }
  const nameById = new Map(raw.map((h) => [h.id, h.name]));
  const slugs = (ids: Iterable<number>) =>
    [...ids].sort((a, b) => nameById.get(a)!.localeCompare(nameById.get(b)!)).map((id) => slugById.get(id)!);

  return raw
    .map((h): Hero => {
      const slug = slugById.get(h.id)!;
      const roles = normalizeRoles(h.roles);
      return {
        id: h.id,
        slug,
        name: h.name,
        iconUrl: heroIconUrl(h.iconUrl),
        roles: roles.length ? roles : ['Fighter'],
        role: roles[0] ?? 'Fighter',
        lanes: normalizeLanes(h.lanes),
        counters: slugs(counters.get(h.id)!),
        counteredBy: slugs(counteredBy.get(h.id)!),
        synergy: slugs(h.assist),
        tips: (h.tips && h.tips.trim()) || tips[slug] || '',
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Accepts a Moonton CDN URL or the wsrv.nl proxy URL the API returns (`https://wsrv.nl/?url=<encoded>`)
 * and returns the original https Moonton CDN URL; anything else → null.
 */
export function heroIconUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    let url = new URL(value.startsWith('//') ? `https:${value}` : value);
    const inner = url.hostname === 'wsrv.nl' ? url.searchParams.get('url') : null;
    if (inner) url = new URL(inner.startsWith('//') ? `https:${inner}` : inner);
    if (url.protocol !== 'https:' || !/(^|\.)youngjoygame\.com$/.test(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

// ---- Rone Arena API response parsing -------------------------------------------------------

interface ApiListRecord {
  data?: {
    hero_id?: number;
    hero?: { data?: { name?: string; head?: string } };
    relation?: Record<string, { target_hero_id?: number[] } | undefined>;
  };
}

/** Parses `GET /heroes` → raw heroes without roles/lanes. */
export function parseHeroList(data: unknown): RawHero[] {
  const records = (data as { records?: ApiListRecord[] } | null)?.records;
  if (!Array.isArray(records)) throw new Error('Unexpected hero list response');
  const out: RawHero[] = [];
  for (const r of records) {
    const d = r.data;
    const id = d?.hero_id;
    const name = d?.hero?.data?.name;
    if (typeof id !== 'number' || typeof name !== 'string') continue;
    const ids = (key: string) => (d?.relation?.[key]?.target_hero_id ?? []).filter((x): x is number => typeof x === 'number');
    out.push({ id, name, iconUrl: heroIconUrl(d?.hero?.data?.head), roles: [], lanes: [], strong: ids('strong'), weak: ids('weak'), assist: ids('assist') });
  }
  return out;
}

/** Parses `GET /academy/heroes?role=…|lane=…` → hero ids. */
export function parseHeroIds(data: unknown): number[] {
  const records = (data as { records?: { data?: { hero_id?: number } }[] } | null)?.records;
  if (!Array.isArray(records)) throw new Error('Unexpected hero filter response');
  return records.map((r) => r.data?.hero_id).filter((x): x is number => typeof x === 'number');
}
