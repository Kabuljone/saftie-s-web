import { parseTopHeroes, streamedHours } from './stats.util';

const at = (h: number) => new Date(Date.UTC(2026, 11, 1, 0, 0) + h * 3_600_000);

describe('streamedHours', () => {
  it('adds separate streams', () => {
    expect(streamedHours([{ start: at(0), end: at(2) }, { start: at(10), end: at(13) }])).toBe(5);
  });

  it('counts a YouTube + Kick simulcast once', () => {
    const youtube = { start: at(0), end: at(4) };
    const kick = { start: at(0.5), end: at(4.5) };
    expect(streamedHours([youtube, kick])).toBe(5); // 4.5 h, rounded
  });

  it('counts a live stream until now and ignores broken intervals', () => {
    const now = at(20);
    expect(streamedHours([{ start: at(17), end: null }, { start: at(5), end: at(4) }], now)).toBe(3);
  });

  it('is 0 without streams', () => {
    expect(streamedHours([])).toBe(0);
  });
});

describe('parseTopHeroes', () => {
  it('keeps valid entries and drops junk', () => {
    expect(
      parseTopHeroes([{ name: 'Ling', matches: 812, winRate: 71.2 }, { name: 'Fanny' }, { matches: 3 }, 'Ling', null]),
    ).toEqual([
      { name: 'Ling', matches: 812, winRate: 71.2 },
      { name: 'Fanny', matches: null, winRate: null },
    ]);
    expect(parseTopHeroes({ not: 'an array' })).toEqual([]);
  });
});
