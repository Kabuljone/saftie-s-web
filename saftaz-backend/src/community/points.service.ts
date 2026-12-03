import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { PointsUpdatedEvent, RealtimeGateway } from '../notifications/realtime.gateway';

export interface PointChange {
  userId: string;
  streamerId: string;
  amount: number;
  reason: string;
  refType?: string;
  refId?: string;
  /**
   * Add the amount to this existing point transaction instead of creating a new row
   * (used for the single daily `watch_live` row). Must belong to the same user/streamer.
   */
  mergeIntoTransactionId?: string;
}

export interface AppliedChange {
  balance: number;
  transactionId: string;
}

interface PendingEvent extends PointsUpdatedEvent {
  userId: string;
}

/**
 * All balance changes go through here and must run inside a Prisma transaction,
 * so the balance row and its point_transactions history can never disagree.
 *
 * Use `transaction()` to open the transaction: `points.updated` socket events for the
 * changes made inside it are sent only after it commits (never for rolled-back changes).
 */
@Injectable()
export class PointsService {
  private readonly pending = new WeakMap<object, PendingEvent[]>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  /** Run `fn` in a Prisma transaction and emit `points.updated` events after commit. */
  async transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    let txRef: Tx | undefined;
    const result = await this.prisma.$transaction(
      async (tx) => {
        txRef = tx;
        return fn(tx);
      },
      // Concurrent requests for the same viewer wait on row locks / unique indexes;
      // give them more room than Prisma's 2 s / 5 s defaults before failing.
      { maxWait: 10_000, timeout: 15_000 },
    );
    const events = txRef ? this.pending.get(txRef) : undefined;
    if (txRef) this.pending.delete(txRef);
    events?.forEach(({ userId, ...event }) => this.realtime.emitPointsUpdated(userId, event));
    return result;
  }

  /** Apply a point change inside an existing transaction. Returns the new balance. */
  async apply(tx: Tx, change: PointChange): Promise<number> {
    return (await this.applyDetailed(tx, change)).balance;
  }

  /** Like `apply`, but also returns the id of the point transaction row written. */
  async applyDetailed(tx: Tx, change: PointChange): Promise<AppliedChange> {
    const { userId, streamerId, amount, reason } = change;
    if (!Number.isInteger(amount) || amount === 0) throw new BadRequestException('Amount must be a non-zero integer');

    let balance: number;
    if (amount > 0) {
      const row = await tx.point.upsert({
        where: { userId_streamerId: { userId, streamerId } },
        create: { userId, streamerId, balance: amount },
        update: { balance: { increment: amount } },
      });
      balance = row.balance;
    } else {
      // Conditional decrement is atomic: it only succeeds if the balance is high enough.
      const updated = await tx.point.updateMany({
        where: { userId, streamerId, balance: { gte: -amount } },
        data: { balance: { decrement: -amount } },
      });
      if (updated.count !== 1) throw new BadRequestException('Not enough points');
      const row = await tx.point.findUniqueOrThrow({ where: { userId_streamerId: { userId, streamerId } } });
      balance = row.balance;
    }

    let transactionId: string;
    const merged = change.mergeIntoTransactionId
      ? await tx.pointTransaction.updateMany({
          where: { id: change.mergeIntoTransactionId, userId, streamerId },
          data: { amount: { increment: amount } },
        })
      : null;
    if (merged && merged.count === 1) {
      transactionId = change.mergeIntoTransactionId!;
    } else {
      const created = await tx.pointTransaction.create({
        data: { userId, streamerId, amount, reason, refType: change.refType, refId: change.refId },
      });
      transactionId = created.id;
    }

    this.queue(tx, { userId, balance, delta: amount, reason });
    return { balance, transactionId };
  }

  /** Convenience wrapper that opens its own transaction. */
  async change(change: PointChange): Promise<number> {
    return this.transaction((tx) => this.apply(tx, change));
  }

  async balance(userId: string, streamerId: string, tx?: Tx): Promise<number> {
    const row = await (tx ?? this.prisma).point.findUnique({ where: { userId_streamerId: { userId, streamerId } } });
    return row?.balance ?? 0;
  }

  async summary(userId: string, streamerId: string) {
    const [point, transactions] = await Promise.all([
      this.prisma.point.findUnique({ where: { userId_streamerId: { userId, streamerId } } }),
      this.prisma.pointTransaction.findMany({
        where: { userId, streamerId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);
    return {
      balance: point?.balance ?? 0,
      transactions: transactions.map((t) => ({
        id: t.id,
        amount: t.amount,
        reason: t.reason,
        createdAt: t.createdAt.toISOString(),
      })),
    };
  }

  private queue(tx: Tx, event: PendingEvent): void {
    const list = this.pending.get(tx);
    if (list) list.push(event);
    else this.pending.set(tx, [event]);
  }
}
