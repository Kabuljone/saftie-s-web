import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Equals, IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class OnboardDto {
  @ApiProperty({ example: 'bataa_mlbb', description: '3–20 characters: A–Z a–z 0–9 _ .' })
  @IsString()
  @MaxLength(32)
  username: string;

  @ApiProperty({ example: true, description: 'Must be true: the viewer accepts the Terms and Privacy Policy' })
  @IsBoolean()
  @Equals(true, { message: 'You must accept the terms to continue' })
  acceptTerms: boolean;
}

export class UpdateMeDto {
  @ApiPropertyOptional({ example: 'bataa_mlbb' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  username?: string;
}

export class UsernameQueryDto {
  @ApiProperty({ example: 'bataa_mlbb' })
  @IsString()
  @MaxLength(32)
  username: string;
}
