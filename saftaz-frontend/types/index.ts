// Shapes mirror docs/API_CONTRACT.md
export type Role = "VIEWER" | "STREAMER" | "ADMIN";

export interface User {
  id: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  role: Role;
  createdAt: string;
}

export type PublicUser = Pick<User, "id" | "username" | "avatarUrl">;

export type SocialPlatform = "youtube" | "twitch" | "facebook" | "instagram" | "tiktok" | "discord";

export interface SocialLink {
  platform: SocialPlatform;
  url: string;
  handle: string;
}

export interface Streamer {
  id: string;
  slug: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
  socials: SocialLink[];
}

export type StreamPlatform = "youtube" | "twitch";
export type StreamStatus = "LIVE" | "OFFLINE" | "SCHEDULED";

export interface Stream {
  id: string;
  streamerId: string;
  platform: StreamPlatform;
  externalId: string | null;
  title: string;
  status: StreamStatus;
  viewerCount: number;
  thumbnailUrl: string | null;
  gameName: string | null;
  startedAt: string | null;
  endedAt: string | null;
  scheduledAt: string | null;
}

export interface CurrentStream {
  live: boolean;
  stream: Stream | null;
  platforms: { youtube: Stream | null; twitch: Stream | null };
}

export type VideoCategory = "HIGHLIGHT" | "VOD" | "CLIP" | "GUIDE";

export interface Video {
  id: string;
  streamerId: string;
  title: string;
  description: string | null;
  videoUrl: string;
  thumbnailUrl: string | null;
  platform: "youtube" | "twitch" | "other";
  category: VideoCategory;
  durationSec: number | null;
  viewCount: number;
  publishedAt: string;
}

export interface Game {
  id: string;
  name: string;
  slug: string;
  coverUrl: string | null;
}

export interface GameStat {
  id: string;
  game: Game;
  rank: string | null;
  winRate: number | null;
  mainRole: string | null;
  matches: number | null;
}

export type HeroRole = "Tank" | "Fighter" | "Assassin" | "Mage" | "Marksman" | "Support";

export interface Hero {
  slug: string;
  name: string;
  role: HeroRole;
  counters: string[];
  counteredBy: string[];
  tips: string;
}

export interface LeaderboardEntry {
  rank: number;
  user: PublicUser;
  balance: number;
}

export type GiveawayStatus = "DRAFT" | "OPEN" | "CLOSED" | "DRAWN";

export interface Giveaway {
  id: string;
  streamerId: string;
  title: string;
  description: string | null;
  prize: string;
  imageUrl: string | null;
  status: GiveawayStatus;
  costPoints: number;
  startsAt: string | null;
  endsAt: string | null;
  winnerCount: number;
  entryCount: number;
  winners: PublicUser[];
  hasEntered?: boolean;
}

export interface SaftazEvent {
  id: string;
  streamerId: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string | null;
  location: string | null;
  imageUrl: string | null;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface PointTransaction {
  id: string;
  amount: number;
  reason: string;
  createdAt: string;
}

export interface PointsSummary {
  balance: number;
  transactions: PointTransaction[];
}

export interface AdminDashboard {
  users: number;
  viewers: number;
  videos: number;
  openGiveaways: number;
  totalPoints: number;
  live: boolean;
  recentSignups: User[];
}

export interface AuditLog {
  id: string;
  actor: PublicUser | null;
  action: string;
  entity?: string | null;
  createdAt: string;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message: string;
  meta?: PageMeta;
  errors?: unknown[];
}

export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}

// ---- Phase 2: earning points, uploads, realtime ----

export interface CheckinStatus {
  checkedInToday: boolean;
  streak: number;
  /** What today's check-in gives (or gave). */
  reward: number;
  /** Next Ulaanbaatar midnight (ISO). */
  nextAt: string;
}

export interface CheckinResult {
  awarded: number;
  balance: number;
  streak: number;
}

export interface HeartbeatResult {
  awarded: number;
  balance: number;
  todayTotal: number;
  dailyCap: number;
}

export type UploadFolder = "thumbnails" | "giveaways" | "events" | "avatars";

export interface PresignResult {
  uploadUrl: string;
  publicUrl: string;
  key: string;
  expiresIn: number;
}

export interface PointsUpdatedEvent {
  balance: number;
  delta: number;
  reason: string;
}

export interface GiveawayDrawnEvent {
  giveawayId: string;
  winners: PublicUser[];
}
