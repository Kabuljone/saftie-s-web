import { Injectable, Logger, OnApplicationBootstrap, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service';
import {
  HERO_LANES,
  HERO_SNAPSHOT,
  HERO_TIPS,
  RawHero,
  cleanRaw,
  heroIconUrl,
  heroSlug,
  parseHeroIds,
  parseHeroList,
} from './hero-mapping';

export const DEFAULT_MLBB_DATA_API = 'https://arena.rone.dev/api';
/** Fewer heroes than this means a partial/broken response; existing data is kept. */
export const MIN_HEROES = 100;
export const HERO_REFRESH_MS = 7 * 24 * 3600_000;
const CHECK_INTERVAL_MS = 24 * 3600_000;
const ROLE_KEYS = ['tank', 'fighter', 'assassin', 'mage', 'marksman', 'support'];

export interface HeroSyncResult {
  heroes: number;
  updatedAt: string;
}

/**
 * Keeps `mlbb_heroes` filled with the full roster and Moonton's official hero relations.
 * Seeds from the bundled snapshot when empty, refreshes from Rone Arena API weekly
 * (checked daily) and on POST /games/mlbb/heroes/sync. A failed or partial fetch never
 * replaces existing data. Game data © Moonton.
 */
@Injectable()
export class HeroImportService implements OnApplicationBootstrap {
  private readonly logger = new Logger(HeroImportService.name);
  private running: Promise<HeroSyncResult> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private get enabled(): boolean {
    return this.config.get('MLBB_IMPORT_ENABLED') !== 'false' && this.config.get('NODE_ENV') !== 'test';
  }

  private get api(): string {
    return (this.config.get<string>('MLBB_DATA_API') || DEFAULT_MLBB_DATA_API).replace(/\/+$/, '');
  }

  async onApplicationBootstrap(): Promise<void> {
    try {
      if ((await this.prisma.mlbbHero.count()) === 0) await this.seedFromSnapshot();
    } catch (err) {
      this.logger.warn(`Hero snapshot seed skipped: ${(err as Error).message}`);
    }
    if (this.enabled) setTimeout(() => void this.refreshIfStale(), 20_000).unref();
  }

  @Interval('mlbb-hero-import', CHECK_INTERVAL_MS)
  async refreshIfStale(): Promise<void> {
    if (!this.enabled) return;
    const latest = await this.prisma.mlbbHero.aggregate({ _max: { updatedAt: true } });
    const last = latest._max.updatedAt?.getTime() ?? 0;
    if (Date.now() - last < HERO_REFRESH_MS) return;
    try {
      const res = await this.sync();
      this.logger.log(`Refreshed ${res.heroes} MLBB heroes`);
    } catch (err) {
      this.logger.warn(`MLBB hero refresh failed, keeping existing data: ${(err as Error).message}`);
    }
  }

  /** Fetch from the API and replace the roster. Throws 503 when the source is unavailable. */
  sync(fetchRaw: () => Promise<RawHero[]> = () => this.fetchRaw()): Promise<HeroSyncResult> {
    this.running ??= (async () => {
      let raw: RawHero[];
      try {
        raw = await fetchRaw();
      } catch (err) {
        throw new ServiceUnavailableException(`Hero data source unavailable: ${(err as Error).message}`);
      }
      return this.write(raw);
    })().finally(() => (this.running = null));
    return this.running;
  }

  async seedFromSnapshot(): Promise<HeroSyncResult> {
    const res = await this.write(HERO_SNAPSHOT.heroes);
    this.logger.log(`Seeded ${res.heroes} MLBB heroes from the bundled snapshot (${HERO_SNAPSHOT.fetchedAt})`);
    return res;
  }

  /** Upserts the roster; removes heroes missing from a complete list. */
  async write(input: RawHero[]): Promise<HeroSyncResult> {
    const raw = cleanRaw(input);
    if (raw.length < MIN_HEROES) {
      throw new ServiceUnavailableException(`Hero data incomplete (${raw.length} heroes), keeping existing data`);
    }
    const now = new Date();
    await this.prisma.$transaction(
      async (tx) => {
        for (const h of raw) {
          const slug = heroSlug(h.name);
          const data = {
            slug,
            name: h.name,
            iconUrl: heroIconUrl(h.iconUrl),
            roles: h.roles,
            lanes: h.lanes,
            strong: h.strong,
            weak: h.weak,
            assist: h.assist,
            tips: HERO_TIPS[slug] ?? '',
            updatedAt: now,
          };
          await tx.mlbbHero.upsert({ where: { id: h.id }, create: { id: h.id, ...data }, update: data });
        }
        await tx.mlbbHero.deleteMany({ where: { id: { notIn: raw.map((h) => h.id) } } });
      },
      { timeout: 30_000 },
    );
    return { heroes: raw.length, updatedAt: now.toISOString() };
  }

  async fetchRaw(): Promise<RawHero[]> {
    const heroes = parseHeroList(await this.get('/heroes?size=200&index=1&order=asc'));
    const byId = new Map(heroes.map((h) => [h.id, h]));
    for (const role of ROLE_KEYS) {
      for (const id of parseHeroIds(await this.get(`/academy/heroes?role=${role}&size=200`))) byId.get(id)?.roles.push(role);
    }
    for (const lane of HERO_LANES) {
      for (const id of parseHeroIds(await this.get(`/academy/heroes?lane=${lane}&size=200`))) byId.get(id)?.lanes.push(lane);
    }
    return heroes;
  }

  private async get(path: string): Promise<unknown> {
    let lastError: Error = new Error('no attempt');
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(this.api + path, {
          headers: { 'User-Agent': 'saftaz.mn-hero-import', Accept: 'application/json' },
          signal: AbortSignal.timeout(20_000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = (await res.json()) as { code?: number; data?: unknown };
        if (body.code !== 0) throw new Error(`API code ${String(body.code)}`);
        return body.data;
      } catch (err) {
        lastError = err as Error;
        if (attempt < 3) await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
    throw new Error(`${path}: ${lastError.message}`);
  }
}
