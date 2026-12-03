/**
 * Daily check-in and LIVE watch points against the real database (seeded).
 * Run: npm run test:e2e
 */
import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { StreamStatus } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { EarnService } from '../src/community/earn.service';
import { WATCH_DAILY_CAP, addDays, dayToDate, ubDay } from '../src/community/earn.util';
import { RealtimeGateway } from '../src/notifications/realtime.gateway';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApp } from '../src/setup-app';

describe('Earning points (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let streamerId: string;
  let liveStreamId: string;
  let offlineStreamId: string;
  const run = Date.now().toString(36);
  const emails: string[] = [];

  const login = async (name: string) => {
    const email = `e2e-earn-${name}-${run}@example.mn`;
    emails.push(email);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/dev-login')
      .send({ email, username: `e2e_${name}_${run}`.slice(0, 32) })
      .expect(200);
    return { token: res.body.data.accessToken as string, userId: res.body.data.user.id as string };
  };

  beforeAll(async () => {
    process.env.STREAM_SYNC_ENABLED = 'false';
    process.env.DEV_LOGIN_ENABLED = 'true';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    streamerId = (await prisma.streamer.findUniqueOrThrow({ where: { slug: 'saftaz' } })).id;
    const live = await prisma.stream.create({
      data: { streamerId, platform: 'youtube', externalId: `e2e-earn-live-${run}`, title: 'E2E live', status: StreamStatus.LIVE, startedAt: new Date() },
    });
    const offline = await prisma.stream.create({
      data: { streamerId, platform: 'twitch', externalId: `e2e-earn-off-${run}`, title: 'E2E offline', status: StreamStatus.OFFLINE },
    });
    liveStreamId = live.id;
    offlineStreamId = offline.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await prisma.stream.deleteMany({ where: { id: { in: [liveStreamId, offlineStreamId] } } });
    await app.close();
  });

  describe('daily check-in', () => {
    it('requires login', async () => {
      await request(app.getHttpServer()).post('/api/v1/community/checkin').expect(401);
    });

    it('awards once per day: 200, then 409', async () => {
      const { token, userId } = await login('a');
      const emit = jest.spyOn(app.get(RealtimeGateway), 'emitPointsUpdated');

      let res = await request(app.getHttpServer()).get('/api/v1/community/checkin').auth(token, { type: 'bearer' }).expect(200);
      expect(res.body.data).toMatchObject({ checkedInToday: false, streak: 0, reward: 50 });

      res = await request(app.getHttpServer()).post('/api/v1/community/checkin').auth(token, { type: 'bearer' }).expect(200);
      expect(res.body.data).toEqual({ awarded: 50, balance: 150, streak: 1 }); // 100 welcome + 50
      expect(emit).toHaveBeenCalledWith(userId, { balance: 150, delta: 50, reason: 'daily_checkin' });

      res = await request(app.getHttpServer()).post('/api/v1/community/checkin').auth(token, { type: 'bearer' }).expect(409);
      expect(res.body).toMatchObject({ success: false, message: 'Already checked in today' });

      res = await request(app.getHttpServer()).get('/api/v1/community/checkin').auth(token, { type: 'bearer' }).expect(200);
      expect(res.body.data).toMatchObject({ checkedInToday: true, streak: 1, reward: 50 });
      emit.mockRestore();
    });

    it('continues a streak from yesterday', async () => {
      const { token, userId } = await login('b');
      await prisma.dailyCheckin.create({
        data: { userId, streamerId, day: dayToDate(addDays(ubDay(new Date()), -1)), streak: 3, reward: 70 },
      });
      const res = await request(app.getHttpServer()).post('/api/v1/community/checkin').auth(token, { type: 'bearer' }).expect(200);
      expect(res.body.data).toMatchObject({ awarded: 80, streak: 4 });
    });

    it('lets only one of two simultaneous check-ins through', async () => {
      const { token, userId } = await login('c');
      const post = () => request(app.getHttpServer()).post('/api/v1/community/checkin').auth(token, { type: 'bearer' });
      const statuses = (await Promise.all([post(), post()])).map((r) => r.status).sort();
      expect(statuses).toEqual([200, 409]);
      expect(await prisma.dailyCheckin.count({ where: { userId } })).toBe(1);
      expect(await prisma.pointTransaction.count({ where: { userId, reason: 'daily_checkin' } })).toBe(1);
    });
  });

  describe('watch heartbeat', () => {
    it('awards a point, ignores a too-soon heartbeat, rejects offline and unknown streams', async () => {
      const { token, userId } = await login('d');
      const emit = jest.spyOn(app.get(RealtimeGateway), 'emitPointsUpdated');
      const beat = (streamId: string) =>
        request(app.getHttpServer()).post('/api/v1/community/watch/heartbeat').auth(token, { type: 'bearer' }).send({ streamId });

      let res = await beat(liveStreamId).expect(200);
      expect(res.body.data).toEqual({ awarded: 1, balance: 101, todayTotal: 1, dailyCap: WATCH_DAILY_CAP });
      expect(emit).toHaveBeenCalledWith(userId, { balance: 101, delta: 1, reason: 'watch_live' });

      res = await beat(liveStreamId).expect(200);
      expect(res.body.data).toEqual({ awarded: 0, balance: 101, todayTotal: 1, dailyCap: WATCH_DAILY_CAP });

      await beat(offlineStreamId).expect(409);
      await beat('00000000-0000-4000-8000-000000000000').expect(404);
      await beat('not-a-uuid').expect(400);
      emit.mockRestore();
    });

    it('keeps one growing watch_live row per day and stops at the daily cap', async () => {
      const { userId } = await login('e');
      const earn = app.get(EarnService);
      const t0 = new Date();

      const first = await earn.heartbeat(userId, liveStreamId, t0);
      expect(first).toMatchObject({ awarded: 1, todayTotal: 1 });
      const second = await earn.heartbeat(userId, liveStreamId, new Date(t0.getTime() + 60_000));
      expect(second).toMatchObject({ awarded: 1, todayTotal: 2, balance: 102 });

      const rows = await prisma.pointTransaction.findMany({ where: { userId, reason: 'watch_live' } });
      expect(rows).toHaveLength(1);
      expect(rows[0].amount).toBe(2);

      // Jump to one point below the cap.
      await prisma.watchSession.update({
        where: { userId_streamerId: { userId, streamerId } },
        data: { todayTotal: WATCH_DAILY_CAP - 1 },
      });
      const atCap = await earn.heartbeat(userId, liveStreamId, new Date(t0.getTime() + 120_000));
      expect(atCap).toMatchObject({ awarded: 1, todayTotal: WATCH_DAILY_CAP });
      const over = await earn.heartbeat(userId, liveStreamId, new Date(t0.getTime() + 180_000));
      expect(over).toMatchObject({ awarded: 0, todayTotal: WATCH_DAILY_CAP });
      expect(await prisma.pointTransaction.count({ where: { userId, reason: 'watch_live' } })).toBe(1);
    });
  });
});
