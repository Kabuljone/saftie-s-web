import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { PaginationQueryDto, pageArgs, paginate } from '../common/dto/pagination.dto';
import { toNotification } from '../common/mappers';
import { RealtimeGateway } from './realtime.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async list(userId: string, q: PaginationQueryDto & { unread?: boolean }) {
    const where = { userId, ...(q.unread ? { isRead: false } : {}) };
    const { skip, take } = pageArgs(q);
    const [items, total] = await Promise.all([
      this.prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
      this.prisma.notification.count({ where }),
    ]);
    return paginate(items.map(toNotification), total, q);
  }

  async markRead(userId: string, id: string) {
    const n = await this.prisma.notification.findUnique({ where: { id } });
    if (!n) throw new NotFoundException('Notification not found');
    if (n.userId !== userId) throw new ForbiddenException();
    return toNotification(await this.prisma.notification.update({ where: { id }, data: { isRead: true } }));
  }

  /** Create notifications (optionally inside a transaction) and push them over Socket.IO afterwards. */
  async notifyMany(users: string[], title: string, body: string | null, tx?: Tx) {
    const db = tx ?? this.prisma;
    const created = await Promise.all(users.map((userId) => db.notification.create({ data: { userId, title, body } })));
    const push = () => created.forEach((n) => this.realtime.emitToUser(n.userId, 'notification', toNotification(n)));
    if (tx) setImmediate(push);
    else push();
    return created;
  }
}
