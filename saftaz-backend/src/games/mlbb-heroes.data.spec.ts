import { MLBB_HEROES } from './mlbb-heroes.data';

describe('MLBB hero dataset', () => {
  const bySlug = new Map(MLBB_HEROES.map((h) => [h.slug, h]));

  it('has at least 30 heroes with unique slugs', () => {
    expect(MLBB_HEROES.length).toBeGreaterThanOrEqual(30);
    expect(bySlug.size).toBe(MLBB_HEROES.length);
  });

  it('counters and counteredBy are exact inverses', () => {
    for (const h of MLBB_HEROES) {
      for (const c of h.counters) expect(bySlug.get(c)!.counteredBy).toContain(h.slug);
      for (const c of h.counteredBy) expect(bySlug.get(c)!.counters).toContain(h.slug);
    }
  });

  it('every hero has at least one counter pick and tips', () => {
    for (const h of MLBB_HEROES) {
      expect(h.counteredBy.length).toBeGreaterThan(0);
      expect(h.tips.length).toBeGreaterThan(10);
    }
  });
});
