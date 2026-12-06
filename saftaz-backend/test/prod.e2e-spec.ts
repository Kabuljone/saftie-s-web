/**
 * Boots the real app with NODE_ENV=production and checks the production safety rails.
 * The AppModule is imported only after the environment is set, because ConfigModule
 * reads and validates the environment when the module is first loaded.
 */
import 'dotenv/config';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

describe('Production mode (e2e)', () => {
  let app: INestApplication;
  const saved = { ...process.env };

  beforeAll(async () => {
    Object.assign(process.env, {
      NODE_ENV: 'production',
      DEV_LOGIN_ENABLED: 'false',
      COOKIE_DOMAIN: '.saftaz.test',
      FRONTEND_URL: 'https://saftaz.test',
      STREAM_SYNC_ENABLED: 'false',
      VIDEO_IMPORT_ENABLED: 'false',
      TRUST_PROXY: '1',
      // Production requires a strong secret; use a test-only one when the local/CI value is shorter.
      JWT_SECRET:
        (process.env.JWT_SECRET ?? '').length >= 32
          ? process.env.JWT_SECRET
          : 'prod-e2e-test-only-jwt-secret-0123456789abcdef',
      ENCRYPTION_KEY: process.env.ENCRYPTION_KEY || 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=',
    });
    const { AppModule } = await import('../src/app.module');
    const { setupApp } = await import('../src/setup-app');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    process.env = saved;
  });

  it('dev-login does not exist', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/dev-login')
      .send({ email: 'admin@saftaz.mn', username: 'x' })
      .expect(404);
  });

  it('sends HSTS and only allows the website origin', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').set('Origin', 'https://saftaz.test').expect(200);
    expect(res.headers['strict-transport-security']).toContain('max-age=31536000');
    expect(res.headers['access-control-allow-origin']).toBe('https://saftaz.test');
    const evil = await request(app.getHttpServer()).get('/api/v1/health').set('Origin', 'https://evil.example').expect(200);
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  });
});
