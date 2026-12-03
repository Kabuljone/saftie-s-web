import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, StreamStatus } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  WATCH_DAILY_CAP,
  checkinReward,
  checkinState,
  dateToDay,
  dayToDate,
  evaluateHeartbeat,
  nextStreak,
  ubDay,
} from './earn.util';
import { PointsService } from './points.service';

export const REASON_DAILY_CHECKIN = 'daily_checkin';
export const REASON_WATCH_LIVE = 'watch_live';

interface WatchSessionRow {
  id: string;
  day: Date;
  today_total: number;
  last_heartbeat_at: Date | null;
  transaction_id: string | null;
}

/** Daily check-in and LIVE watch-time points (docs/API_CONTRACT.md "Phase 2 additions"). */
@Injectable()
export class EarnService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly points: PointsService,
  ) {}

  async checkinStatus(userId: string, streamerId: string, now = new Date()) {
    const last = await this.prisma.dailyCheckin.findFirst({
      where: { userId, streamerId },
      orderBy: { day: 'desc' },
    });
    return checkinState(last ? { day: dateToDay(last.day), streak: last.streak, reward: last.reward } : null, now);
  }

  /**
   * Check in for today (Ulaanbaatar day). The check-in row, the balance and the
   * history row are written in one transaction; the unique (user, streamer, day)
   * constraint turns a concurrent second check-in into a 409.
   */
  async checkin(userId: string, streamerId: string, now = new Date()) {
    const today = ubDay(now);
    try {
      return await this.points.transaction(async (tx) => {
        const last = await tx.dailyCheckin.findFirst({ where: { userId, streamerId }, orderBy: { day: 'desc' } });
        if (last && dateToDay(last.day) === today) throw new ConflictException('Already checked in today');
        const streak = nextStreak(last ? { day: dateToDay(last.day), streak: last.streak } : null, today);
        const reward = checkinReward(streak);
        const row = await tx.dailyCheckin.create({
          data: { userId, streamerId, day: dayToDate(today), streak, reward },
        });
        const balance = await this.points.apply(tx, {
          userId,
          streamerId,
          amount: reward,
          reason: REASON_DAILY_CHECKIN,
          refType: 'daily_checkin',
          refId: row.id,
        });
        return { awarded: reward, balance, streak };
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('Already checked in today');
      }
      throw err;
    }
  }

  /**
   * One watch heartbeat (sent every 60 s by the /live page). The viewer's watch_sessions
   * row is locked for the duration, so the 50 s spacing and the 240/day cap hold even
   * with several API instances or concurrent requests.
   */
  async heartbeat(userId: string, streamId: string, now = new Date()) {
    const stream = await this.prisma.stream.findUnique({ where: { id: streamId }, select: { id: true, status: true, streamerId: true } });
    if (!stream) throw new NotFoundException('Stream not found');
    if (stream.status !== StreamStatus.LIVE) throw new ConflictException('This stream is not live');
    const streamerId = stream.streamerId;
    const today = ubDay(now);

    return this.points.transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO watch_sessions (id, user_id, streamer_id, day, today_total, created_at, updated_at)
        VALUES (${randomUUID()}::uuid, ${userId}::uuid, ${streamerId}::uuid, ${today}::date, 0, now(), now())
        ON CONFLICT (user_id, streamer_id) DO NOTHING`;
      const [row] = await tx.$queryRaw<WatchSessionRow[]>`
        SELECT id, day, today_total, last_heartbeat_at, transaction_id
        FROM watch_sessions WHERE user_id = ${userId}::uuid AND streamer_id = ${streamerId}::uuid
        FOR UPDATE`;

      const decision = evaluateHeartbeat({
        now,
        session: { day: dateToDay(row.day), todayTotal: row.today_total, lastHeartbeatAt: row.last_heartbeat_at },
      });

      if (decision.awarded === 0) {
        const balance = await this.points.balance(userId, streamerId, tx);
        return { awarded: 0, balance, todayTotal: decision.todayTotal, dailyCap: WATCH_DAILY_CAP };
      }

      const applied = await this.points.applyDetailed(tx, {
        userId,
        streamerId,
        amount: decision.awarded,
        reason: REASON_WATCH_LIVE,
        refType: 'watch_live',
        refId: stream.id,
        mergeIntoTransactionId: decision.newDay ? undefined : (row.transaction_id ?? undefined),
      });
      await tx.watchSession.update({
        where: { id: row.id },
        data: {
          day: dayToDate(today),
          todayTotal: decision.todayTotal,
          lastHeartbeatAt: now,
          transactionId: applied.transactionId,
          lastStreamId: stream.id,
        },
      });
      return { awarded: decision.awarded, balance: applied.balance, todayTotal: decision.todayTotal, dailyCap: WATCH_DAILY_CAP };
    });
  }
}
