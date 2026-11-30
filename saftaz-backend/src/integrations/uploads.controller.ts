import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { IsIn, IsString, Matches, MaxLength } from 'class-validator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { R2StorageService } from './r2-storage.service';

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'];

export class PresignUploadDto {
  @IsIn(['avatars', 'banners', 'thumbnails', 'giveaways', 'events']) folder: string;
  @IsString() @MaxLength(255) filename: string;
  @IsString() @Matches(/^image\//) @IsIn(ALLOWED_TYPES) contentType: string;
}

@ApiTags('uploads')
@Controller('uploads')
export class UploadsController {
  constructor(private readonly storage: R2StorageService) {}

  @Post('presign')
  @Roles(Role.STREAMER, Role.ADMIN)
  @ResponseMessage('Upload URL created')
  presign(@Body() dto: PresignUploadDto) {
    return this.storage.presignUpload(dto.folder, dto.filename, dto.contentType);
  }
}
