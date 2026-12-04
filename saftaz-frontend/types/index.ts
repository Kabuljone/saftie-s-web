// Shapes mirror docs/API_CONTRACT.md
export type Role = "VIEWER" | "STREAMER" | "ADMIN";

export interface User {
  id: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  role: Role;
  /** False until the viewer picks a username and accepts the terms on /welcome. */
  onboarded: boolean;
  /** True when the account can sign in with e-mail + password. */
  hasPassword: boolean;
  createdAt: string;
}

export type PublicUser = Pick<User, "id" | "username" | "avatarUrl">;

export type SocialPlatform = "youtube" | "kick" | "twitch" | "facebook" | "instagram" | "tiktok" | "discord";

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
  channels: StreamerChannels;
}

export interface StreamerChannels {
  youtubeChannelId: string | null;
  youtubeHandle: string | null;
  kickSlug: string | null;
}

/** GET /streamers/:slug/stats — null = unknown (the UI hides it, never invents a number). */
export interface StreamerStats {
  youtubeSubscribers: number | null;
  youtubeViews: number | null;
  youtubeVideos: number | null;
  kickFollowers: number | null;
  hoursStreamed: number;
  communityMembers: number;
  updatedAt: string | null;
}

export type StreamPlatform = "youtube" | "kick" | "twitch";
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
  platforms: { youtube: Stream | null; kick: Stream | null; twitch: Stream | null };
}

export type VideoCategory = "HIGHLIGHT" | "VOD" | "CLIP" | "GUIDE";

export interface Video {
  id: string;
  streamerId: string;
  title: string;
  description: string | null;
  videoUrl: string;
  thumbnailUrl: string | null;
  platform: "youtube" | "kick" | "twitch" | "other";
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
  topHeroes: TopHero[];
}

export interface TopHero {
  name: string;
  matches: number | null;
  winRate: number | null;
}

export type HeroRole = "Tank" | "Fighter" | "Assassin" | "Mage" | "Marksman" | "Support";

export type HeroLane = "exp" | "mid" | "roam" | "jungle" | "gold";

/** MLBB hero with Moonton's official relations (docs/API_CONTRACT.md). `tips` is English, may be empty. */
export interface Hero {
  id: number;
  slug: string;
  name: string;
  /** Official icon on Moonton's CDN, or null (UI falls back to initials). */
  iconUrl: string | null;
  roles: HeroRole[];
  /** First role (kept for older code). */
  role: HeroRole;
  lanes: HeroLane[];
  /** Slugs this hero is strong against. */
  counters: string[];
  /** Slugs that are strong against this hero. */
  counteredBy: string[];
  /** Good teammates. */
  synergy: string[];
  tips: string;
}

export interface HeroRoster {
  heroes: Hero[];
  source: string;
  updatedAt: string;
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

export type OtpPurpose = "SIGNUP" | "LOGIN_DEVICE" | "PASSWORD_RESET";

/** An e-mailed 6-digit code waiting to be entered. */
export interface OtpChallenge {
  challengeId: string;
  /** Masked, e.g. s***z@gmail.com */
  email: string;
  purpose: OtpPurpose;
  /** Seconds until the code expires. */
  expiresIn: number;
  /** Seconds until "resend" is allowed. */
  resendIn: number;
}

export interface AuthResult {
  user: User;
  /** Where to go next: /welcome when not onboarded, else the requested path or /profile. */
  next: string;
}

export type LoginResult = ({ otpRequired: false } & AuthResult) | ({ otpRequired: true } & OtpChallenge);

export interface LoginProviders {
  google: boolean;
  discord: boolean;
  /** E-mail + password (the server can send e-mail). */
  password: boolean;
}

export interface ActivityResult {
  /** Idle timeout in seconds. */
  idleTimeout: number;
  expiresAt: string;
}

/** One API request + response from the `main_logs` table (ADMIN). */
export interface MainLog {
  id: string;
  requestId: string;
  method: string;
  path: string;
  query: unknown;
  statusCode: number;
  durationMs: number;
  userId: string | null;
  username: string | null;
  sessionId: string | null;
  ip: string | null;
  userAgent: string | null;
  requestHeaders: unknown;
  requestBody: unknown;
  responseBody: unknown;
  errorCode: string | null;
  createdAt: string;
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
  /** Machine-readable error code, e.g. USERNAME_TAKEN, ONBOARDING_REQUIRED. */
  code?: string;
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

// ---- Phase 3: sign-up, account, admin ----

export type UsernameUnavailableReason = "taken" | "invalid" | "reserved";

export interface UsernameAvailability {
  available: boolean;
  reason?: UsernameUnavailableReason;
}

export interface VideoSyncResult {
  streamerId: string;
  status: string;
  fetched: number;
  created: number;
  updated: number;
}

export interface GameStatInput {
  gameSlug: string;
  rank?: string | null;
  winRate?: number | null;
  mainRole?: string | null;
  matches?: number | null;
  topHeroes?: TopHero[];
}
