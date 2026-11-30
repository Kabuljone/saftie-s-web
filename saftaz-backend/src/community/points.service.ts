import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService, Tx } from '../prisma/prisma.service';

export interface PointChange {
  userId: string;
  streamerId: string;
  amount: number;
  reason: string;
  refType?: string;
  refId?: string;
}

/**
 * All balance changes go through here and must run inside a Prisma transaction,
 * so the balance row and its point_transactions history can never disagree.
 */
@Injectable()
export class PointsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Apply a point change inside an existing transaction. Returns the new balance. */
  async apply(tx: Tx, change: PointChange): Promise<number> {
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

    await tx.pointTransaction.create({
      data: { userId, streamerId, amount, reason, refType: change.refType, refId: change.refId },
    });
    return balance;
  }

  /** Convenience wrapper that opens its own transaction. */
  async change(change: PointChange): Promise<number> {
    return this.prisma.$transaction((tx) => this.apply(tx, change));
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
}
