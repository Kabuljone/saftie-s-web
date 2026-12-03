import {
  WATCH_DAILY_CAP,
  addDays,
  checkinReward,
  checkinState,
  evaluateHeartbeat,
  nextStreak,
  nextUbMidnight,
  ubDay,
} from './earn.util';

describe('earn.util', () => {
  describe('Ulaanbaatar days', () => {
    it('uses UTC+8 for the calendar day', () => {
      expect(ubDay(new Date('2026-12-03T15:59:59Z'))).toBe('2026-12-03');
      expect(ubDay(new Date('2026-12-03T16:00:00Z'))).toBe('2026-12-04');
    });

    it('computes the next Ulaanbaatar midnight', () => {
      expect(nextUbMidnight(new Date('2026-12-03T10:00:00Z')).toISOString()).toBe('2026-12-03T16:00:00.000Z');
      expect(nextUbMidnight(new Date('2026-12-03T16:00:00Z')).toISOString()).toBe('2026-12-04T16:00:00.000Z');
    });

    it('adds days across month and year boundaries', () => {
      expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
      expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    });
  });

  describe('check-in', () => {
    it('rewards 50 + 10 per streak day, capped at 100', () => {
      expect([1, 2, 3, 5, 6, 7, 30].map(checkinReward)).toEqual([50, 60, 70, 90, 100, 100, 100]);
    });

    it('continues the streak only from yesterday', () => {
      expect(nextStreak(null, '2026-12-03')).toBe(1);
      expect(nextStreak({ day: '2026-12-02', streak: 4 }, '2026-12-03')).toBe(5);
      expect(nextStreak({ day: '2026-12-01', streak: 4 }, '2026-12-03')).toBe(1);
    });

    it('reports state for today', () => {
      const now = new Date('2026-12-03T04:00:00Z');
      expect(checkinState(null, now)).toEqual({
        checkedInToday: false,
        streak: 0,
        reward: 50,
        nextAt: '2026-12-03T16:00:00.000Z',
      });
      expect(checkinState({ day: '2026-12-02', streak: 2, reward: 60 }, now)).toMatchObject({
        checkedInToday: false,
        streak: 2,
        reward: 70,
      });
      expect(checkinState({ day: '2026-12-03', streak: 3, reward: 70 }, now)).toMatchObject({
        checkedInToday: true,
        streak: 3,
        reward: 70,
      });
    });
  });

  describe('watch heartbeat', () => {
    const now = new Date('2026-12-03T06:00:00Z');

    it('awards the first heartbeat', () => {
      expect(evaluateHeartbeat({ now, session: null })).toEqual({ awarded: 1, todayTotal: 1, newDay: true, reason: 'awarded' });
    });

    it('ignores heartbeats less than 50 s after the last accepted one', () => {
      const session = { day: '2026-12-03', todayTotal: 5, lastHeartbeatAt: new Date(now.getTime() - 49_000) };
      expect(evaluateHeartbeat({ now, session })).toMatchObject({ awarded: 0, todayTotal: 5, reason: 'too_soon' });
      const later = { ...session, lastHeartbeatAt: new Date(now.getTime() - 50_000) };
      expect(evaluateHeartbeat({ now, session: later })).toMatchObject({ awarded: 1, todayTotal: 6 });
    });

    it('stops at the daily cap', () => {
      const session = { day: '2026-12-03', todayTotal: WATCH_DAILY_CAP, lastHeartbeatAt: new Date(now.getTime() - 120_000) };
      expect(evaluateHeartbeat({ now, session })).toMatchObject({ awarded: 0, reason: 'daily_cap' });
    });

    it('restarts the total on a new Ulaanbaatar day', () => {
      const session = { day: '2026-12-02', todayTotal: WATCH_DAILY_CAP, lastHeartbeatAt: new Date(now.getTime() - 120_000) };
      expect(evaluateHeartbeat({ now, session })).toEqual({ awarded: 1, todayTotal: 1, newDay: true, reason: 'awarded' });
    });
  });
});
