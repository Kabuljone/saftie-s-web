/**
 * Pure rules for earning points (daily check-in and LIVE watch time).
 * Days are calendar days in Asia/Ulaanbaatar (UTC+8, no daylight saving).
 */

export const UB_OFFSET_MS = 8 * 3_600_000;

export const CHECKIN_BASE_REWARD = 50;
export const CHECKIN_STREAK_BONUS = 10;
export const CHECKIN_MAX_REWARD = 100;

export const WATCH_POINTS_PER_HEARTBEAT = 1;
export const WATCH_MIN_INTERVAL_MS = 50_000;
export const WATCH_DAILY_CAP = 240;

/** Ulaanbaatar calendar day of `at` as `YYYY-MM-DD`. */
export function ubDay(at: Date): string {
  return new Date(at.getTime() + UB_OFFSET_MS).toISOString().slice(0, 10);
}

/** `YYYY-MM-DD` → Date at UTC midnight (the value Prisma stores in a `@db.Date` column). */
export function dayToDate(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

/** A `@db.Date` value read back from the database → `YYYY-MM-DD`. */
export function dateToDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  return dateToDay(new Date(dayToDate(day).getTime() + n * 86_400_000));
}

/** The next midnight in Ulaanbaatar after `at`, as an absolute instant. */
export function nextUbMidnight(at: Date): Date {
  return new Date(dayToDate(addDays(ubDay(at), 1)).getTime() - UB_OFFSET_MS);
}

/** Reward for a check-in on the given streak day: 50, 60, 70 … capped at 100. */
export function checkinReward(streak: number): number {
  const s = Math.max(1, Math.floor(streak));
  return Math.min(CHECKIN_MAX_REWARD, CHECKIN_BASE_REWARD + CHECKIN_STREAK_BONUS * (s - 1));
}

/** Streak for a check-in on `today`, given the viewer's previous check-in (if any). */
export function nextStreak(last: { day: string; streak: number } | null, today: string): number {
  if (last && last.day === addDays(today, -1)) return last.streak + 1;
  return 1;
}

export interface CheckinState {
  checkedInToday: boolean;
  streak: number;
  reward: number;
  nextAt: string;
}

/** What GET /community/checkin returns, from the viewer's latest check-in. */
export function checkinState(last: { day: string; streak: number; reward: number } | null, now: Date): CheckinState {
  const today = ubDay(now);
  const nextAt = nextUbMidnight(now).toISOString();
  if (last && last.day === today) {
    return { checkedInToday: true, streak: last.streak, reward: last.reward, nextAt };
  }
  const streak = nextStreak(last, today);
  // `streak` shown is the current running streak (0 if it is broken / never started).
  const running = last && last.day === addDays(today, -1) ? last.streak : 0;
  return { checkedInToday: false, streak: running, reward: checkinReward(streak), nextAt };
}

export interface HeartbeatInput {
  now: Date;
  /** Session state as stored; `day` is the Ulaanbaatar day its total belongs to. */
  session: { day: string; todayTotal: number; lastHeartbeatAt: Date | null } | null;
}

export interface HeartbeatDecision {
  awarded: number;
  /** Total awarded today after this heartbeat. */
  todayTotal: number;
  /** True when the day changed since the stored total (total restarts at 0). */
  newDay: boolean;
  reason: 'awarded' | 'too_soon' | 'daily_cap';
}

/** Decide whether a watch heartbeat earns a point. */
export function evaluateHeartbeat({ now, session }: HeartbeatInput): HeartbeatDecision {
  const today = ubDay(now);
  const newDay = !session || session.day !== today;
  const total = newDay ? 0 : session.todayTotal;
  const last = session?.lastHeartbeatAt ?? null;

  if (last && now.getTime() - last.getTime() < WATCH_MIN_INTERVAL_MS) {
    return { awarded: 0, todayTotal: total, newDay, reason: 'too_soon' };
  }
  if (total >= WATCH_DAILY_CAP) {
    return { awarded: 0, todayTotal: total, newDay, reason: 'daily_cap' };
  }
  const awarded = Math.min(WATCH_POINTS_PER_HEARTBEAT, WATCH_DAILY_CAP - total);
  return { awarded, todayTotal: total + awarded, newDay, reason: 'awarded' };
}
