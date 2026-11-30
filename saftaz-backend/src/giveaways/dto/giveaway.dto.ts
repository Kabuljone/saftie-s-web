import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, IsUrl, Max, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export const GIVEAWAY_STATUSES = ['DRAFT', 'OPEN', 'CLOSED', 'DRAWN'] as const;
export type GiveawayStatusValue = (typeof GIVEAWAY_STATUSES)[number];

export class GiveawayQueryDto extends PaginationQueryDto {
  @IsOptional() @IsIn(GIVEAWAY_STATUSES) status?: GiveawayStatusValue;
  @IsOptional() @IsString() @MaxLength(64) streamer?: string;
}

export class CreateGiveawayDto {
  @IsString() @MaxLength(255) title: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsString() @MaxLength(255) prize: string;
  @IsOptional() @IsUrl({ require_protocol: true }) @MaxLength(1024) imageUrl?: string;
  /** Only DRAFT, OPEN or CLOSED can be set directly; DRAWN is reached via /draw. */
  @IsOptional() @IsIn(['DRAFT', 'OPEN', 'CLOSED']) status?: 'DRAFT' | 'OPEN' | 'CLOSED';
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(1_000_000) costPoints?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) winnerCount?: number;
  @IsOptional() @IsDateString() startsAt?: string;
  @IsOptional() @IsDateString() endsAt?: string;
  @IsOptional() @IsString() @MaxLength(64) streamer?: string;
}

export class UpdateGiveawayDto extends PartialType(CreateGiveawayDto) {}
