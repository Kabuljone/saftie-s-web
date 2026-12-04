/**
 * Phase 3 (production launch) against the real database (seeded):
 * sign-up/onboarding, account deletion, channels, stats, game stats, YouTube video import.
 * Run: npm run test:e2e
 */
import 'dotenv/config';
import { readFileSync } from 'fs';
import { join } from 'path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Role, User } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { TokenService } from '../src/auth/token.service';
import { parseYouTubeFeed } from '../src/integrations/youtube-feed';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApp } from '../src/setup-app';
import { VideoImportService } from '../src/videos/video-import.service';

describe('Production launch features (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokens: TokenService;
  let streamerId: string;
  const run = Date.now().toString(36);
  const createdUserIds: string[] = [];

  const http = () => request(app.getHttpServer());
  const bearer = async (u: User) => `Bearer ${(await tokens.issue(u.id, u.role, { method: 'dev' })).accessToken}`;
  const makeUser = async (name: string, data: Partial<User> = {}) => {
    const u = await prisma.user.create({
      data: { email: `e2e-launch-${name}-${run}@example.mn`, username: `l${name}${run}`.slice(0, 20), onboarded: true, ...data },
    });
    createdUserIds.push(u.id);
    return u;
  };

  beforeAll(async () => {
    process.env.STREAM_SYNC_ENABLED = 'false';
    process.env.VIDEO_IMPORT_ENABLED = 'false';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    tokens = app.get(TokenService);
    streamerId = (await prisma.streamer.findUniqueOrThrow({ where: { slug: 'saftaz' } })).id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    await app.close();
  });

  describe('sign-up / onboarding', () => {
    let viewer: User;
    let auth: string;

    beforeAll(async () => {
      // What an OAuth first login creates: onboarded=false with a suggested username.
      viewer = await makeUser('new', { onboarded: false, username: `suggest_${run}`.slice(0, 20) });
      auth = await bearer(viewer);
    });

    it('reports username availability', async () => {
      const check = async (username: string) =>
        (await http().get('/api/v1/users/username-available').query({ username }).expect(200)).body.data;
      expect(await check('saftaz')).toEqual({ available: false, reason: 'reserved' });
      expect(await check('ab')).toEqual({ available: false, reason: 'invalid' });
      expect(await check('BATAA_MLBB')).toEqual({ available: false, reason: 'taken' });
      expect(await check(`free_${run}`.slice(0, 20))).toEqual({ available: true });
    });

    it('shows onboarded=false on /auth/me', async () => {
      const me = await http().get('/api/v1/auth/me').set('Authorization', auth).expect(200);
      expect(me.body.data.onboarded).toBe(false);
    });

    it('blocks earning points until sign-up is finished', async () => {
      const res = await http().post('/api/v1/community/checkin').set('Authorization', auth).expect(403);
      expect(res.body).toMatchObject({ success: false, code: 'ONBOARDING_REQUIRED' });
    });

    it('rejects taken, reserved and invalid names and unaccepted terms', async () => {
      const onboard = (body: object) => http().post('/api/v1/users/me/onboard').set('Authorization', auth).send(body);
      expect((await onboard({ username: 'BATAA_MLBB', acceptTerms: true }).expect(409)).body.code).toBe('USERNAME_TAKEN');
      expect((await onboard({ username: 'Admin', acceptTerms: true }).expect(409)).body.code).toBe('USERNAME_RESERVED');
      expect((await onboard({ username: 'no spaces allowed', acceptTerms: true }).expect(400)).body.code).toBe('USERNAME_INVALID');
      await onboard({ username: `ok_${run}`.slice(0, 20), acceptTerms: false }).expect(400);
    });

    it('finishes sign-up, grants the welcome bonus once, then allows check-in', async () => {
      const username = `Done_${run}`.slice(0, 20);
      const res = await http().post('/api/v1/users/me/onboard').set('Authorization', auth).send({ username, acceptTerms: true }).expect(200);
      expect(res.body.data).toMatchObject({ username, onboarded: true });
      const row = await prisma.user.findUniqueOrThrow({ where: { id: viewer.id } });
      expect(row.termsAcceptedAt).not.toBeNull();

      await http().post('/api/v1/users/me/onboard').set('Authorization', auth).send({ username, acceptTerms: true }).expect(409);
      const pts = await http().get('/api/v1/community/points').set('Authorization', auth).expect(200);
      expect(pts.body.data.balance).toBe(100);
      await http().post('/api/v1/community/checkin').set('Authorization', auth).expect(200);
    });

    it('changes the username with the same rules (case-insensitive uniqueness)', async () => {
      const to = `renamed_${run}`.slice(0, 20);
      const ok = await http().patch('/api/v1/users/me').set('Authorization', auth).send({ username: to }).expect(200);
      expect(ok.body.data.username).toBe(to);
      await http().patch('/api/v1/users/me').set('Authorization', auth).send({ username: 'Bataa_Mlbb' }).expect(409);
      // Re-casing your own name is allowed.
      await http().patch('/api/v1/users/me').set('Authorization', auth).send({ username: to.toUpperCase() }).expect(200);
    });
  });

  describe('account deletion', () => {
    it('deletes and anonymises a viewer, ending the session', async () => {
      const u = await makeUser('del');
      const auth = await bearer(u);
      await prisma.notification.create({ data: { userId: u.id, title: 'x' } });
      await http().delete('/api/v1/users/me').set('Authorization', auth).expect(204);
      await http().get('/api/v1/auth/me').set('Authorization', auth).expect(401);
      const row = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
      expect(row.deletedAt).not.toBeNull();
      expect(row.email).toMatch(/@deleted\.saftaz\.invalid$/);
      expect(row.username).toMatch(/^deleted_/);
      expect(await prisma.notification.count({ where: { userId: u.id } })).toBe(0);
      expect(await prisma.refreshToken.count({ where: { userId: u.id } })).toBe(0);
    });

    it('refuses to delete the last admin', async () => {
      const a = await makeUser('adma', { role: Role.ADMIN });
      const b = await makeUser('admb', { role: Role.ADMIN });
      // Temporarily suspend every other admin so a and b are the only active ones.
      const others = await prisma.user.findMany({
        where: { role: Role.ADMIN, deletedAt: null, isBanned: false, id: { notIn: [a.id, b.id] } },
        select: { id: true },
      });
      const otherIds = others.map((o) => o.id);
      const authA = await bearer(a);
      const authB = await bearer(b);
      await prisma.user.updateMany({ where: { id: { in: otherIds } }, data: { isBanned: true } });
      try {
        await http().delete('/api/v1/users/me').set('Authorization', authA).expect(204);
        const res = await http().delete('/api/v1/users/me').set('Authorization', authB).expect(409);
        expect(res.body.code).toBe('LAST_ADMIN');
      } finally {
        await prisma.user.updateMany({ where: { id: { in: otherIds } }, data: { isBanned: false } });
      }
    });
  });

  describe('streamer channels, stats and game stats', () => {
    let admin: User;
    let viewer: User;
    let original: { youtubeChannelId: string | null; youtubeHandle: string | null; kickSlug: string | null };
    let originalMlbb: { id: string; topHeroes: unknown; rank: string | null } | null;

    beforeAll(async () => {
      admin = await makeUser('chadm', { role: Role.ADMIN });
      viewer = await makeUser('chview');
      const s = await prisma.streamer.findUniqueOrThrow({ where: { id: streamerId } });
      original = { youtubeChannelId: s.youtubeChannelId, youtubeHandle: s.youtubeHandle, kickSlug: s.kickSlug };
      const mlbb = await prisma.game.findUniqueOrThrow({ where: { slug: 'mlbb' } });
      originalMlbb = await prisma.gameStat.findUnique({
        where: { streamerId_gameId: { streamerId, gameId: mlbb.id } },
        select: { id: true, topHeroes: true, rank: true },
      });
    });

    afterAll(async () => {
      await prisma.streamer.update({ where: { id: streamerId }, data: original });
      if (originalMlbb) {
        await prisma.gameStat.update({
          where: { id: originalMlbb.id },
          data: { topHeroes: originalMlbb.topHeroes as object, rank: originalMlbb.rank },
        });
      }
    });

    it('only streamers/admins can link channels; input is validated', async () => {
      await http().put(`/api/v1/streamers/${streamerId}/channels`).set('Authorization', await bearer(viewer)).send({ kickSlug: 'x1' }).expect(403);
      const auth = await bearer(admin);
      await http().put(`/api/v1/streamers/${streamerId}/channels`).set('Authorization', auth).send({ youtubeChannelId: 'not-a-channel' }).expect(400);
      const res = await http()
        .put(`/api/v1/streamers/${streamerId}/channels`)
        .set('Authorization', auth)
        .send({ kickSlug: 'SaftazE2E', youtubeChannelId: 'UCq893wRYZjtutVgpcAN0EKg' })
        .expect(200);
      expect(res.body.data.channels).toEqual({ youtubeChannelId: 'UCq893wRYZjtutVgpcAN0EKg', youtubeHandle: original.youtubeHandle, kickSlug: 'saftaze2e' });
      const profile = await http().get('/api/v1/streamers/saftaz').expect(200);
      expect(profile.body.data.channels.kickSlug).toBe('saftaze2e');
      const audit = await prisma.auditLog.findFirst({ where: { actorId: admin.id, action: 'streamer.channels.update' } });
      expect(audit).not.toBeNull();
    });

    it('returns stats with the contract shape', async () => {
      const res = await http().get('/api/v1/streamers/saftaz/stats').expect(200);
      const s = res.body.data;
      expect(Object.keys(s).sort()).toEqual(
        ['communityMembers', 'hoursStreamed', 'kickFollowers', 'updatedAt', 'youtubeSubscribers', 'youtubeVideos', 'youtubeViews'].sort(),
      );
      expect(typeof s.hoursStreamed).toBe('number');
      expect(s.hoursStreamed).toBeGreaterThanOrEqual(0);
      expect(s.communityMembers).toBeGreaterThan(0);
      expect(s.kickFollowers).toBeNull();
    });

    it('current stream state includes Kick', async () => {
      const res = await http().get('/api/v1/streams/current').expect(200);
      expect(Object.keys(res.body.data.platforms).sort()).toEqual(['kick', 'twitch', 'youtube']);
    });

    it('updates game stats with top heroes', async () => {
      const auth = await bearer(admin);
      await http()
        .put(`/api/v1/streamers/${streamerId}/game-stats`)
        .set('Authorization', auth)
        .send({ items: [{ gameSlug: 'no-such-game', rank: 'x' }] })
        .expect(400);
      const res = await http()
        .put(`/api/v1/streamers/${streamerId}/game-stats`)
        .set('Authorization', auth)
        .send({ items: [{ gameSlug: 'mlbb', rank: 'Mythical Immortal', topHeroes: [{ name: 'Ling', matches: 900, winRate: 72.5 }, { name: 'Fanny' }] }] })
        .expect(200);
      const mlbb = res.body.data.find((g: { game: { slug: string } }) => g.game.slug === 'mlbb');
      expect(mlbb.rank).toBe('Mythical Immortal');
      expect(mlbb.topHeroes).toEqual([
        { name: 'Ling', matches: 900, winRate: 72.5 },
        { name: 'Fanny', matches: null, winRate: null },
      ]);
      await http().put(`/api/v1/streamers/${streamerId}/game-stats`).set('Authorization', await bearer(viewer)).send({ items: [{ gameSlug: 'mlbb' }] }).expect(403);
    });
  });

  describe('YouTube video import', () => {
    const fixture = readFileSync(join(__dirname, 'fixtures/youtube-feed.xml'), 'utf8');
    const ids = parseYouTubeFeed(fixture).map((v) => v.videoId);

    beforeAll(async () => {
      await prisma.video.deleteMany({ where: { streamerId, externalId: { in: ids } } });
    });
    afterAll(async () => {
      await prisma.video.deleteMany({ where: { streamerId, externalId: { in: ids } } });
    });

    it('imports new uploads once and never overwrites admin edits', async () => {
      const importer = app.get(VideoImportService);
      const streamer = { ...(await prisma.streamer.findUniqueOrThrow({ where: { id: streamerId } })), youtubeChannelId: 'UCq893wRYZjtutVgpcAN0EKg' };
      const feed = parseYouTubeFeed(fixture);

      const first = await importer.importStreamer(streamer, async () => feed);
      expect(first).toMatchObject({ status: 'ok', fetched: 3, created: 3 });
      const again = await importer.importStreamer(streamer, async () => feed);
      expect(again).toMatchObject({ created: 0, updated: 0 });

      const video = await prisma.video.findFirstOrThrow({ where: { streamerId, externalId: ids[0] } });
      expect(video).toMatchObject({
        platform: 'youtube',
        videoUrl: `https://www.youtube.com/watch?v=${ids[0]}`,
        thumbnailUrl: `https://i.ytimg.com/vi/${ids[0]}/hqdefault.jpg`,
        category: 'VOD',
        viewCount: 1825,
        editedByAdmin: false,
      });

      const admin = await makeUser('vidadm', { role: Role.ADMIN });
      await http()
        .patch(`/api/v1/videos/${video.id}`)
        .set('Authorization', await bearer(admin))
        .send({ title: 'Admin title', category: 'HIGHLIGHT' })
        .expect(200);

      const newer = feed.map((v) => ({ ...v, viewCount: (v.viewCount ?? 0) + 1000, title: `${v.title} (renamed)` }));
      const third = await importer.importStreamer(streamer, async () => newer);
      expect(third).toMatchObject({ created: 0, updated: 3 });
      const edited = await prisma.video.findUniqueOrThrow({ where: { id: video.id } });
      expect(edited).toMatchObject({ title: 'Admin title', category: 'HIGHLIGHT', viewCount: 2825, editedByAdmin: true });
      const untouched = await prisma.video.findFirstOrThrow({ where: { streamerId, externalId: ids[1] } });
      expect(untouched.title).toMatch(/\(renamed\)$/);
    });

    it('POST /videos/sync is for streamers/admins only', async () => {
      const viewer = await makeUser('vidview');
      await http().post('/api/v1/videos/sync').set('Authorization', await bearer(viewer)).expect(403);
    });
  });
});
