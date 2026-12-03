import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiCookieAuth, ApiOperation, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsString, Max, MaxLength, Min } from 'class-validator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import {
  R2StorageService,
  UPLOAD_CONTENT_TYPES,
  UPLOAD_FOLDERS,
  UPLOAD_MAX_BYTES,
  type UploadFolder,
} from './r2-storage.service';

export class PresignUploadDto {
  @ApiProperty({ enum: UPLOAD_FOLDERS })
  @IsIn(UPLOAD_FOLDERS)
  folder: UploadFolder;

  @ApiProperty({ example: 'thumbnail.png' })
  @IsString()
  @MaxLength(255)
  filename: string;

  @ApiProperty({ enum: Object.keys(UPLOAD_CONTENT_TYPES) })
  @IsIn(Object.keys(UPLOAD_CONTENT_TYPES), { message: 'contentType must be image/jpeg, image/png, image/webp or image/gif' })
  contentType: string;

  @ApiProperty({ description: 'File size in bytes (max 5 MB)', example: 204800 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(UPLOAD_MAX_BYTES, { message: 'File is larger than 5 MB' })
  size: number;
}

@ApiTags('uploads')
@Controller('uploads')
export class UploadsController {
  constructor(private readonly storage: R2StorageService) {}

  @Post('presign')
  @HttpCode(201)
  @Roles(Role.STREAMER, Role.ADMIN)
  @ApiBearerAuth()
  @ApiCookieAuth('saftaz_at')
  @ApiOperation({
    summary: 'Create a presigned R2 upload URL',
    description:
      'PUT the file to uploadUrl with exactly the same Content-Type (and size), then save publicUrl on the entity. ' +
      'Images only (jpeg/png/webp/gif), max 5 MB.',
  })
  @ApiResponse({ status: 503, description: 'R2 is not configured' })
  @ResponseMessage('Upload URL created')
  presign(@Body() dto: PresignUploadDto) {
    return this.storage.presignUpload(dto);
  }
}
