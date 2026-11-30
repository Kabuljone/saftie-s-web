import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { StreamerContextService } from '../common/streamer-context.service';
import { orderBy, pageArgs, paginate } from '../common/dto/pagination.dto';
import { toVideo } from '../common/mappers';
import type { AuthUser } from '../common/types';
import { CreateVideoDto, UpdateVideoDto, VideoQueryDto } from './dto/video.dto';

const SORTABLE = ['publishedAt', 'viewCount', 'title', 'createdAt'] as const;

/** Detect the platform and a thumbnail from a YouTube URL. */
export function inferVideoMeta(url: string): { platform: 'youtube' | 'twitch' | 'other'; thumbnailUrl: string | null } {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return { platform: 'youtube', thumbnailUrl: `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg` };
  if (/twitch\.tv\//.test(url)) return { platform: 'twitch', thumbnailUrl: null };
  return { platform: 'other', thumbnailUrl: null };
}

@Injectable()
export class VideosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ctx: StreamerContextService,
    private readonly audit: AuditService,
  ) {}

  async list(q: VideoQueryDto) {
    const streamerId = await this.ctx.resolveId(q.streamer);
    const where: Prisma.VideoWhereInput = {
      streamerId,
      ...(q.category ? { category: q.category } : {}),
      ...(q.platform ? { platform: q.platform } : {}),
      ...(q.q
        ? { OR: [{ title: { contains: q.q, mode: 'insensitive' } }, { description: { contains: q.q, mode: 'insensitive' } }] }
        : {}),
    };
    const { skip, take } = pageArgs(q);
    const [items, total] = await Promise.all([
      this.prisma.video.findMany({ where, orderBy: orderBy(q, SORTABLE, { field: 'publishedAt', order: 'desc' }), skip, take }),
      this.prisma.video.count({ where }),
    ]);
    return paginate(items.map(toVideo), total, q);
  }

  async get(id: string) {
    const video = await this.prisma.video.findUnique({ where: { id } });
    if (!video) throw new NotFoundException('Video not found');
    return toVideo(video);
  }

  async create(dto: CreateVideoDto, user: AuthUser, ip: string | null) {
    const { streamer, publishedAt, ...data } = dto;
    const streamerId = await this.ctx.resolveId(streamer);
    await this.ctx.assertCanManage(user, streamerId);
    const inferred = inferVideoMeta(dto.videoUrl);
    const video = await this.prisma.video.create({
      data: {
        ...data,
        streamerId,
        platform: dto.platform ?? inferred.platform,
        thumbnailUrl: dto.thumbnailUrl ?? inferred.thumbnailUrl,
        publishedAt: publishedAt ? new Date(publishedAt) : undefined,
      },
    });
    await this.audit.log({ actorId: user.id, streamerId, action: 'video.create', entityType: 'video', entityId: video.id, ip });
    return toVideo(video);
  }

  async update(id: string, dto: UpdateVideoDto, user: AuthUser, ip: string | null) {
    const existing = await this.prisma.video.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Video not found');
    await this.ctx.assertCanManage(user, existing.streamerId);
    const { streamer: _ignored, publishedAt, ...data } = dto;
    const video = await this.prisma.video.update({
      where: { id },
      data: { ...data, ...(publishedAt ? { publishedAt: new Date(publishedAt) } : {}) },
    });
    await this.audit.log({
      actorId: user.id,
      streamerId: existing.streamerId,
      action: 'video.update',
      entityType: 'video',
      entityId: id,
      metadata: { fields: Object.keys(dto) },
      ip,
    });
    return toVideo(video);
  }

  async remove(id: string, user: AuthUser, ip: string | null) {
    const existing = await this.prisma.video.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Video not found');
    await this.ctx.assertCanManage(user, existing.streamerId);
    await this.prisma.video.delete({ where: { id } });
    await this.audit.log({
      actorId: user.id,
      streamerId: existing.streamerId,
      action: 'video.delete',
      entityType: 'video',
      entityId: id,
      metadata: { title: existing.title },
      ip,
    });
    return { id };
  }
}
