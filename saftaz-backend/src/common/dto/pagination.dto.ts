import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  sort?: string;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc';
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** Marker class: the response interceptor puts `items` in `data` and `meta` alongside. */
export class Paginated<T> {
  constructor(
    public readonly items: T[],
    public readonly meta: PageMeta,
  ) {}
}

export function pageArgs(q: PaginationQueryDto): { skip: number; take: number; page: number; limit: number } {
  const page = q.page ?? 1;
  const limit = q.limit ?? 20;
  return { skip: (page - 1) * limit, take: limit, page, limit };
}

export function paginate<T>(items: T[], total: number, q: PaginationQueryDto): Paginated<T> {
  const { page, limit } = pageArgs(q);
  return new Paginated(items, { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
}

/**
 * Build a Prisma `orderBy` from user input, only allowing whitelisted fields.
 */
export function orderBy(
  q: PaginationQueryDto,
  allowed: readonly string[],
  fallback: { field: string; order: 'asc' | 'desc' },
): Record<string, 'asc' | 'desc'> {
  const field = q.sort && allowed.includes(q.sort) ? q.sort : fallback.field;
  const order = q.order ?? (field === fallback.field ? fallback.order : 'desc');
  return { [field]: order };
}

/** Non-paginated data with extra envelope metadata (e.g. data source / last update). */
export class WithMeta<T> {
  constructor(
    public readonly data: T,
    public readonly meta: Record<string, unknown>,
  ) {}
}
