import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Prisma, Role } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { PaginationQueryDto, pageArgs, paginate } from '../common/dto/pagination.dto';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';

export class MainLogQueryDto extends PaginationQueryDto {
  @IsOptional() @IsIn(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) method?: string;
  /** Exact status (401) or a class (4xx / 5xx). */
  @IsOptional() @Matches(/^[1-5](\d\d|xx)$/) status?: string;
  @IsOptional() @IsString() @MaxLength(200) path?: string;
  @IsOptional() @IsUUID() userId?: string;
  @IsOptional() @Type(() => String) @IsDateString() from?: string;
  @IsOptional() @Type(() => String) @IsDateString() to?: string;
}

@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/main-logs')
export class MainLogController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ResponseMessage('Main log')
  @ApiOperation({ summary: 'Every API request and response (secrets redacted), newest first' })
  async list(@Query() q: MainLogQueryDto) {
    const status = q.status
      ? q.status.endsWith('xx')
        ? { gte: Number(q.status[0]) * 100, lt: Number(q.status[0]) * 100 + 100 }
        : Number(q.status)
      : undefined;
    const where: Prisma.MainLogWhereInput = {
      ...(q.method ? { method: q.method } : {}),
      ...(status !== undefined ? { statusCode: status } : {}),
      ...(q.path ? { path: { contains: q.path, mode: 'insensitive' } } : {}),
      ...(q.userId ? { userId: q.userId } : {}),
      ...(q.from || q.to ? { createdAt: { ...(q.from ? { gte: new Date(q.from) } : {}), ...(q.to ? { lte: new Date(q.to) } : {}) } } : {}),
    };
    const { skip, take } = pageArgs(q);
    const [items, total] = await Promise.all([
      this.prisma.mainLog.findMany({
        where,
        orderBy: { createdAt: q.order ?? 'desc' },
        skip,
        take,
        include: { user: { select: { username: true } } },
      }),
      this.prisma.mainLog.count({ where }),
    ]);
    return paginate(
      items.map(({ user, ...l }) => ({ ...l, username: user?.username ?? null, createdAt: l.createdAt.toISOString(), updatedAt: undefined })),
      total,
      q,
    );
  }
}
