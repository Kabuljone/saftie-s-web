import { Logger } from '@nestjs/common';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { TokenService } from '../auth/token.service';
import { ACCESS_COOKIE } from '../auth/auth.constants';

function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

/**
 * Socket.IO gateway (namespace `/realtime`).
 * Server → client events:
 *   - `stream.status`  { streamerId, live, platform, title }   (broadcast)
 *   - `notification`   Notification                             (to the signed-in user only)
 */
@WebSocketGateway({
  namespace: '/realtime',
  cors: { origin: (process.env.FRONTEND_URL || 'http://localhost:3000').split(','), credentials: true },
})
export class RealtimeGateway implements OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer() server: Server;

  constructor(private readonly tokens: TokenService) {}

  handleConnection(client: Socket): void {
    const auth = client.handshake.auth as { token?: string } | undefined;
    const token = auth?.token || readCookie(client.handshake.headers.cookie, ACCESS_COOKIE);
    const payload = token ? this.tokens.verifyAccess(token) : null;
    if (payload) void client.join(`user:${payload.sub}`);
  }

  emitStreamStatus(payload: { streamerId: string; live: boolean; platform: string | null; title: string | null }): void {
    this.server?.emit('stream.status', payload);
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
