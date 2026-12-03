/*
 * Demo mode (API unreachable): points, daily check-in and watch heartbeats are
 * simulated in localStorage with the same rules as the backend
 * (docs/API_CONTRACT.md → Phase 2). Nothing here reaches a server.
 */
import { mockPoints } from "@/lib/mock-data";
import { checkinReward, nextUbMidnight, ubDay } from "@/lib/utils";
import type { CheckinResult, CheckinStatus, HeartbeatResult, PointTransaction, PointsSummary } from "@/types";

const KEY = "saftaz_demo_points_v1";
export const WATCH_DAILY_CAP = 240;
const WATCH_MIN_GAP_MS = 50_000;

interface DemoState {
  balance: number;
  transactions: PointTransaction[];
  checkin: { lastDay: string | null; streak: number };
  watch: { day: string; total: number; lastAt: number };
}

function initial(): DemoState {
  const base = mockPoints(Date.now());
  return {
    balance: base.balance,
    transactions: base.transactions,
    checkin: { lastDay: null, streak: 0 },
    watch: { day: ubDay(), total: 0, lastAt: 0 },
  };
}

function load(): DemoState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DemoState;
  } catch {
    /* storage unavailable or corrupt — start fresh */
  }
  return initial();
}

function save(s: DemoState) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

function addTx(s: DemoState, amount: number, reason: string) {
  s.balance += amount;
  s.transactions = [{ id: `demo-${Date.now()}`, amount, reason, createdAt: new Date().toISOString() }, ...s.transactions].slice(0, 50);
}

function yesterday(day: string) {
  return ubDay(new Date(`${day}T12:00:00+08:00`).getTime() - 86_400_000);
}

export function demoPointsSummary(): PointsSummary {
  const s = load();
  return { balance: s.balance, transactions: s.transactions };
}

export function demoCheckinStatus(): CheckinStatus {
  const s = load();
  const today = ubDay();
  const checkedInToday = s.checkin.lastDay === today;
  const continuing = s.checkin.lastDay === yesterday(today);
  const streak = checkedInToday ? s.checkin.streak : continuing ? s.checkin.streak : 0;
  return {
    checkedInToday,
    streak,
    reward: checkedInToday ? checkinReward(streak) : checkinReward(streak + 1),
    nextAt: nextUbMidnight(),
  };
}

/** Returns null when already checked in today (the API answers 409). */
export function demoCheckin(): CheckinResult | null {
  const s = load();
  const today = ubDay();
  if (s.checkin.lastDay === today) return null;
  const streak = s.checkin.lastDay === yesterday(today) ? s.checkin.streak + 1 : 1;
  const awarded = checkinReward(streak);
  s.checkin = { lastDay: today, streak };
  addTx(s, awarded, "daily_checkin");
  save(s);
  return { awarded, balance: s.balance, streak };
}

export function demoHeartbeat(): HeartbeatResult {
  const s = load();
  const now = Date.now();
  const today = ubDay(now);
  if (s.watch.day !== today) s.watch = { day: today, total: 0, lastAt: 0 };
  let awarded = 0;
  if (now - s.watch.lastAt >= WATCH_MIN_GAP_MS && s.watch.total < WATCH_DAILY_CAP) {
    awarded = 1;
    s.watch.total += 1;
    s.watch.lastAt = now;
    // one growing watch_live row per day, like the backend
    const row = s.transactions.find((t) => t.reason === "watch_live" && ubDay(new Date(t.createdAt).getTime()) === today);
    if (row) {
      row.amount += 1;
      s.balance += 1;
    } else {
      addTx(s, 1, "watch_live");
    }
    save(s);
  }
  return { awarded, balance: s.balance, todayTotal: s.watch.total, dailyCap: WATCH_DAILY_CAP };
}

/** Spend points locally (demo giveaway entry). */
export function demoSpend(amount: number, reason: string) {
  const s = load();
  addTx(s, -amount, reason);
  save(s);
  return s.balance;
}
