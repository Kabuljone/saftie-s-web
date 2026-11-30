import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { StreamerContextService } from '../common/streamer-context.service';
import { toGameStat, toSocial, toStreamer } from '../common/mappers';
import type { AuthUser } from '../common/types';
import { PutSocialsDto, UpdateStreamerDto } from './dto/streamer.dto';

@Injectable()
export class StreamersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ctx: StreamerContextService,
    private readonly audit: AuditService,
  ) {}

  async getBySlug(slug: string) {
    const streamer = await this.prisma.streamer.findUnique({
      where: { slug: slug.toLowerCase() },
      include: { socials: true },
    });
    if (!streamer) throw new NotFoundException('Streamer not found');
    return toStreamer(streamer);
  }

  async update(id: string, dto: UpdateStreamerDto, user: AuthUser, ip: string | null) {
    await this.ensureExists(id);
    await this.ctx.assertCanManage(user, id);
    const updated = await this.prisma.streamer.update({ where: { id }, data: dto, include: { socials: true } });
    this.ctx.invalidate();
    await this.audit.log({
      actorId: user.id,
      streamerId: id,
      action: 'streamer.update',
      entityType: 'streamer',
      entityId: id,
      metadata: { fields: Object.keys(dto) },
      ip,
    });
    return toStreamer(updated);
  }

  async getSocials(id: string) {
    await this.ensureExists(id);
    const socials = await this.prisma.streamerSocial.findMany({ where: { streamerId: id }, orderBy: { sortOrder: 'asc' } });
    return socials.map(toSocial);
  }

  async putSocials(id: string, dto: PutSocialsDto, user: AuthUser, ip: string | null) {
    await this.ensureExists(id);
    await this.ctx.assertCanManage(user, id);
    const platforms = dto.socials.map((s) => s.platform);
    if (new Set(platforms).size !== platforms.length) throw new BadRequestException('Each platform may appear once');

    const socials = await this.prisma.$transaction(async (tx) => {
      await tx.streamerSocial.deleteMany({ where: { streamerId: id } });
      await tx.streamerSocial.createMany({
        data: dto.socials.map((s, i) => ({ streamerId: id, platform: s.platform, url: s.url, handle: s.handle, sortOrder: i })),
      });
      await this.audit.log(
        { actorId: user.id, streamerId: id, action: 'streamer.socials.replace', entityType: 'streamer', entityId: id, metadata: { platforms }, ip },
        tx,
      );
      return tx.streamerSocial.findMany({ where: { streamerId: id }, orderBy: { sortOrder: 'asc' } });
    });
    return socials.map(toSocial);
  }

  async gameStats(slug: string) {
    const streamer = await this.ctx.resolve(slug);
    const stats = await this.prisma.gameStat.findMany({
      where: { streamerId: streamer.id },
      include: { game: true },
      orderBy: { updatedAt: 'desc' },
    });
    return stats.map(toGameStat);
  }

  private async ensureExists(id: string): Promise<void> {
    const found = await this.prisma.streamer.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new NotFoundException('Streamer not found');
  }
}
