import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService, Tx } from '../prisma/prisma.service';

export interface AuditEntry {
  actorId?: string | null;
  streamerId?: string | null;
  action: string;
  entityType?: string;
  entityId?: string;
  metadata?: Prisma.InputJsonValue;
  ip?: string | null;
}

/** Writes rows into `audit_logs` for privileged mutations. Never throws. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(entry: AuditEntry, tx?: Tx): Promise<void> {
    try {
      await (tx ?? this.prisma).auditLog.create({
        data: {
          actorId: entry.actorId ?? null,
          streamerId: entry.streamerId ?? null,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId,
          metadata: entry.metadata,
          ip: entry.ip ?? null,
        },
      });
    } catch (err) {
      if (tx) throw err;
      this.logger.warn(`Failed to write audit log ${entry.action}: ${(err as Error).message}`);
    }
  }
}
