import { IsDateString, IsIn, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class StreamerQueryDto {
  /** Streamer slug (defaults to DEFAULT_STREAMER_SLUG). */
  @IsOptional() @IsString() @MaxLength(64) streamer?: string;
}

export class StreamHistoryQueryDto extends PaginationQueryDto {
  @IsOptional() @IsString() @MaxLength(64) streamer?: string;
  @IsOptional() @IsIn(['youtube', 'kick', 'twitch']) platform?: 'youtube' | 'kick' | 'twitch';
}

export class CreateScheduledStreamDto {
  @IsIn(['youtube', 'kick', 'twitch']) platform: 'youtube' | 'kick' | 'twitch';
  @IsString() @MaxLength(512) title: string;
  @IsDateString() scheduledAt: string;
  @IsOptional() @IsString() @MaxLength(128) gameName?: string;
  @IsOptional() @IsUrl({ require_protocol: true }) thumbnailUrl?: string;
  @IsOptional() @IsString() @MaxLength(64) streamer?: string;
}
