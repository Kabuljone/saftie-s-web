import { Logger } from '@nestjs/common';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { TokenService } from '../auth/token.service';
import { ACCESS_COOKIE } from '../auth/auth.constants';
import type { PublicUser } from '../common/mappers';
import type { CurrentStreamState } from '../streams/streams.service';

function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

/** Allowed browser origins, read at connection time (so values from .env are honoured). */
function allowedOrigins(): string[] {
  return (process.env.FRONTEND_URL || 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

export interface PointsUpdatedEvent {
  balance: number;
  delta: number;
  reason: string;
}

export interface GiveawayDrawnEvent {
  giveawayId: string;
  winners: PublicUser[];
}

/**
 * Socket.IO gateway (namespace `/realtime`, see docs/API_CONTRACT.md "Real-time").
 * Server → client events:
 *   - `stream.status`   CurrentStream                 (broadcast, when LIVE/OFFLINE changes)
 *   - `notification`    Notification                  (to the signed-in user only)
 *   - `points.updated`  { balance, delta, reason }    (to the signed-in user only)
 *   - `giveaway.drawn`  { giveawayId, winners }       (broadcast)
 * Signed-in sockets (cookie `saftaz_at` or `auth.token`) join room `user:<id>`.
 */
@WebSocketGateway({
  namespace: '/realtime',
  cors: {
    origin: (origin: string | undefined, cb: (err: Error | null, allow?: boolean) => void) =>
      cb(null, !origin || allowedOrigins().includes(origin)),
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer() server: Server;

  constructor(private readonly tokens: TokenService) {}

  async handleConnection(client: Socket): Promise<void> {
    const auth = client.handshake.auth as { token?: string } | undefined;
    const token = auth?.token || readCookie(client.handshake.headers.cookie, ACCESS_COOKIE);
    const payload = token ? this.tokens.verifyAccess(token) : null;
    // Private events only for an active (not idle / revoked) session.
    if (payload && (await this.tokens.isActive(payload))) await client.join(`user:${payload.sub}`);
  }

  emitStreamStatus(state: CurrentStreamState): void {
    this.server?.emit('stream.status', state);
  }

  emitPointsUpdated(userId: string, event: PointsUpdatedEvent): void {
    this.emitToUser(userId, 'points.updated', event);
  }

  emitGiveawayDrawn(event: GiveawayDrawnEvent): void {
    this.server?.emit('giveaway.drawn', event);
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    this.server?.to(`user:${userId}`).emit(event, payload);
  }

  get connected(): number {
    try {
      return (this.server as unknown as { sockets?: Map<string, unknown> })?.sockets?.size ?? 0;
    } catch (err) {
      this.logger.debug(String(err));
      return 0;
    }
  }
}
