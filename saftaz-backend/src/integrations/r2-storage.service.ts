import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';

/** Cloudflare R2 (S3-compatible) — issues short-lived presigned upload URLs. */
@Injectable()
export class R2StorageService {
  private client: S3Client | null = null;

  constructor(private readonly config: ConfigService) {}

  get enabled(): boolean {
    return ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY', 'R2_SECRET_KEY', 'R2_BUCKET_NAME'].every((k) => !!this.config.get(k));
  }

  async presignUpload(folder: string, filename: string, contentType: string) {
    if (!this.enabled) throw new ServiceUnavailableException('File storage (R2) is not configured');
    const ext = filename.includes('.') ? filename.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '') : 'bin';
    const key = `${folder}/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${ext}`;
    const command = new PutObjectCommand({
      Bucket: this.config.get<string>('R2_BUCKET_NAME')!,
      Key: key,
      ContentType: contentType,
    });
    const uploadUrl = await getSignedUrl(this.s3(), command, { expiresIn: 300 });
    const publicBase = this.config.get<string>('R2_PUBLIC_URL');
    return { key, uploadUrl, publicUrl: publicBase ? `${publicBase.replace(/\/$/, '')}/${key}` : null, expiresIn: 300 };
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
