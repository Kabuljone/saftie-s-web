import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const SOCIAL_PLATFORMS = ['youtube', 'kick', 'twitch', 'facebook', 'instagram', 'tiktok', 'discord'] as const;
export type SocialPlatformValue = (typeof SOCIAL_PLATFORMS)[number];

export class UpdateStreamerDto {
  @IsOptional() @IsString() @MaxLength(128) displayName?: string;
  @IsOptional() @IsString() @MaxLength(5000) bio?: string;
  @IsOptional() @IsUrl({ require_protocol: true }) @MaxLength(1024) avatarUrl?: string;
  @IsOptional() @IsUrl({ require_protocol: true }) @MaxLength(1024) bannerUrl?: string;
  /** YouTube channel id (UC…) used by the live-status scheduler. */
  @IsOptional() @IsString() @MaxLength(64) youtubeChannelId?: string;
  /** Twitch login name used by the live-status scheduler. */
  @IsOptional() @IsString() @MaxLength(64) twitchLogin?: string;
}

export class SocialLinkDto {
  @IsIn(SOCIAL_PLATFORMS) platform: SocialPlatformValue;
  @IsUrl({ require_protocol: true }) @MaxLength(1024) url: string;
  @IsString() @MaxLength(128) handle: string;
}

export class PutSocialsDto {
  @IsArray()
  @ArrayMaxSize(SOCIAL_PLATFORMS.length)
  @ValidateNested({ each: true })
  @Type(() => SocialLinkDto)
  socials: SocialLinkDto[];
}

export const YOUTUBE_CHANNEL_ID_RE = /^UC[A-Za-z0-9_-]{22}$/;
export const YOUTUBE_HANDLE_RE = /^@?[A-Za-z0-9._-]{3,30}$/;
export const KICK_SLUG_RE = /^[A-Za-z0-9_-]{2,25}$/;

/** PUT /streamers/:id/channels — omit a field to keep it, send null to unlink it. */
export class PutChannelsDto {
  @ApiPropertyOptional({ nullable: true, example: 'UCq893wRYZjtutVgpcAN0EKg' })
  @IsOptional()
  @Matches(YOUTUBE_CHANNEL_ID_RE, { message: 'youtubeChannelId must look like UC… (24 characters)' })
  youtubeChannelId?: string | null;

  @ApiPropertyOptional({ nullable: true, example: '@saftaz', description: 'Resolved to a channel id when YOUTUBE_API_KEY is set' })
  @IsOptional()
  @Matches(YOUTUBE_HANDLE_RE, { message: 'youtubeHandle must be a YouTube handle such as @saftaz' })
  youtubeHandle?: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'saftaz' })
  @IsOptional()
  @Matches(KICK_SLUG_RE, { message: 'kickSlug must be a Kick channel name (2–25 letters, digits, _ or -)' })
  kickSlug?: string | null;
}

export class TopHeroDto {
  @IsString() @MaxLength(40) name: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) matches?: number | null;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(100) winRate?: number | null;
}

export class GameStatItemDto {
  @IsString() @MaxLength(64) gameSlug: string;
  @IsOptional() @IsString() @MaxLength(64) rank?: string | null;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(100) winRate?: number | null;
  @IsOptional() @IsString() @MaxLength(64) mainRole?: string | null;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) matches?: number | null;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => TopHeroDto) topHeroes?: TopHeroDto[];
}

/** PUT /streamers/:id/game-stats — upserts the listed games; games not listed are left unchanged. */
export class PutGameStatsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => GameStatItemDto)
  items: GameStatItemDto[];
}
