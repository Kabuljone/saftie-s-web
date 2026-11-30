import { pickWinners } from './draw.util';

describe('pickWinners', () => {
  const ids = Array.from({ length: 10 }, (_, i) => `u${i}`);

  it('returns the requested number of distinct winners from the pool', () => {
    const winners = pickWinners(ids, 3);
    expect(winners).toHaveLength(3);
    expect(new Set(winners).size).toBe(3);
    winners.forEach((w) => expect(ids).toContain(w));
  });

  it('caps winners at the number of entries', () => {
    expect(pickWinners(['a', 'b'], 5).sort()).toEqual(['a', 'b']);
  });

  it('returns nothing for an empty pool or zero winners', () => {
    expect(pickWinners([], 3)).toEqual([]);
    expect(pickWinners(ids, 0)).toEqual([]);
  });

  it('does not mutate the input', () => {
    const copy = [...ids];
    pickWinners(ids, 5);
    expect(ids).toEqual(copy);
  });

  it('uses the injected RNG (deterministic Fisher–Yates)', () => {
    // Always choose the last remaining element.
    const winners = pickWinners(['a', 'b', 'c', 'd'], 2, (n) => n - 1);
    expect(winners).toEqual(['d', 'a']);
  });

  it('rejects invalid counts', () => {
    expect(() => pickWinners(ids, -1)).toThrow();
    expect(() => pickWinners(ids, 1.5)).toThrow();
  });

  it('is roughly uniform over many draws', () => {
    const counts = new Map<string, number>();
    const runs = 20_000;
    for (let i = 0; i < runs; i++) {
      const [w] = pickWinners(ids, 1);
      counts.set(w, (counts.get(w) ?? 0) + 1);
    }
    for (const id of ids) {
      const share = (counts.get(id) ?? 0) / runs;
      expect(share).toBeGreaterThan(0.08);
      expect(share).toBeLessThan(0.12);
    }
  });
});
