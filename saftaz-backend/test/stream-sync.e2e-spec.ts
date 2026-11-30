/**
 * Live-status scheduler against the real database, with YouTube/Twitch mocked.
 */
import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { LiveCheck } from '../src/integrations/live-status.types';
import { TwitchClient } from '../src/integrations/twitch.client';
import { YouTubeClient } from '../src/integrations/youtube.client';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApp } from '../src/setup-app';
import { StreamSyncService } from '../src/streams/stream-sync.service';

describe('Stream sync scheduler (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let ytLive: LiveCheck = { status: 'offline' };
  const externalId = `e2e-live-${Date.now()}`;

  beforeAll(async () => {
    process.env.STREAM_SYNC_ENABLED = 'false';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(YouTubeClient)
      .useValue({ enabled: true, checkChannel: async () => ({ live: ytLive, scheduled: [] }) })
      .overrideProvider(TwitchClient)
      .useValue({ enabled: false, checkUser: async () => ({ status: 'skipped', reason: 'test' }) })
      .compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.streamer.update({ where: { slug: 'saftaz' }, data: { youtubeChannelId: 'UC_e2e_test' } });
  });

  afterAll(async () => {
    await prisma.stream.deleteMany({ where: { externalId } });
    await prisma.streamer.update({ where: { slug: 'saftaz' }, data: { youtubeChannelId: null } });
    await app.close();
  });

  it('marks the streamer LIVE, then OFFLINE when the broadcast ends', async () => {
    const sync = app.get(StreamSyncService);

    ytLive = {
      status: 'live',
      externalId,
      title: 'Mobile Legends Ranked',
      viewerCount: 321,
      thumbnailUrl: null,
      gameName: 'Mobile Legends: Bang Bang',
      startedAt: new Date(),
    };
    await sync.syncAll();
    let res = await request(app.getHttpServer()).get('/api/v1/streams/current').expect(200);
    expect(res.body.data.live).toBe(true);
    expect(res.body.data.stream).toMatchObject({ platform: 'youtube', status: 'LIVE', viewerCount: 321, externalId });

    ytLive = { status: 'offline' };
    await sync.syncAll();
    res = await request(app.getHttpServer()).get('/api/v1/streams/current').expect(200);
    expect(res.body.data.live).toBe(false);
    const row = await prisma.stream.findFirstOrThrow({ where: { externalId } });
    expect(row.status).toBe('OFFLINE');
    expect(row.endedAt).not.toBeNull();
  });
});
