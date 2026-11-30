import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsString, IsUrl, MaxLength, ValidateNested } from 'class-validator';

export const SOCIAL_PLATFORMS = ['youtube', 'twitch', 'facebook', 'instagram', 'tiktok', 'discord'] as const;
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
