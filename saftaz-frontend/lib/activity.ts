/**
 * User-activity bookkeeping for the 5-minute inactivity logout.
 * Last activity and last API ping are kept in localStorage so every open tab shares them;
 * an idle logout in one tab is broadcast to the others through a storage event.
 */
export const DEFAULT_IDLE_SECONDS = 300;
/** Ping POST /auth/activity at most this often while the user is active. */
export const PING_INTERVAL_MS = 30_000;

export const LAST_ACTIVITY_KEY = "saftaz.lastActivity";
export const LAST_PING_KEY = "saftaz.lastActivityPing";
export const IDLE_LOGOUT_KEY = "saftaz.idleLogout";

let memoryLast = 0;
let lastWrite = 0;

function read(key: string): number {
  try {
    return Number(window.localStorage.getItem(key) || 0);
  } catch {
    return 0;
  }
}

function write(key: string, value: number) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // storage unavailable (private mode): this tab still works on its own
  }
}

/** Record user activity now (cheap; storage writes are throttled to once per second). */
export function markActivity(now = Date.now()) {
  memoryLast = now;
  if (now - lastWrite < 1_000) return;
  lastWrite = now;
  write(LAST_ACTIVITY_KEY, now);
}

/** Latest activity across all tabs. */
export function lastActivity(): number {
  return Math.max(memoryLast, read(LAST_ACTIVITY_KEY));
}

export function lastPing(): number {
  return read(LAST_PING_KEY);
}

export function markPing(now = Date.now()) {
  write(LAST_PING_KEY, now);
}

/** Tell the other tabs that this session ended because of inactivity. */
export function broadcastIdleLogout() {
  write(IDLE_LOGOUT_KEY, Date.now());
}
