import { importCategory } from './video-import.service';

const feed = (isShort = false) => ({
  videoId: 'abcdefghijk',
  title: 't',
  description: null,
  publishedAt: new Date(),
  thumbnailUrl: 'x',
  viewCount: null,
  isShort,
});

describe('importCategory', () => {
  it('imports regular uploads as VOD', () => {
    expect(importCategory({ feed: feed() })).toBe('VOD');
    expect(importCategory({ feed: feed(), details: { durationSec: 600, viewCount: 1 } })).toBe('VOD');
  });

  it('imports Shorts (link or ≤60 s) as CLIP', () => {
    expect(importCategory({ feed: feed(true) })).toBe('CLIP');
    expect(importCategory({ feed: feed(), details: { durationSec: 59, viewCount: 1 } })).toBe('CLIP');
    expect(importCategory({ feed: feed(), details: { durationSec: 60, viewCount: 1 } })).toBe('CLIP');
  });

  it('does not treat unknown or zero duration as a Short', () => {
    expect(importCategory({ feed: feed(), details: { durationSec: 0, viewCount: 1 } })).toBe('VOD');
    expect(importCategory({ feed: feed(), details: { durationSec: null, viewCount: 1 } })).toBe('VOD');
  });
});
