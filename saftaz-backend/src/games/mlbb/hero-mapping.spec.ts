import { HERO_SNAPSHOT, HERO_TIPS, RawHero, buildHeroes, cleanRaw, heroIconUrl, heroSlug, parseHeroIds, parseHeroList } from './hero-mapping';

const raw = (h: Partial<RawHero> & Pick<RawHero, 'id' | 'name'>): RawHero => ({
  roles: ['fighter'],
  lanes: ['exp'],
  strong: [],
  weak: [],
  assist: [],
  ...h,
});

describe('heroSlug', () => {
  it.each([
    ['Yi Sun-shin', 'yi-sun-shin'],
    ['X.Borg', 'x-borg'],
    ["Chang'e", 'change'],
    ['Popol and Kupa', 'popol-and-kupa'],
    ['Lapu-Lapu', 'lapu-lapu'],
    ['Ling', 'ling'],
  ])('%s → %s', (name, slug) => expect(heroSlug(name)).toBe(slug));
});

describe('heroIconUrl', () => {
  const cdn = 'https://akmweb.youngjoygame.com/web/svnres/img/x/100_abc.png';
  it('unwraps the wsrv.nl proxy to the Moonton CDN URL', () => {
    expect(heroIconUrl(`https://wsrv.nl/?url=${encodeURIComponent(cdn)}`)).toBe(cdn);
    expect(heroIconUrl(cdn)).toBe(cdn);
  });
  it('rejects other hosts, http and garbage', () => {
    expect(heroIconUrl('https://evil.example/x.png')).toBeNull();
    expect(heroIconUrl(`https://wsrv.nl/?url=${encodeURIComponent('https://evil.example/x.png')}`)).toBeNull();
    expect(heroIconUrl('http://akmweb.youngjoygame.com/x.png')).toBeNull();
    expect(heroIconUrl('not a url')).toBeNull();
    expect(heroIconUrl(null)).toBeNull();
  });
  it('every snapshot hero has a CDN icon', () => {
    for (const h of buildHeroes(HERO_SNAPSHOT.heroes)) expect(h.iconUrl).toMatch(/^https:\/\/akmweb\.youngjoygame\.com\//);
  });
});

describe('cleanRaw', () => {
  it('drops placeholder 0 ids, unknown ids, self references and duplicates', () => {
    const [a] = cleanRaw([raw({ id: 1, name: 'A', strong: [0, 2, 2, 1, 99], weak: [0], assist: [2, 0] }), raw({ id: 2, name: 'B' })]);
    expect(a).toMatchObject({ strong: [2], weak: [], assist: [2] });
  });
});

describe('buildHeroes', () => {
  const heroes = buildHeroes(
    [
      raw({ id: 1, name: 'Alpha Hero', roles: ['assassin', 'fighter'], lanes: ['jungle'], strong: [2], weak: [3] }),
      raw({ id: 2, name: 'Beta', roles: ['marksman'], lanes: ['gold'] }),
      raw({ id: 3, name: 'Gamma', roles: ['tank'], lanes: [], weak: [2], assist: [1] }),
    ],
    { beta: 'Stay behind your tank.' },
  );
  const by = new Map(heroes.map((h) => [h.slug, h]));

  it('maps roles, lanes, tips and keeps `role` as the first role', () => {
    expect(by.get('alpha-hero')).toMatchObject({ roles: ['Assassin', 'Fighter'], role: 'Assassin', lanes: ['jungle'], tips: '' });
    expect(by.get('beta')!.tips).toBe('Stay behind your tank.');
    expect(by.get('gamma')!.lanes).toEqual([]);
  });

  it('derives the inverse relations', () => {
    // Alpha strong vs Beta → Beta countered by Alpha. Alpha weak vs Gamma → Gamma counters Alpha.
    expect(by.get('alpha-hero')).toMatchObject({ counters: ['beta'], counteredBy: ['gamma'] });
    expect(by.get('beta')!.counteredBy).toEqual(expect.arrayContaining(['alpha-hero']));
    // Gamma weak vs Beta → Beta counters Gamma.
    expect(by.get('beta')!.counters).toEqual(['gamma']);
    expect(by.get('gamma')).toMatchObject({ counters: ['alpha-hero'], counteredBy: ['beta'], synergy: ['alpha-hero'] });
  });

  it('is symmetric on the real snapshot (133+ heroes, unique slugs)', () => {
    const all = buildHeroes(HERO_SNAPSHOT.heroes);
    const map = new Map(all.map((h) => [h.slug, h]));
    expect(all.length).toBeGreaterThanOrEqual(133);
    expect(map.size).toBe(all.length);
    for (const h of all) {
      for (const c of h.counters) expect(map.get(c)!.counteredBy).toContain(h.slug);
      for (const c of h.counteredBy) expect(map.get(c)!.counters).toContain(h.slug);
      expect(h.roles.length).toBeGreaterThan(0);
    }
    expect(map.get('ling')!.counteredBy.length).toBeGreaterThan(0);
  });

  it('only has English tips for known heroes', () => {
    const slugs = new Set(buildHeroes(HERO_SNAPSHOT.heroes).map((h) => h.slug));
    for (const [slug, tip] of Object.entries(HERO_TIPS)) {
      expect(slugs.has(slug)).toBe(true);
      expect(tip).toMatch(/^[\x20-\x7E’—]+$/);
    }
  });
});

describe('API parsing', () => {
  it('parses the hero list and filter responses', () => {
    const list = parseHeroList({
      records: [
        { data: { hero_id: 84, hero: { data: { name: 'Ling' } }, relation: { strong: { target_hero_id: [18, 0] }, weak: { target_hero_id: [15] } } } },
        { data: { hero_id: 'bad' } },
      ],
    });
    expect(list).toEqual([{ id: 84, name: 'Ling', iconUrl: null, roles: [], lanes: [], strong: [18, 0], weak: [15], assist: [] }]);
    expect(parseHeroIds({ records: [{ data: { hero_id: 1 } }, { data: {} }] })).toEqual([1]);
    expect(() => parseHeroList({ nope: true })).toThrow();
  });
});
