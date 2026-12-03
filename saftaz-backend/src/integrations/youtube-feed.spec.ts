import { readFileSync } from 'fs';
import { join } from 'path';
import { parseIsoDuration, parseYouTubeFeed } from './youtube-feed';

describe('parseYouTubeFeed', () => {
  const xml = readFileSync(join(__dirname, '../../test/fixtures/youtube-feed.xml'), 'utf8');

  it('parses the real channel feed fixture', () => {
    const videos = parseYouTubeFeed(xml);
    expect(videos.map((v) => v.videoId)).toEqual(['1MRjex6hY0E', 'xF-O1ilOuEI', 'TryzjwswX7c']);
    expect(videos.map((v) => v.viewCount)).toEqual([1825, 1324, 22607]);
    const first = videos[0];
    expect(first.title).toBe('ҮНЭГҮЙ ХАЙРЦГУУД ГАРСАН?');
    expect(first.publishedAt.toISOString()).toBe('2026-11-28T07:40:52.000Z');
    expect(first.thumbnailUrl).toBe('https://i.ytimg.com/vi/1MRjex6hY0E/hqdefault.jpg');
    expect(first.description).toBeNull();
    expect(first.isShort).toBe(false);
  });

  it('detects Shorts links and skips malformed entries', () => {
    const doc = `<?xml version="1.0"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
      <entry><yt:videoId>abcdefghijk</yt:videoId><title>Short one</title><link rel="alternate" href="https://www.youtube.com/shorts/abcdefghijk"/>
        <published>2026-12-01T00:00:00+00:00</published><media:group><media:description>Hi &amp; bye</media:description></media:group></entry>
      <entry><yt:videoId>bad id</yt:videoId><title>x</title><published>2026-12-01T00:00:00+00:00</published></entry>
      <entry><yt:videoId>lmnopqrstuv</yt:videoId><title>No date</title></entry>
    </feed>`;
    const videos = parseYouTubeFeed(doc);
    expect(videos).toHaveLength(1);
    expect(videos[0]).toMatchObject({ videoId: 'abcdefghijk', isShort: true, description: 'Hi & bye', viewCount: null });
  });

  it('returns [] for something that is not a feed', () => {
    expect(parseYouTubeFeed('<html><body>nope</body></html>')).toEqual([]);
    expect(parseYouTubeFeed('')).toEqual([]);
  });
});

describe('parseIsoDuration', () => {
  it.each([
    ['PT45S', 45],
    ['PT1M', 60],
    ['PT1H2M3S', 3723],
    ['P1DT1S', 86_401],
    ['P0D', 0],
  ])('%s = %d s', (iso, sec) => expect(parseIsoDuration(iso)).toBe(sec));

  it('returns null for invalid input', () => {
    expect(parseIsoDuration('soon')).toBeNull();
    expect(parseIsoDuration(undefined)).toBeNull();
  });
});
