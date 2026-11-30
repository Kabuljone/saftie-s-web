import { randomInt } from 'crypto';

export type RandomIntFn = (maxExclusive: number) => number;

/**
 * Pick `count` distinct winners uniformly at random using a partial
 * Fisher–Yates shuffle driven by a CSPRNG (crypto.randomInt).
 */
export function pickWinners<T>(candidates: readonly T[], count: number, rand: RandomIntFn = (n) => randomInt(n)): T[] {
  if (!Number.isInteger(count) || count < 0) throw new Error('count must be a non-negative integer');
  const pool = [...candidates];
  const n = Math.min(count, pool.length);
  for (let i = 0; i < n; i++) {
    const j = i + rand(pool.length - i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}
