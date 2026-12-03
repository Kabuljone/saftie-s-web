import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';

export const UPLOAD_FOLDERS = ['thumbnails', 'giveaways', 'events', 'avatars'] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

/** Allowed image types and the file extension used for each. */
export const UPLOAD_CONTENT_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
export const UPLOAD_URL_TTL_SECONDS = 300;

const REQUIRED_ENV = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY', 'R2_SECRET_KEY', 'R2_BUCKET_NAME', 'R2_PUBLIC_URL'] as const;

export interface PresignRequest {
  folder: UploadFolder;
  filename: string;
  contentType: string;
  size: number;
}

/**
 * Cloudflare R2 (S3-compatible) — issues short-lived presigned upload URLs.
 * Content-Type and Content-Length are signed into the URL, so R2 rejects an upload
 * of a different type or size than the one that was validated here.
 */
@Injectable()
export class R2StorageService {
  private client: S3Client | null = null;

  constructor(private readonly config: ConfigService) {}

  get enabled(): boolean {
    return REQUIRED_ENV.every((k) => !!this.config.get<string>(k));
  }

  async presignUpload({ folder, contentType, size }: PresignRequest) {
    if (!this.enabled) throw new ServiceUnavailableException('File storage (R2) is not configured');
    const ext = UPLOAD_CONTENT_TYPES[contentType];
    const key = `${folder}/${randomUUID()}.${ext}`;
    const command = new PutObjectCommand({
      Bucket: this.config.get<string>('R2_BUCKET_NAME')!,
      Key: key,
      ContentType: contentType,
      ContentLength: size,
    });
    const uploadUrl = await getSignedUrl(this.s3(), command, {
      expiresIn: UPLOAD_URL_TTL_SECONDS,
      signableHeaders: new Set(['content-type', 'content-length']),
    });
    const publicBase = this.config.get<string>('R2_PUBLIC_URL')!.replace(/\/$/, '');
    return { uploadUrl, publicUrl: `${publicBase}/${key}`, key, expiresIn: UPLOAD_URL_TTL_SECONDS };
  }

  private s3(): S3Client {
    if (!this.client) {
      this.client = new S3Client({
        region: 'auto',
        endpoint: `https://${this.config.get<string>('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId: this.config.get<string>('R2_ACCESS_KEY')!,
          secretAccessKey: this.config.get<string>('R2_SECRET_KEY')!,
        },
      });
    }
    return this.client;
  }
}
