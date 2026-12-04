import { IsEmail, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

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

// ---- E-mail + password (Phase 4) ----
// Password length limits are checked by PasswordService (PASSWORD_WEAK); MaxLength here only stops huge bodies.

export class SignupDto {
  @IsEmail()
  @MaxLength(320)
  email: string;

  @IsString()
  @MaxLength(256)
  password: string;
}

export class LoginDto extends SignupDto {
  @IsOptional()
  @IsString()
  @MaxLength(512)
  next?: string;
}

export class VerifyOtpDto {
  @IsUUID()
  challengeId: string;

  @Matches(/^\d{6}$/, { message: 'code must be 6 digits' })
  code: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  next?: string;
}

export class ResendOtpDto {
  @IsUUID()
  challengeId: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  @MaxLength(320)
  email: string;
}

export class ResetPasswordDto extends VerifyOtpDto {
  @IsString()
  @MaxLength(256)
  password: string;
}

export class ChangePasswordDto {
  @IsOptional()
  @IsString()
  @MaxLength(256)
  currentPassword?: string;

  @IsString()
  @MaxLength(256)
  newPassword: string;
}
