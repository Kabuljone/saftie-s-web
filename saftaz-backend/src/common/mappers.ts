import type {
  Event,
  Game,
  GameStat,
  Giveaway,
  GiveawayEntry,
  Notification,
  Stream,
  Streamer,
  StreamerSocial,
  User,
  Video,
} from '@prisma/client';

import { parseTopHeroes } from '../streamers/stats.util';

/** Serialisers that turn DB rows into the exact shapes in docs/API_CONTRACT.md. */

const iso = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null);

export type PublicUser = Pick<User, 'id' | 'username' | 'avatarUrl'>;

export const toUser = (u: User) => ({
  id: u.id,
  email: u.email,
  username: u.username,
  avatarUrl: u.avatarUrl,
  role: u.role,
  onboarded: u.onboarded,
  hasPassword: !!u.passwordHash,
  createdAt: u.createdAt.toISOString(),
});

export const toPublicUser = (u: PublicUser) => ({ id: u.id, username: u.username, avatarUrl: u.avatarUrl });

export const toSocial = (s: StreamerSocial) => ({ platform: s.platform, url: s.url, handle: s.handle });

export const toStreamer = (s: Streamer & { socials?: StreamerSocial[] }) => ({
  id: s.id,
  slug: s.slug,
  displayName: s.displayName,
  bio: s.bio,
  avatarUrl: s.avatarUrl,
  bannerUrl: s.bannerUrl,
  socials: (s.socials ?? []).sort((a, b) => a.sortOrder - b.sortOrder).map(toSocial),
  channels: { youtubeChannelId: s.youtubeChannelId, youtubeHandle: s.youtubeHandle, kickSlug: s.kickSlug },
});

export const toStream = (s: Stream) => ({
  id: s.id,
  streamerId: s.streamerId,
  platform: s.platform,
  externalId: s.externalId,
  title: s.title,
  status: s.status,
  viewerCount: s.viewerCount,
  thumbnailUrl: s.thumbnailUrl,
  gameName: s.gameName,
  startedAt: iso(s.startedAt),
  endedAt: iso(s.endedAt),
  scheduledAt: iso(s.scheduledAt),
});
export type StreamDto = ReturnType<typeof toStream>;

export const toVideo = (v: Video) => ({
  id: v.id,
  streamerId: v.streamerId,
  title: v.title,
  description: v.description,
  videoUrl: v.videoUrl,
  thumbnailUrl: v.thumbnailUrl,
  platform: v.platform,
  category: v.category,
  durationSec: v.durationSec,
  viewCount: v.viewCount,
  publishedAt: v.publishedAt.toISOString(),
});

export const toGame = (g: Game) => ({ id: g.id, name: g.name, slug: g.slug, coverUrl: g.coverUrl });

export const toGameStat = (s: GameStat & { game: Game }) => ({
  id: s.id,
  game: toGame(s.game),
  rank: s.rank,
  winRate: s.winRate === null ? null : Number(s.winRate),
  mainRole: s.mainRole,
  matches: s.matches,
  topHeroes: parseTopHeroes(s.topHeroes),
});

export type GiveawayWithEntries = Giveaway & {
  _count?: { entries: number };
  entries?: (GiveawayEntry & { user: PublicUser })[];
};

export const toGiveaway = (g: GiveawayWithEntries, hasEntered?: boolean) => ({
  id: g.id,
  streamerId: g.streamerId,
  title: g.title,
  description: g.description,
  prize: g.prize,
  imageUrl: g.imageUrl,
  status: g.status,
  costPoints: g.costPoints,
  startsAt: iso(g.startsAt),
  endsAt: iso(g.endsAt),
  winnerCount: g.winnerCount,
  entryCount: g._count?.entries ?? 0,
  winners: (g.entries ?? []).filter((e) => e.isWinner).map((e) => toPublicUser(e.user)),
  ...(hasEntered === undefined ? {} : { hasEntered }),
});

export const toEvent = (e: Event) => ({
  id: e.id,
  streamerId: e.streamerId,
  title: e.title,
  description: e.description,
  startAt: e.startAt.toISOString(),
  endAt: iso(e.endAt),
  location: e.location,
  imageUrl: e.imageUrl,
});

export const toNotification = (n: Notification) => ({
  id: n.id,
  title: n.title,
  body: n.body,
  isRead: n.isRead,
  createdAt: n.createdAt.toISOString(),
});
