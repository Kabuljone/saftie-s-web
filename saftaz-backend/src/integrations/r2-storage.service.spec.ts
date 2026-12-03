import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { R2StorageService, UPLOAD_MAX_BYTES } from './r2-storage.service';
import { PresignUploadDto } from './uploads.controller';

const fullEnv = {
  R2_ACCOUNT_ID: 'acc123',
  R2_ACCESS_KEY: 'AKIDEXAMPLE',
  R2_SECRET_KEY: 'secret',
  R2_BUCKET_NAME: 'saftaz',
  R2_PUBLIC_URL: 'https://cdn.saftaz.mn/',
};

const serviceWith = (env: Record<string, string>) => new R2StorageService(new ConfigService(env));

describe('R2StorageService.presignUpload', () => {
  it('returns 503 unless every R2 variable (incl. R2_PUBLIC_URL) is set', async () => {
    const { R2_PUBLIC_URL: _omit, ...withoutPublic } = fullEnv;
    const req = { folder: 'thumbnails' as const, filename: 'a.png', contentType: 'image/png', size: 1000 };
    await expect(serviceWith(withoutPublic).presignUpload(req)).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(serviceWith({}).presignUpload(req)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('builds the key from folder + uuid + extension of the content type and signs type and length', async () => {
    const res = await serviceWith(fullEnv).presignUpload({
      folder: 'giveaways',
      filename: 'evil.php',
      contentType: 'image/webp',
      size: 12345,
    });
    expect(res.key).toMatch(/^giveaways\/[0-9a-f-]{36}\.webp$/);
    expect(res.publicUrl).toBe(`https://cdn.saftaz.mn/${res.key}`);
    expect(res.expiresIn).toBe(300);
    const url = new URL(res.uploadUrl);
    expect(url.host).toBe('saftaz.acc123.r2.cloudflarestorage.com');
    expect(url.pathname).toBe(`/${res.key}`);
    const signed = url.searchParams.get('X-Amz-SignedHeaders') ?? '';
    expect(signed.split(';')).toEqual(expect.arrayContaining(['content-length', 'content-type', 'host']));
  });
});

describe('PresignUploadDto validation', () => {
  const errorsFor = async (body: Record<string, unknown>) =>
    (await validate(plainToInstance(PresignUploadDto, body))).map((e) => e.property);

  const valid = { folder: 'events', filename: 'poster.jpg', contentType: 'image/jpeg', size: 2048 };

  it('accepts a valid image request', async () => {
    expect(await errorsFor(valid)).toEqual([]);
  });

  it('rejects files over 5 MB, missing size, non-images and unknown folders', async () => {
    expect(await errorsFor({ ...valid, size: UPLOAD_MAX_BYTES + 1 })).toEqual(['size']);
    expect(await errorsFor({ ...valid, size: undefined })).toEqual(['size']);
    expect(await errorsFor({ ...valid, contentType: 'image/svg+xml' })).toEqual(['contentType']);
    expect(await errorsFor({ ...valid, contentType: 'application/pdf' })).toEqual(['contentType']);
    expect(await errorsFor({ ...valid, folder: 'banners' })).toEqual(['folder']);
  });
});
