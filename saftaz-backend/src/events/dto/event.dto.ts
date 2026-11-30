import { PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsDateString, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class EventQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  upcoming?: boolean;

  @IsOptional() @IsString() @MaxLength(64) streamer?: string;
}

export class CreateEventDto {
  @IsString() @MaxLength(255) title: string;
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsDateString() startAt: string;
  @IsOptional() @IsDateString() endAt?: string;
  @IsOptional() @IsString() @MaxLength(255) location?: string;
  @IsOptional() @IsUrl({ require_protocol: true }) @MaxLength(1024) imageUrl?: string;
  @IsOptional() @IsString() @MaxLength(64) streamer?: string;
}

export class UpdateEventDto extends PartialType(CreateEventDto) {}
