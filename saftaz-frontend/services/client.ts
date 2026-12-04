"use client";

import * as demoPoints from "@/lib/demo-points";
import * as mock from "@/lib/mock-data";
import type {
  ActivityResult,
  AdminDashboard,
  AuthResult,
  LoginProviders,
  LoginResult,
  MainLog,
  OtpChallenge,
  AppNotification,
  AuditLog,
  CheckinResult,
  CheckinStatus,
  CurrentStream,
  HeartbeatResult,
  PresignResult,
  UploadFolder,
  Giveaway,
  LeaderboardEntry,
  Paginated,
  PointsSummary,
  Role,
  SaftazEvent,
  User,
  Game,
  GameStat,
  GameStatInput,
  Streamer,
  StreamerChannels,
  UsernameAvailability,
  Video,
  VideoCategory,
  VideoSyncResult,
} from "@/types";
import { siteConfig } from "@/lib/config";
import { ApiError, ApiUnavailableError, apiGet, apiGetPage, apiRequest, paginate } from "./api";

/*
 * Browser-side API calls (authenticated with httpOnly cookies via credentials: 'include').
 * Read helpers accept `demo` — when true and the API is unreachable they resolve with mock data.
 */

async function orDemo<T>(demo: boolean, load: () => Promise<T>, fallback: () => T): Promise<T> {
  try {
    return await load();
  } catch (err) {
    // Mock data only in demo builds; production (NEXT_PUBLIC_ENABLE_DEMO=false) surfaces the error.
    if (demo && siteConfig.enableDemo && err instanceof ApiUnavailableError) return fallback();
    throw err;
  }
}

// ---- Auth ----
export const fetchMe = () => apiGet<User>("/auth/me");
export const logout = () => apiRequest<null>("/auth/logout", { method: "POST" });
export const refreshSession = () => apiRequest<null>("/auth/refresh", { method: "POST" });
/** Which login methods work on this server. A missing `password` (older API) means off. */
export const fetchLoginProviders = async (): Promise<LoginProviders> => {
  const p = await apiGet<Partial<LoginProviders>>("/auth/providers");
  return { google: !!p?.google, discord: !!p?.discord, password: p?.password ?? false };
};

// ---- E-mail + password (Phase 4) ----
export const signup = (email: string, password: string) =>
  apiRequest<OtpChallenge>("/auth/signup", { method: "POST", body: { email, password } }).then((r) => r.data);
export const login = (email: string, password: string, next?: string) =>
  apiRequest<LoginResult>("/auth/login", { method: "POST", body: { email, password, next } }).then((r) => r.data);
export const verifyOtp = (challengeId: string, code: string, next?: string) =>
  apiRequest<AuthResult>("/auth/otp/verify", { method: "POST", body: { challengeId, code, next } }).then((r) => r.data);
export const resendOtp = (challengeId: string) =>
  apiRequest<OtpChallenge>("/auth/otp/resend", { method: "POST", body: { challengeId } }).then((r) => r.data);
export const forgotPassword = (email: string) =>
  apiRequest<OtpChallenge>("/auth/password/forgot", { method: "POST", body: { email } }).then((r) => r.data);
export const resetPassword = (challengeId: string, code: string, password: string, next?: string) =>
  apiRequest<AuthResult>("/auth/password/reset", { method: "POST", body: { challengeId, code, password, next } }).then((r) => r.data);
/** Tells the API the user is active (keeps the session from idling out). */
export const pingActivity = () => apiRequest<ActivityResult>("/auth/activity", { method: "POST" }).then((r) => r.data);
export const changePassword = (newPassword: string, currentPassword?: string) =>
  apiRequest<null>("/users/me/password", { method: "POST", body: { newPassword, ...(currentPassword ? { currentPassword } : {}) } });
/** Local development login (backend: NODE_ENV != production && DEV_LOGIN_ENABLED=true). */
export const devLogin = (email: string, username: string) =>
  apiRequest<{ user: User }>("/auth/dev-login", { method: "POST", body: { email, username } });

// ---- LIVE status (fallback polling when the socket is down) ----
export const fetchCurrentStream = () => apiGet<CurrentStream>("/streams/current", { streamer: siteConfig.streamerSlug });

// ---- Public lists (client-side filtering / paging) ----
export function fetchVideos(
  params: { page: number; limit: number; category?: VideoCategory; q?: string },
  demo = true,
): Promise<Paginated<Video>> {
  return orDemo(
    demo,
    () => apiGetPage<Video>("/videos", { ...params, sort: "publishedAt", order: "desc" }),
    () => {
      const q = params.q?.trim().toLowerCase();
      const all = mock
        .mockVideos(Date.now())
        .filter((v) => !params.category || v.category === params.category)
        .filter((v) => !q || v.title.toLowerCase().includes(q));
      return paginate(all, params.page, params.limit);
    },
  );
}

export function fetchLeaderboard(page: number, limit: number, demo = true): Promise<Paginated<LeaderboardEntry>> {
  return orDemo(
    demo,
    () => apiGetPage<LeaderboardEntry>("/community/leaderboard", { page, limit }),
    () => paginate(mock.mockLeaderboard, page, limit),
  );
}

// ---- Viewer ----
export const fetchPoints = (demo: boolean) =>
  demo ? Promise.resolve(demoPoints.demoPointsSummary()) : apiGet<PointsSummary>("/community/points");

// ---- Earning points ----
export const fetchCheckin = (demo: boolean) =>
  demo ? Promise.resolve(demoPoints.demoCheckinStatus()) : apiGet<CheckinStatus>("/community/checkin");

/** POST /community/checkin. In demo mode a repeat check-in throws the same 409 the API would. */
export async function postCheckin(demo: boolean): Promise<CheckinResult> {
  if (!demo) return (await apiRequest<CheckinResult>("/community/checkin", { method: "POST" })).data;
  const r = demoPoints.demoCheckin();
  if (!r) throw new ApiError("Өнөөдөр check-in хийсэн байна", 409);
  return r;
}

export const sendHeartbeat = async (streamId: string, demo: boolean): Promise<HeartbeatResult> =>
  demo
    ? demoPoints.demoHeartbeat()
    : (await apiRequest<HeartbeatResult>("/community/watch/heartbeat", { method: "POST", body: { streamId } })).data;

export const fetchNotifications = (demo: boolean) =>
  orDemo<AppNotification[]>(
    demo,
    async () => (await apiGetPage<AppNotification>("/notifications")).items,
    () => mock.mockNotifications(Date.now()),
  );

export const markNotificationRead = (id: string) =>
  apiRequest<AppNotification>(`/notifications/${id}/read`, { method: "PATCH" });

export const fetchGiveaways = (demo: boolean) =>
  orDemo<Giveaway[]>(
    demo,
    async () => (await apiGetPage<Giveaway>("/giveaways", { limit: 50 })).items,
    () => mock.mockGiveaways(Date.now()),
  );

export const enterGiveaway = (id: string) => apiRequest<{ entryId: string }>(`/giveaways/${id}/enter`, { method: "POST" });

// ---- Uploads (R2 presigned PUT) ----
export const presignUpload = (body: { filename: string; contentType: string; size: number; folder: UploadFolder }) =>
  apiRequest<PresignResult>("/uploads/presign", { method: "POST", body }).then((r) => r.data);

/** PUT a file to a presigned URL with progress (fetch has no upload progress, so XHR). */
export function putToPresignedUrl(url: string, file: File, onProgress?: (pct: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload амжилтгүй (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Upload хийх үед холболт тасарлаа"));
    xhr.send(file);
  });
}

// ---- Admin / Streamer ----
export const fetchAdminDashboard = (demo: boolean) =>
  orDemo<AdminDashboard>(demo, () => apiGet("/admin/dashboard"), () => mock.mockAdminDashboard(Date.now()));

export const fetchAdminUsers = (q: string, demo: boolean) =>
  orDemo<User[]>(
    demo,
    async () => (await apiGetPage<User>("/admin/users", { q, limit: 50 })).items,
    () => mock.mockAdminUsers(Date.now()).filter((u) => !q || u.username.toLowerCase().includes(q.toLowerCase())),
  );

export const updateUserRole = (id: string, role: Role) =>
  apiRequest<User>(`/admin/users/${id}/role`, { method: "PATCH", body: { role } });

export interface MainLogQuery {
  page: number;
  limit: number;
  method?: string;
  /** e.g. 401 or 4xx */
  status?: string;
  /** path contains */
  path?: string;
  userId?: string;
}

export const fetchMainLogs = (q: MainLogQuery, demo: boolean) =>
  orDemo<Paginated<MainLog>>(
    demo,
    () => apiGetPage<MainLog>("/admin/main-logs", { ...q }),
    () => paginate<MainLog>([], q.page, q.limit),
  );

export const fetchAuditLogs = (demo: boolean) =>
  orDemo<AuditLog[]>(
    demo,
    async () => (await apiGetPage<AuditLog>("/admin/audit-logs", { limit: 50 })).items,
    () => mock.mockAuditLogs(Date.now()),
  );

export type VideoInput = Pick<Video, "title" | "videoUrl" | "category"> &
  Partial<Pick<Video, "description" | "thumbnailUrl" | "platform" | "durationSec" | "publishedAt">>;
export const createVideo = (body: VideoInput) => apiRequest<Video>("/videos", { method: "POST", body });
export const updateVideo = (id: string, body: Partial<VideoInput>) =>
  apiRequest<Video>(`/videos/${id}`, { method: "PATCH", body });
export const deleteVideo = (id: string) => apiRequest<null>(`/videos/${id}`, { method: "DELETE" });

export type GiveawayInput = Pick<Giveaway, "title" | "prize" | "winnerCount" | "costPoints"> &
  Partial<Pick<Giveaway, "description" | "imageUrl" | "status" | "startsAt" | "endsAt">>;
export const createGiveaway = (body: GiveawayInput) => apiRequest<Giveaway>("/giveaways", { method: "POST", body });
export const updateGiveaway = (id: string, body: Partial<GiveawayInput>) =>
  apiRequest<Giveaway>(`/giveaways/${id}`, { method: "PATCH", body });
export const drawGiveaway = (id: string) => apiRequest<Giveaway>(`/giveaways/${id}/draw`, { method: "POST" });

export const fetchAdminEvents = (demo: boolean) =>
  orDemo<SaftazEvent[]>(
    demo,
    async () => (await apiGetPage<SaftazEvent>("/events", { limit: 50 })).items,
    () => mock.mockEvents(Date.now()),
  );
export type EventInput = Pick<SaftazEvent, "title" | "startAt"> &
  Partial<Pick<SaftazEvent, "description" | "endAt" | "location" | "imageUrl">>;
export const createEvent = (body: EventInput) => apiRequest<SaftazEvent>("/events", { method: "POST", body });
export const updateEvent = (id: string, body: Partial<EventInput>) =>
  apiRequest<SaftazEvent>(`/events/${id}`, { method: "PATCH", body });
export const deleteEvent = (id: string) => apiRequest<null>(`/events/${id}`, { method: "DELETE" });

export const syncStreams = () => apiRequest<unknown>("/streams/sync", { method: "POST" });

// ---- Sign-up / account ----
export const checkUsername = (username: string) =>
  apiGet<UsernameAvailability>("/users/username-available", { username });
export const onboard = (username: string) =>
  apiRequest<User>("/users/me/onboard", { method: "POST", body: { username, acceptTerms: true } }).then((r) => r.data);
export const updateMe = (body: { username?: string }) =>
  apiRequest<User>("/users/me", { method: "PATCH", body }).then((r) => r.data);
export const deleteMe = () => apiRequest<null>("/users/me", { method: "DELETE" });

// ---- Admin: channels, game stats, video import ----
export const fetchStreamer = () => apiGet<Streamer>(`/streamers/${siteConfig.streamerSlug}`);
export const fetchStreamerGameStats = () => apiGet<GameStat[]>(`/streamers/${siteConfig.streamerSlug}/game-stats`);
export const fetchGames = () => apiGet<Game[]>("/games");
export const putChannels = (streamerId: string, body: Partial<StreamerChannels>) =>
  apiRequest<Streamer>(`/streamers/${streamerId}/channels`, { method: "PUT", body }).then((r) => r.data);
export const putGameStats = (streamerId: string, items: GameStatInput[]) =>
  apiRequest<GameStat[]>(`/streamers/${streamerId}/game-stats`, { method: "PUT", body: { items } }).then((r) => r.data);
export const syncVideos = () =>
  apiRequest<VideoSyncResult>("/videos/sync", { method: "POST", query: { streamer: siteConfig.streamerSlug } }).then((r) => r.data);

/** ADMIN: refresh the MLBB hero roster + relations from the data source now. */
export const syncHeroes = () =>
  apiRequest<{ heroes: number; updatedAt: string }>("/games/mlbb/heroes/sync", { method: "POST" }).then((r) => r.data);
