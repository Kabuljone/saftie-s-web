import { ConfigService } from '@nestjs/config';
import { KickClient, parseKickChannel } from './kick.client';

describe('parseKickChannel', () => {
  it('reads a live channel', () => {
    const check = parseKickChannel('saftaz', {
      data: [
        {
          slug: 'saftaz',
          stream_title: '  Ranked grind  ',
          category: { name: 'Mobile Legends: Bang Bang' },
          stream: { is_live: true, viewer_count: 321, start_time: '2026-12-03T12:00:00Z', thumbnail: 'https://img/k.jpg' },
        },
      ],
    });
    expect(check).toEqual({
      status: 'live',
      externalId: 'saftaz:2026-12-03T12:00:00.000Z',
      title: 'Ranked grind',
      viewerCount: 321,
      thumbnailUrl: 'https://img/k.jpg',
      gameName: 'Mobile Legends: Bang Bang',
      startedAt: new Date('2026-12-03T12:00:00Z'),
    });
  });

  it.each([
    ['is_live false', { data: [{ slug: 'saftaz', stream: { is_live: false } }] }],
    ['no stream object', { data: [{ slug: 'saftaz' }] }],
    ['null stream', { data: [{ slug: 'saftaz', stream: null }] }],
    ['empty data', { data: [] }],
    ['no body', null],
  ])('treats %s as offline', (_label, body) => {
    expect(parseKickChannel('saftaz', body as never)).toEqual({ status: 'offline' });
  });

  it('falls back to a stable id and default title when fields are missing', () => {
    const check = parseKickChannel('SafTaz', { data: [{ slug: 'saftaz', stream: { is_live: true } }] });
    expect(check).toMatchObject({ status: 'live', externalId: 'saftaz:live', title: 'LIVE', viewerCount: 0, startedAt: null });
  });
});

describe('KickClient', () => {
  const config = (vals: Record<string, string>) => ({ get: (k: string) => vals[k] }) as unknown as ConfigService;
  const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
  const liveBody = { data: [{ slug: 'saftaz', stream: { is_live: true, viewer_count: 5, start_time: '2026-12-03T12:00:00Z' } }] };
  let fetchMock: jest.Mock;

  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it('skips when credentials are missing', async () => {
    const client = new KickClient(config({}));
    await expect(client.checkChannel('saftaz')).resolves.toEqual({ status: 'skipped', reason: expect.any(String) });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requests an app token once and caches it', async () => {
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (url.startsWith('https://id.kick.com/oauth/token')) {
        expect(String(init?.body)).toContain('grant_type=client_credentials');
        return Promise.resolve(json({ access_token: 'tok-1', expires_in: 3600, token_type: 'Bearer' }));
      }
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer tok-1');
      expect(url).toBe('https://api.kick.com/public/v1/channels?slug=saftaz');
      return Promise.resolve(json(liveBody));
    });
    const client = new KickClient(config({ KICK_CLIENT_ID: 'id', KICK_CLIENT_SECRET: 'secret' }));
    expect((await client.checkChannel('saftaz')).status).toBe('live');
    expect((await client.checkChannel('saftaz')).status).toBe('live');
    const tokenCalls = fetchMock.mock.calls.filter(([u]) => String(u).includes('id.kick.com')).length;
    expect(tokenCalls).toBe(1);
  });

  it('refreshes the token once on 401', async () => {
    let tokens = 0;
    let apiCalls = 0;
    fetchMock.mockImplementation((url: string) => {
      if (url.includes('id.kick.com')) return Promise.resolve(json({ access_token: `tok-${++tokens}`, expires_in: 3600 }));
      apiCalls += 1;
      return Promise.resolve(apiCalls === 1 ? json({ message: 'Unauthorized' }, 401) : json(liveBody));
    });
    const client = new KickClient(config({ KICK_CLIENT_ID: 'id', KICK_CLIENT_SECRET: 'secret' }));
    expect((await client.checkChannel('saftaz')).status).toBe('live');
    expect(tokens).toBe(2);
  });

  it('backs off after 429 (honouring Retry-After) and reports skipped', async () => {
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(url.includes('id.kick.com') ? json({ access_token: 't', expires_in: 3600 }) : json({}, 429, { 'Retry-After': '120' })),
    );
    const client = new KickClient(config({ KICK_CLIENT_ID: 'id', KICK_CLIENT_SECRET: 'secret' }));
    expect((await client.checkChannel('saftaz')).status).toBe('skipped');
    const calls = fetchMock.mock.calls.length;
    expect((await client.checkChannel('saftaz', Date.now() + 60_000)).status).toBe('skipped');
    expect(fetchMock.mock.calls.length).toBe(calls); // no request while backing off
    fetchMock.mockImplementation(() => Promise.resolve(json(liveBody)));
    expect((await client.checkChannel('saftaz', Date.now() + 121_000)).status).toBe('live');
  });
});
