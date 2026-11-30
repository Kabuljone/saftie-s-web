import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export const ROLES = ['VIEWER', 'STREAMER', 'ADMIN'] as const;
export type RoleValue = (typeof ROLES)[number];

export class AdminUsersQueryDto extends PaginationQueryDto {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsIn(ROLES) role?: RoleValue;
}

export class UpdateRoleDto {
  @IsIn(ROLES) role: RoleValue;
}

export class AuditLogQueryDto extends PaginationQueryDto {
  @IsOptional() @IsString() @MaxLength(128) action?: string;
  @IsOptional() @IsUUID() actorId?: string;
}

export class AnalyticsQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(365) days?: number = 30;
}
