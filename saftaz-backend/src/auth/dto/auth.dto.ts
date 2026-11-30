import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class RefreshDto {
  /** Optional: refresh token for non-browser clients (browsers use the httpOnly cookie). */
  @IsOptional()
  @IsString()
  @MaxLength(256)
  refreshToken?: string;
}

export class DevLoginDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  username?: string;
}
