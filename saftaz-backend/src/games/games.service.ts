import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { toGame } from '../common/mappers';
import { Hero, HeroRole, MLBB_HEROES } from './mlbb-heroes.data';

@Injectable()
export class GamesService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const games = await this.prisma.game.findMany({ orderBy: { name: 'asc' } });
    return games.map(toGame);
  }

  heroes(filter: { role?: HeroRole; q?: string } = {}): Hero[] {
    const q = filter.q?.trim().toLowerCase();
    return MLBB_HEROES.filter(
      (h) => (!filter.role || h.role === filter.role) && (!q || h.name.toLowerCase().includes(q) || h.slug.includes(q)),
    );
  }
}
