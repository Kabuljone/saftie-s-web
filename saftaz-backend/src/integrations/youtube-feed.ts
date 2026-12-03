import { XMLParser } from 'fast-xml-parser';

/** One video from a channel's public RSS feed (https://www.youtube.com/feeds/videos.xml?channel_id=…). */
export interface FeedVideo {
  videoId: string;
  title: string;
  description: string | null;
  publishedAt: Date;
  thumbnailUrl: string;
  /** From `media:statistics views`, when present. */
  viewCount: number | null;
  /** True when the feed links to /shorts/. */
  isShort: boolean;
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  // Keep ids, titles and numbers as strings; we convert explicitly.
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  isArray: (name) => name === 'entry' || name === 'link',
});

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

type XmlNode = Record<string, unknown>;
const text = (v: unknown): string => {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object' && '#text' in v) return String((v as XmlNode)['#text'] ?? '');
  return '';
};

/** Parses the feed XML. Malformed entries are skipped; an invalid document returns []. */
export function parseYouTubeFeed(xml: string): FeedVideo[] {
  let doc: XmlNode;
  try {
    doc = parser.parse(xml) as XmlNode;
  } catch {
    return [];
  }
  const feed = doc.feed as XmlNode | undefined;
  const entries = (feed?.entry as XmlNode[] | undefined) ?? [];
  const videos: FeedVideo[] = [];
  for (const e of entries) {
    const videoId = text(e['yt:videoId']).trim();
    if (!VIDEO_ID.test(videoId)) continue;
    const group = (e['media:group'] as XmlNode | undefined) ?? {};
    const published = new Date(text(e.published));
    if (Number.isNaN(published.getTime())) continue;
    const links = (e.link as XmlNode[] | undefined) ?? [];
    const href = links.map((l) => String(l['@_href'] ?? '')).find(Boolean) ?? '';
    const stats = (group['media:community'] as XmlNode | undefined)?.['media:statistics'] as XmlNode | undefined;
    const views = stats ? Number(stats['@_views']) : NaN;
    const description = text(group['media:description']).trim();
    videos.push({
      videoId,
      title: (text(e.title) || text(group['media:title'])).trim().slice(0, 512) || videoId,
      description: description ? description.slice(0, 10_000) : null,
      publishedAt: published,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      viewCount: Number.isFinite(views) && views >= 0 ? Math.floor(views) : null,
      isShort: /\/shorts\//.test(href),
    });
  }
  return videos;
}

/** Parses an ISO-8601 duration such as PT1H2M3S (YouTube contentDetails.duration) into seconds. */
export function parseIsoDuration(iso: string | null | undefined): number | null {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso ?? '');
  if (!m) return null;
  const [, d, h, min, s] = m.map((x) => Number(x ?? 0));
  return d * 86_400 + h * 3600 + min * 60 + s;
}
