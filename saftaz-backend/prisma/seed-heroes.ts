/** Fills `mlbb_heroes` from the bundled snapshot when the table is empty (demo + production seeds). */
import { PrismaClient } from '@prisma/client';
import { HERO_SNAPSHOT, HERO_TIPS, cleanRaw, heroIconUrl, heroSlug } from '../src/games/mlbb/hero-mapping';

export async function seedHeroes(prisma: PrismaClient): Promise<number> {
  if ((await prisma.mlbbHero.count()) > 0) return 0;
  const heroes = cleanRaw(HERO_SNAPSHOT.heroes);
  await prisma.mlbbHero.createMany({
    data: heroes.map((h) => {
      const slug = heroSlug(h.name);
      return { id: h.id, slug, name: h.name, iconUrl: heroIconUrl(h.iconUrl), roles: h.roles, lanes: h.lanes, strong: h.strong, weak: h.weak, assist: h.assist, tips: HERO_TIPS[slug] ?? '' };
    }),
    skipDuplicates: true,
  });
  return heroes.length;
}
