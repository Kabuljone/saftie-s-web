import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { toGame } from '../common/mappers';
import { Hero, HeroLane, HeroRole, HERO_SNAPSHOT, HERO_SOURCE, buildHeroes } from './mlbb/hero-mapping';

export interface HeroFilter {
  role?: HeroRole;
  lane?: HeroLane;
  q?: string;
}

@Injectable()
export class GamesService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const games = await this.prisma.game.findMany({ orderBy: { name: 'asc' } });
    return games.map(toGame);
  }

  /** Full roster with symmetric counters; falls back to the bundled snapshot if the table is empty. */
  async heroes(filter: HeroFilter = {}): Promise<{ heroes: Hero[]; meta: { source: string; updatedAt: string; total: number } }> {
    const rows = await this.prisma.mlbbHero.findMany();
    const all = rows.length ? buildHeroes(rows) : buildHeroes(HERO_SNAPSHOT.heroes);
    const updatedAt = rows.length
      ? new Date(Math.max(...rows.map((r) => r.updatedAt.getTime()))).toISOString()
      : HERO_SNAPSHOT.fetchedAt;
    const q = filter.q?.trim().toLowerCase();
    const heroes = all.filter(
      (h) =>
        (!filter.role || h.roles.includes(filter.role)) &&
        (!filter.lane || h.lanes.includes(filter.lane)) &&
        (!q || h.name.toLowerCase().includes(q) || h.slug.includes(q)),
    );
    return { heroes, meta: { source: HERO_SOURCE, updatedAt, total: all.length } };
  }
}
