import { Stream } from '@prisma/client';
import { buildCurrentState } from './streams.service';

const base = (over: Partial<Stream>): Stream => ({
  id: 'id',
  streamerId: 's',
  platform: 'youtube',
  externalId: null,
  title: 't',
  status: 'OFFLINE',
  viewerCount: 0,
  thumbnailUrl: null,
  gameName: null,
  startedAt: null,
  endedAt: null,
  scheduledAt: null,
  lastCheckedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...over,
});

describe('buildCurrentState', () => {
  it('reports offline with latest streams per platform', () => {
    const yt = base({ id: 'yt', platform: 'youtube' });
    const state = buildCurrentState([], { youtube: yt });
    expect(state.live).toBe(false);
    expect(state.stream).toBeNull();
    expect(state.platforms.youtube?.id).toBe('yt');
    expect(state.platforms.twitch).toBeNull();
  });

  it('features the live stream with the most viewers', () => {
    const yt = base({ id: 'yt', platform: 'youtube', status: 'LIVE', viewerCount: 50 });
    const tw = base({ id: 'tw', platform: 'twitch', status: 'LIVE', viewerCount: 120 });
    const state = buildCurrentState([yt, tw], {});
    expect(state.live).toBe(true);
    expect(state.stream?.id).toBe('tw');
    expect(state.platforms).toMatchObject({ youtube: { id: 'yt' }, twitch: { id: 'tw' } });
  });
});
