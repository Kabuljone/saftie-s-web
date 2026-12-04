/**
 * MLBB hero roster: GET /games/mlbb/heroes and POST /games/mlbb/heroes/sync (ADMIN).
 * The outbound fetch to Rone Arena API is mocked — tests never hit the network.
 */
import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Role, User } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { TokenService } from '../src/auth/token.service';
import { HeroImportService } from '../src/games/mlbb/hero-import.service';
import { HERO_SNAPSHOT } from '../src/games/mlbb/hero-mapping';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApp } from '../src/setup-app';

describe('MLBB heroes (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokens: TokenService;
  let importer: HeroImportService;
  const run = Date.now().toString(36);
  const users: User[] = [];

  const http = () => request(app.getHttpServer());
  const bearer = async (u: User) => `Bearer ${(await tokens.issue(u.id, u.role, { method: 'dev' })).accessToken}`;
  const makeUser = async (name: string, role: Role) => {
    const u = await prisma.user.create({ data: { email: `e2e-heroes-${name}-${run}@example.mn`, username: `h${name}${run}`.slice(0, 20), role, onboarded: true } });
    users.push(u);
    return u;
  };

  beforeAll(async () => {
    process.env.STREAM_SYNC_ENABLED = 'false';
    process.env.VIDEO_IMPORT_ENABLED = 'false';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init(); // seeds mlbb_heroes from the snapshot when empty
    prisma = app.get(PrismaService);
    tokens = app.get(TokenService);
    importer = app.get(HeroImportService);
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    // Leave the table with the full snapshot for other suites / local use.
    await importer.write(HERO_SNAPSHOT.heroes);
    await prisma.user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
    await app.close();
  });

  it('returns the full roster with relations, icons and meta', async () => {
    const res = await http().get('/api/v1/games/mlbb/heroes').expect(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(133);
    expect(res.body.meta).toMatchObject({ source: expect.stringContaining('Moonton'), total: res.body.data.length });
    const ling = res.body.data.find((h: { slug: string }) => h.slug === 'ling');
    expect(ling).toMatchObject({ id: 84, name: 'Ling', roles: ['Assassin'], role: 'Assassin', lanes: ['jungle'] });
    expect(ling.iconUrl).toMatch(/^https:\/\/akmweb\.youngjoygame\.com\//);
    expect(ling.counteredBy.length).toBeGreaterThan(0);
    expect(ling.tips).toMatch(/walls/);
  });

  it('filters by role and lane', async () => {
    const res = await http().get('/api/v1/games/mlbb/heroes').query({ role: 'Marksman', lane: 'gold' }).expect(200);
    expect(res.body.data.length).toBeGreaterThan(5);
    for (const h of res.body.data) expect(h.roles).toContain('Marksman');
    await http().get('/api/v1/games/mlbb/heroes').query({ lane: 'top' }).expect(400);
  });

  it('restricts sync to admins', async () => {
    const viewer = await makeUser('v', Role.VIEWER);
    const streamer = await makeUser('s', Role.STREAMER);
    await http().post('/api/v1/games/mlbb/heroes/sync').expect(401);
    await http().post('/api/v1/games/mlbb/heroes/sync').set('Authorization', await bearer(viewer)).expect(403);
    await http().post('/api/v1/games/mlbb/heroes/sync').set('Authorization', await bearer(streamer)).expect(403);
  });

  it('syncs from the (mocked) API as admin and writes an audit log', async () => {
    const admin = await makeUser('a', Role.ADMIN);
    const renamed = HERO_SNAPSHOT.heroes.map((h) => (h.id === 84 ? { ...h, name: 'Ling' } : h));
    jest.spyOn(importer, 'fetchRaw').mockResolvedValue(renamed);
    const res = await http().post('/api/v1/games/mlbb/heroes/sync').set('Authorization', await bearer(admin)).expect(200);
    expect(res.body.data).toEqual({ heroes: HERO_SNAPSHOT.heroes.length, updatedAt: expect.any(String) });
    const log = await prisma.auditLog.findFirst({ where: { actorId: admin.id, action: 'mlbb.heroes.sync' } });
    expect(log).not.toBeNull();
  });

  it('keeps existing data when the source fails or is partial', async () => {
    const admin = await makeUser('b', Role.ADMIN);
    const before = await prisma.mlbbHero.count();

    jest.spyOn(importer, 'fetchRaw').mockResolvedValue(HERO_SNAPSHOT.heroes.slice(0, 40));
    await http().post('/api/v1/games/mlbb/heroes/sync').set('Authorization', await bearer(admin)).expect(503);
    expect(await prisma.mlbbHero.count()).toBe(before);

    jest.spyOn(importer, 'fetchRaw').mockRejectedValue(new Error('ECONNRESET'));
    const res = await http().post('/api/v1/games/mlbb/heroes/sync').set('Authorization', await bearer(admin)).expect(503);
    expect(res.body.success).toBe(false);
    expect(await prisma.mlbbHero.count()).toBe(before);
  });
});
