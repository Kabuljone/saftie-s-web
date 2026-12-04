/**
 * End-to-end tests against a real PostgreSQL database (DATABASE_URL), seeded with
 * `npm run db:seed`. Run: npm run test:e2e
 */
import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';

describe('SAFTAZ API (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.STREAM_SYNC_ENABLED = 'false';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /api/v1/health', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body).toMatchObject({ success: true, data: { status: 'ok', database: 'up' } });
  });

  it('without OAuth credentials: providers are off and the login buttons send users back to /login', async () => {
    // The e2e env has empty GOOGLE_/DISCORD_ client ids (see .env.example).
    const providers = await request(app.getHttpServer()).get('/api/v1/auth/providers').expect(200);
    expect(providers.body.data).toMatchObject({ google: false, discord: false });
    for (const p of ['google', 'discord']) {
      const res = await request(app.getHttpServer()).get(`/api/v1/auth/${p}`).expect(302);
      expect(res.headers.location).toMatch(/\/login\?error=provider_unavailable$/);
    }
  });

  it('GET /api/v1/streamers/saftaz', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/streamers/saftaz').expect(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({ slug: 'saftaz', displayName: 'Saftaz' });
    expect(Array.isArray(res.body.data.socials)).toBe(true);
  });

  it('GET unknown streamer -> 404 envelope', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/streamers/nobody-here').expect(404);
    expect(res.body).toMatchObject({ success: false, data: null });
  });

  it('GET /api/v1/videos is paginated', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/videos?page=1&limit=3').expect(200);
    expect(res.body.data).toHaveLength(3);
    expect(res.body.meta).toMatchObject({ page: 1, limit: 3 });
  });

  it('rejects invalid query params with a validation envelope', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/videos?limit=1000').expect(400);
    expect(res.body).toMatchObject({ success: false, message: 'Validation failed' });
  });

  it('protects admin routes', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/dashboard').expect(401);
  });
});
