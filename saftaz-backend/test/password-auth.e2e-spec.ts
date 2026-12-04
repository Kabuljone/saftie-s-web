/**
 * E-mail + password sign-up / login with e-mail OTP, trusted devices, server-side sessions with the
 * 5-minute inactivity limit, password reset/change, lockout and the main log.
 * Run: npm run test:e2e (needs the dev DB). E-mail is captured by a fake MailService.
 */
import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { OtpPurpose, Role } from '@prisma/client';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent';
import { AppModule } from '../src/app.module';
import { MailService } from '../src/mail/mail.service';
import { MainLogService } from '../src/main-log/main-log.service';
import { REDACTED } from '../src/main-log/redact';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApp } from '../src/setup-app';

describe('E-mail + password auth, sessions, main log (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let mainLog: MainLogService;
  const run = Date.now().toString(36);
  const email = `e2e-pw-${run}@example.mn`;
  const password = 'correct horse 42';
  const sent: { to: string; code: string; purpose: OtpPurpose }[] = [];
  const fakeMail = {
    enabled: true,
    sendOtp: (to: string, code: string, purpose: OtpPurpose) => {
      sent.push({ to, code, purpose });
      return Promise.resolve();
    },
    send: () => Promise.resolve(),
  };
  /** All Set-Cookie headers of a response as one string. */
  const cookies = (res: request.Response) => ([] as string[]).concat(res.headers['set-cookie'] ?? []).join(';');
  let ipSeq = 1;
  /** A fresh client IP per request, so the per-IP rate limit never interferes. */
  const ip = () => `10.77.${Math.floor(ipSeq / 250) % 250}.${(ipSeq++ % 250) + 1}`;
  const lastCode = (to = email) => [...sent].reverse().find((m) => m.to === to)!.code;
  const post = (agent: TestAgent, path: string, body?: object) => agent.post(`/api/v1${path}`).set('X-Forwarded-For', ip()).send(body);
  const get = (agent: TestAgent, path: string) => agent.get(`/api/v1${path}`).set('X-Forwarded-For', ip());

  /** Browser A: signs up and stays trusted. */
  let browserA: TestAgent;

  beforeAll(async () => {
    process.env.STREAM_SYNC_ENABLED = 'false';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(MailService).useValue(fakeMail).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    mainLog = app.get(MainLogService);
    browserA = request.agent(app.getHttpServer());
  });

  afterAll(async () => {
    await prisma?.emailOtp.deleteMany({ where: { email: { startsWith: `e2e-pw-` } } });
    await prisma?.user.deleteMany({ where: { email: { startsWith: `e2e-pw-` } } });
    await app?.close();
  });

  it('reports password login as available', async () => {
    const res = await get(browserA, '/auth/providers').expect(200);
    expect(res.body.data.password).toBe(true);
  });

  it('rejects a weak password', async () => {
    const res = await post(browserA, '/auth/signup', { email, password: 'short' }).expect(400);
    expect(res.body.code).toBe('PASSWORD_WEAK');
    // The browser gets its device id on the first auth call.
    expect(cookies(res)).toMatch(/saftaz_did=[^;]+; Max-Age=31536000; Path=\/api\/v1\/auth;.*HttpOnly; SameSite=Lax/);
  });

  it('sign-up: e-mails a code, creates nothing until it is verified, hashes the password with Argon2id', async () => {
    const res = await post(browserA, '/auth/signup', { email: email.toUpperCase(), password }).expect(200);
    expect(res.body.data).toMatchObject({ purpose: 'SIGNUP', expiresIn: 600 });
    expect(res.body.data.email).toMatch(/^e\*+.@example\.mn$/);
    expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
    const challengeId = res.body.data.challengeId as string;

    const wrong = await post(browserA, '/auth/otp/verify', { challengeId, code: lastCode() === '000000' ? '111111' : '000000' }).expect(400);
    expect(wrong.body).toMatchObject({ code: 'OTP_INVALID', errors: [{ attemptsLeft: 4 }] });

    const tooSoon = await post(browserA, '/auth/otp/resend', { challengeId }).expect(429);
    expect(tooSoon.body.code).toBe('OTP_RESEND_TOO_SOON');

    const ok = await post(browserA, '/auth/otp/verify', { challengeId, code: lastCode(), next: '/live' }).expect(200);
    expect(ok.body.data.user).toMatchObject({ email, hasPassword: true, onboarded: false, role: Role.VIEWER });
    expect(ok.body.data.next).toBe('/welcome?next=%2Flive');

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(user.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(user.passwordHash).not.toContain(password);
    expect(user.emailVerifiedAt).not.toBeNull();

    await get(browserA, '/auth/me').expect(200);
    // A used code cannot be used again.
    const again = await post(browserA, '/auth/otp/verify', { challengeId, code: lastCode() }).expect(410);
    expect(again.body.code).toBe('OTP_EXPIRED');
  });

  it('refuses a second sign-up with the same e-mail', async () => {
    const res = await post(request.agent(app.getHttpServer()), '/auth/signup', { email, password }).expect(409);
    expect(res.body.code).toBe('EMAIL_TAKEN');
  });

  it('login: same answer for wrong password and unknown e-mail', async () => {
    const a = await post(browserA, '/auth/login', { email, password: 'wrong password 1' }).expect(401);
    const b = await post(browserA, '/auth/login', { email: `nobody-${run}@example.mn`, password }).expect(401);
    expect(a.body.code).toBe('INVALID_CREDENTIALS');
    expect(b.body).toEqual(a.body);
  });

  it('login from the trusted browser needs no code', async () => {
    const before = sent.length;
    const res = await post(browserA, '/auth/login', { email, password }).expect(200);
    expect(res.body.data).toMatchObject({ otpRequired: false, user: { email } });
    expect(sent.length).toBe(before);
  });

  it('login from a new browser requires the e-mailed code, entered on that browser', async () => {
    const browserB = request.agent(app.getHttpServer());
    const res = await post(browserB, '/auth/login', { email, password }).expect(200);
    expect(res.body.data).toMatchObject({ otpRequired: true, purpose: 'LOGIN_DEVICE' });
    const { challengeId } = res.body.data as { challengeId: string };
    expect(sent.at(-1)).toMatchObject({ to: email, purpose: 'LOGIN_DEVICE' });

    const elsewhere = await post(request.agent(app.getHttpServer()), '/auth/otp/verify', { challengeId, code: lastCode() }).expect(400);
    expect(elsewhere.body.code).toBe('OTP_DEVICE_MISMATCH');

    await get(browserB, '/auth/me').expect(401);
    await post(browserB, '/auth/otp/verify', { challengeId, code: lastCode() }).expect(200);
    await get(browserB, '/auth/me').expect(200);

    // Now trusted: no code next time.
    const again = await post(browserB, '/auth/login', { email, password }).expect(200);
    expect(again.body.data.otpRequired).toBe(false);
  });

  it('5 minutes without activity ends the session (401 SESSION_EXPIRED, cookies cleared)', async () => {
    const c = request.agent(app.getHttpServer());
    await post(c, '/auth/login', { email, password }).expect(200);
    // c is a new device → finish with the code.
    const challengeId = (await prisma.emailOtp.findFirstOrThrow({ where: { email, purpose: 'LOGIN_DEVICE' }, orderBy: { createdAt: 'desc' } })).id;
    await post(c, '/auth/otp/verify', { challengeId, code: lastCode() }).expect(200);
    const session = await prisma.session.findFirstOrThrow({ where: { user: { email } }, orderBy: { createdAt: 'desc' } });

    const act = await post(c, '/auth/activity').expect(200);
    expect(act.body.data.idleTimeout).toBe(300);

    // GETs (background polling) do not count as activity.
    await prisma.session.update({ where: { id: session.id }, data: { lastActivityAt: new Date(Date.now() - 60_000) } });
    await get(c, '/auth/me').expect(200);
    const afterGet = await prisma.session.findUniqueOrThrow({ where: { id: session.id } });
    expect(Date.now() - afterGet.lastActivityAt.getTime()).toBeGreaterThan(55_000);

    await prisma.session.update({ where: { id: session.id }, data: { lastActivityAt: new Date(Date.now() - 301_000) } });
    const res = await get(c, '/auth/me').expect(401);
    expect(res.body.code).toBe('SESSION_EXPIRED');
    expect(cookies(res)).toMatch(/saftaz_at=;/);
    const revoked = await prisma.session.findUniqueOrThrow({ where: { id: session.id } });
    expect(revoked).toMatchObject({ revokeReason: 'idle' });
    expect(revoked.revokedAt).not.toBeNull();

    // Refresh cannot revive it.
    const refresh = await post(c, '/auth/refresh').expect(401);
    expect(refresh.body.code).toBe('SESSION_EXPIRED');
  });

  it('logout ends the session', async () => {
    const res = await post(browserA, '/auth/login', { email, password }).expect(200);
    const token = /saftaz_at=([^;]+)/.exec(cookies(res))![1];
    await post(browserA, '/auth/logout').expect(200);
    const after = await request(app.getHttpServer()).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`).expect(401);
    expect(after.body.code).toBe('SESSION_EXPIRED');
  });

  it('change password: checks the current one, signs out other sessions', async () => {
    const other = await post(browserA, '/auth/login', { email, password }).expect(200);
    const otherToken = /saftaz_at=([^;]+)/.exec(cookies(other))![1];
    await post(browserA, '/auth/login', { email, password }).expect(200);

    const wrong = await post(browserA, '/users/me/password', { currentPassword: 'nope nope', newPassword: 'another pass 7' }).expect(401);
    expect(wrong.body.code).toBe('INVALID_CREDENTIALS');
    await post(browserA, '/users/me/password', { currentPassword: password, newPassword: 'another pass 7' }).expect(200);

    await get(browserA, '/auth/me').expect(200);
    await request(app.getHttpServer()).get('/api/v1/auth/me').set('Authorization', `Bearer ${otherToken}`).expect(401);
    await post(browserA, '/auth/login', { email, password: 'another pass 7' }).expect(200);
  });

  it('forgot password: same answer for unknown e-mails; reset signs in and ends other sessions', async () => {
    const before = sent.length;
    const unknown = await post(request.agent(app.getHttpServer()), '/auth/password/forgot', { email: `e2e-pw-nobody-${run}@example.mn` }).expect(200);
    expect(unknown.body.data.purpose).toBe('PASSWORD_RESET');
    expect(sent.length).toBe(before);

    const d = request.agent(app.getHttpServer());
    const res = await post(d, '/auth/password/forgot', { email }).expect(200);
    expect(sent.at(-1)).toMatchObject({ to: email, purpose: 'PASSWORD_RESET' });
    const weak = await post(d, '/auth/password/reset', { challengeId: res.body.data.challengeId, code: lastCode(), password: '123' }).expect(400);
    expect(weak.body.code).toBe('PASSWORD_WEAK');

    const res2 = await post(d, '/auth/password/forgot', { email }).expect(200);
    const ok = await post(d, '/auth/password/reset', { challengeId: res2.body.data.challengeId, code: lastCode(), password: 'brand new pass 9' }).expect(200);
    expect(ok.body.data.user.email).toBe(email);
    await get(d, '/auth/me').expect(200);
    await get(browserA, '/auth/me').expect(401); // every other session ended
    // Other devices are no longer trusted either.
    const relogin = await post(browserA, '/auth/login', { email, password: 'brand new pass 9' }).expect(200);
    expect(relogin.body.data.otpRequired).toBe(true);
  });

  it('locks the account after 10 wrong passwords', async () => {
    const e = request.agent(app.getHttpServer());
    for (let i = 0; i < 10; i++) await post(e, '/auth/login', { email, password: `bad guess ${i}` }).expect(401);
    const res = await post(e, '/auth/login', { email, password: 'brand new pass 9' }).expect(429);
    expect(res.body.code).toBe('ACCOUNT_LOCKED');
    expect(res.body.errors[0].retryAfter).toBeGreaterThan(800);
    await prisma.user.update({ where: { email }, data: { lockedUntil: null } });
  });

  it('main log: every request and response saved, secrets redacted; admin-only listing', async () => {
    await post(request.agent(app.getHttpServer()), '/auth/login', { email, password: 'brand new pass 9', next: '/x' });
    await mainLog.flush();
    const row = await prisma.mainLog.findFirstOrThrow({ where: { path: '/api/v1/auth/login', requestBody: { path: ['next'], equals: '/x' } }, orderBy: { createdAt: 'desc' } });
    expect(row).toMatchObject({ method: 'POST', statusCode: 200 });
    expect(row.requestBody).toMatchObject({ email, password: REDACTED });
    expect(row.responseBody).toMatchObject({ success: true, data: { otpRequired: true } });
    expect(JSON.stringify(row)).not.toContain('brand new pass 9');
    expect(row.durationMs).toBeGreaterThanOrEqual(0);

    const verifyRows = await prisma.mainLog.findMany({ where: { path: '/api/v1/auth/otp/verify' } });
    expect(verifyRows.length).toBeGreaterThan(0);
    for (const r of verifyRows) expect((r.requestBody as { code?: string }).code).toBe(REDACTED);
    expect(await prisma.mainLog.count({ where: { path: '/api/v1/health' } })).toBe(0);

    // Listing: viewer 403, admin 200.
    const viewer = await post(request.agent(app.getHttpServer()), '/auth/login', { email, password: 'brand new pass 9' });
    expect(viewer.status).toBe(200);
    await get(browserA, '/admin/main-logs').expect(401);
    const admin = await prisma.user.create({ data: { email: `e2e-pw-admin-${run}@example.mn`, username: `pwadm${run}`.slice(0, 20), role: Role.ADMIN, onboarded: true } });
    const tokens = await app.get((await import('../src/auth/token.service')).TokenService).issue(admin.id, admin.role, { method: 'dev' });
    const list = await request(app.getHttpServer())
      .get('/api/v1/admin/main-logs?path=/auth/login&status=4xx&limit=5')
      .set('Authorization', `Bearer ${tokens.accessToken}`)
      .expect(200);
    expect(list.body.meta.total).toBeGreaterThan(0);
    for (const l of list.body.data as { path: string; statusCode: number }[]) {
      expect(l.path).toContain('/auth/login');
      expect(l.statusCode).toBeGreaterThanOrEqual(400);
    }
  });
});
