import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, IsUrl, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export const VIDEO_CATEGORIES = ['HIGHLIGHT', 'VOD', 'CLIP', 'GUIDE'] as const;
export const VIDEO_PLATFORMS = ['youtube', 'kick', 'twitch', 'other'] as const;

export class VideoQueryDto extends PaginationQueryDto {
  @IsOptional() @IsIn(VIDEO_CATEGORIES) category?: (typeof VIDEO_CATEGORIES)[number];
  @IsOptional() @IsIn(VIDEO_PLATFORMS) platform?: (typeof VIDEO_PLATFORMS)[number];
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsString() @MaxLength(64) streamer?: string;
}

export class CreateVideoDto {
  @IsString() @MaxLength(512) title: string;
  @IsOptional() @IsString() @MaxLength(10000) description?: string;
  @IsUrl({ require_protocol: true }) @MaxLength(1024) videoUrl: string;
  @IsOptional() @IsUrl({ require_protocol: true }) @MaxLength(1024) thumbnailUrl?: string;
  @IsOptional() @IsIn(VIDEO_PLATFORMS) platform?: (typeof VIDEO_PLATFORMS)[number];
  @IsOptional() @IsIn(VIDEO_CATEGORIES) category?: (typeof VIDEO_CATEGORIES)[number];
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) durationSec?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) viewCount?: number;
  @IsOptional() @IsDateString() publishedAt?: string;
  /** Streamer slug (defaults to DEFAULT_STREAMER_SLUG). */
  @IsOptional() @IsString() @MaxLength(64) streamer?: string;
}

export class UpdateVideoDto extends PartialType(CreateVideoDto) {}
