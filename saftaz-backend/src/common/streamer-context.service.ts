import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role, Streamer } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from './types';

/**
 * Resolves which streamer a request is about (v1 serves one streamer, but every
 * query is scoped by streamer_id so more streamers can be added later) and checks
 * whether a user may manage that streamer's data.
 */
@Injectable()
export class StreamerContextService {
  private readonly defaultSlug: string;
  private readonly cache = new Map<string, { streamer: Streamer; at: number }>();
  private static readonly TTL_MS = 60_000;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.defaultSlug = config.get<string>('DEFAULT_STREAMER_SLUG') || 'saftaz';
  }

  get defaultStreamerSlug(): string {
    return this.defaultSlug;
  }

  async resolve(slug?: string): Promise<Streamer> {
    const key = (slug || this.defaultSlug).toLowerCase();
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < StreamerContextService.TTL_MS) return hit.streamer;
    const streamer = await this.prisma.streamer.findUnique({ where: { slug: key } });
    if (!streamer) throw new NotFoundException(`Streamer "${key}" not found`);
    this.cache.set(key, { streamer, at: Date.now() });
    return streamer;
  }

  async resolveId(slug?: string): Promise<string> {
    return (await this.resolve(slug)).id;
  }

  invalidate(): void {
    this.cache.clear();
  }

  async canManage(user: AuthUser | undefined, streamerId: string): Promise<boolean> {
    if (!user) return false;
    if (user.role === Role.ADMIN) return true;
    if (user.role !== Role.STREAMER) return false;
    const member = await this.prisma.streamerMember.findUnique({
      where: { userId_streamerId: { userId: user.id, streamerId } },
      select: { id: true },
    });
    return !!member;
  }

  async assertCanManage(user: AuthUser | undefined, streamerId: string): Promise<void> {
    if (!(await this.canManage(user, streamerId))) {
      throw new ForbiddenException('You cannot manage this streamer');
    }
  }
}
