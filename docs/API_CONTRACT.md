# SAFTAZ.MN — API contract (shared by frontend and backend)

Base URL: `https://api.saftaz.mn/api/v1` (dev: `http://localhost:4000/api/v1`)

## Response envelope

Every JSON response:

```json
{ "success": true, "data": <payload>, "message": "Human readable", "meta": { "page": 1, "limit": 20, "total": 57, "totalPages": 3 } }
```

`meta` appears only on paginated lists. Errors:

```json
{ "success": false, "data": null, "message": "Validation failed", "errors": [ ... ] }
```

Pagination query: `page` (default 1), `limit` (default 20, max 100), `sort` (field), `order` (`asc|desc`).

## Auth

Session = server-side session row (`sessions` table) + JWT access token carrying the session id (`sid`) in httpOnly cookie `saftaz_at` (refresh token in `saftaz_rt`). Every authenticated request checks the session in the DB: revoked, past its 12 h maximum or **idle for more than 5 minutes** → 401 with code `SESSION_EXPIRED` (see "Phase 4").
`Authorization: Bearer <token>` is also accepted.
Roles: `GUEST` (no account), `VIEWER`, `STREAMER`, `ADMIN`.

| Method | Endpoint | Notes |
|---|---|---|
| GET | /auth/providers | `{ google: boolean; discord: boolean; password: boolean }`: which login methods work on this server (`password` = e-mail sending is available) |
| GET | /auth/google | redirect to Google (or to `FRONTEND_URL/login?error=provider_unavailable` when not configured) |
| GET | /auth/discord | redirect to Discord (same fallback) |
| GET | /auth/callback/:provider | OAuth callback, sets cookies, redirects to `FRONTEND_URL/profile` |
| POST | /auth/logout | clears cookies |
| GET | /auth/me | `User` |
| POST | /auth/refresh | rotates tokens (same session; fails with `SESSION_EXPIRED` when the session is idle/over) |
| POST | /auth/signup, /auth/login, /auth/otp/verify, /auth/otp/resend, /auth/password/forgot, /auth/password/reset, /auth/activity | e-mail + password, see Phase 4 |

## Shapes (camelCase in JSON)

```ts
type Role = 'VIEWER' | 'STREAMER' | 'ADMIN';
type User = { id: string; email: string; username: string; avatarUrl: string | null; role: Role; createdAt: string };
type Streamer = { id: string; slug: string; displayName: string; bio: string; avatarUrl: string | null; bannerUrl: string | null; socials: SocialLink[] };
type SocialLink = { platform: 'youtube'|'twitch'|'facebook'|'instagram'|'tiktok'|'discord'; url: string; handle: string };
type Stream = { id: string; streamerId: string; platform: 'youtube'|'twitch'; externalId: string | null; title: string; status: 'LIVE'|'OFFLINE'|'SCHEDULED'; viewerCount: number; thumbnailUrl: string | null; gameName: string | null; startedAt: string | null; endedAt: string | null; scheduledAt: string | null };
type Video = { id: string; streamerId: string; title: string; description: string | null; videoUrl: string; thumbnailUrl: string | null; platform: 'youtube'|'twitch'|'other'; category: 'HIGHLIGHT'|'VOD'|'CLIP'|'GUIDE'; durationSec: number | null; viewCount: number; publishedAt: string };
type Game = { id: string; name: string; slug: string; coverUrl: string | null };
type GameStat = { id: string; game: Game; rank: string | null; winRate: number | null; mainRole: string | null; matches: number | null };
type LeaderboardEntry = { rank: number; user: Pick<User,'id'|'username'|'avatarUrl'>; balance: number };
type Giveaway = { id: string; streamerId: string; title: string; description: string | null; prize: string; imageUrl: string | null; status: 'DRAFT'|'OPEN'|'CLOSED'|'DRAWN'; costPoints: number; startsAt: string | null; endsAt: string | null; winnerCount: number; entryCount: number; winners: Pick<User,'id'|'username'|'avatarUrl'>[]; hasEntered?: boolean };
type Event = { id: string; streamerId: string; title: string; description: string | null; startAt: string; endAt: string | null; location: string | null; imageUrl: string | null };
type Notification = { id: string; title: string; body: string | null; isRead: boolean; createdAt: string };
```

## Endpoints

Streamer: `GET /streamers/:slug`, `PATCH /streamers/:id` (STREAMER/ADMIN), `GET /streamers/:id/socials`, `PUT /streamers/:id/socials`.
Also `GET /streamers/:slug/game-stats` → `GameStat[]`.

Live: `GET /streams/current?streamer=saftaz` → `{ live: boolean; stream: Stream | null; platforms: { youtube: Stream|null; twitch: Stream|null } }`,
`GET /streams/history`, `POST /streams/sync` (ADMIN), `GET /streams/schedule` → `Stream[]` with status SCHEDULED.

Video: `GET /videos?category=&q=&page=&limit=`, `GET /videos/:id`, `POST /videos`, `PATCH /videos/:id`, `DELETE /videos/:id` (writes: STREAMER/ADMIN).

Games: `GET /games`, `GET /games/mlbb/heroes` → `Hero[]` where
`Hero = { slug: string; name: string; role: 'Tank'|'Fighter'|'Assassin'|'Mage'|'Marksman'|'Support'; counters: string[]; counteredBy: string[]; tips: string }` (counters = slugs this hero beats).

Community: `GET /community/leaderboard?page=&limit=` → `LeaderboardEntry[]` (paginated), `GET /community/points` (auth) → `{ balance: number; transactions: { id: string; amount: number; reason: string; createdAt: string }[] }`.

Giveaways: `GET /giveaways?status=`, `GET /giveaways/:id`, `POST /giveaways/:id/enter` (VIEWER+), `GET /giveaways/:id/entries` (STREAMER/ADMIN), `POST /giveaways/:id/draw` (STREAMER/ADMIN), `POST /giveaways`, `PATCH /giveaways/:id` (STREAMER/ADMIN).

Events: `GET /events?upcoming=true`, `POST /events`, `PATCH /events/:id`, `DELETE /events/:id`.

Notifications: `GET /notifications` (auth), `PATCH /notifications/:id/read`.

Admin (ADMIN only): `GET /admin/dashboard` → `{ users: number; viewers: number; videos: number; openGiveaways: number; totalPoints: number; live: boolean; recentSignups: User[] }`,
`GET /admin/users?q=&role=`, `PATCH /admin/users/:id/role` `{ role }`, `GET /admin/audit-logs`, `GET /admin/analytics` → `{ signupsByDay: {date:string;count:number}[]; pointsByDay: {date:string;amount:number}[]; topVideos: Video[] }`.

Swagger UI at `/api/docs`.

## Phase 2 additions

### Earning points (VIEWER+)

| Method | Endpoint | Notes |
|---|---|---|
| GET | /community/checkin | `{ checkedInToday: boolean; streak: number; reward: number; nextAt: string }` (`nextAt` = next Ulaanbaatar midnight, ISO; `reward` = what today's check-in gives / gave) |
| POST | /community/checkin | Once per calendar day (Asia/Ulaanbaatar, UTC+8). Reward 50, +10 per consecutive streak day, max 100. Returns `{ awarded: number; balance: number; streak: number }`. 409 if already checked in today. |
| POST | /community/watch/heartbeat | Body `{ streamId: string }`. Call every 60 s while the viewer is on /live and the stream is LIVE. Awards 1 point per accepted heartbeat (≈60/hour), max 240 per day; heartbeats closer than 50 s to the last accepted one are ignored (`awarded: 0`). 409 if the stream is not LIVE, 404 if it doesn't exist. Returns `{ awarded: number; balance: number; todayTotal: number; dailyCap: number }`. |

Point reasons stored in point_transactions: `daily_checkin`, `watch_live` (one `watch_live` row per viewer per day; its amount grows with each heartbeat). The UI maps reason codes to Mongolian labels.

### Uploads (STREAMER/ADMIN)

`POST /uploads/presign` body `{ filename: string; contentType: string; size: number; folder: 'thumbnails'|'giveaways'|'events'|'avatars' }` (`size` in bytes, required) → `{ uploadUrl: string; publicUrl: string; key: string; expiresIn: number }`. Content-Type and Content-Length are signed into the URL; the client PUTs the file to `uploadUrl` with exactly that Content-Type, then saves `publicUrl` on the entity. Images only (jpeg/png/webp/gif), max 5 MB. 503 when R2 is not configured.

### Real-time (Socket.IO)

Namespace `/realtime` on the API origin (path `/socket.io`), `withCredentials: true`. Authenticated sockets (cookie `saftaz_at` or `auth.token`) join room `user:<id>`.
Server → client events:
- `stream.status` → `CurrentStream` payload (same shape as `GET /streams/current`), emitted when LIVE/OFFLINE changes.
- `notification` → `Notification`, to the user's room only.
- `points.updated` → `{ balance: number; delta: number; reason: string }`, to the user's room only, on every balance change.
- `giveaway.drawn` → `{ giveawayId: string; winners: Pick<User,'id'|'username'|'avatarUrl'>[] }`, broadcast.

### Development login

`POST /auth/dev-login` body `{ email: string; username: string }` → sets session cookies, returns `{ user, accessToken, refreshToken }`. Only when `NODE_ENV != production` and `DEV_LOGIN_ENABLED=true`, otherwise 404. Users whose email is in `ADMIN_EMAILS` get ADMIN.

### Monitoring

Both apps send errors to Sentry only when `SENTRY_DSN` (backend) / `NEXT_PUBLIC_SENTRY_DSN` (frontend) is set; otherwise Sentry is fully disabled.

## Phase 3 additions (production launch)

### Platforms

Live platforms are **YouTube and Kick** (Twitch code stays but is optional). Everywhere a platform appears: `'youtube' | 'kick' | 'twitch'`.
`GET /streams/current` → `{ live: boolean; stream: Stream | null; platforms: { youtube: Stream | null; kick: Stream | null; twitch: Stream | null } }`.
Kick status comes from the official API (`POST https://id.kick.com/oauth/token` client_credentials → `GET https://api.kick.com/public/v1/channels?slug=<slug>`, live = `data[0].stream.is_live`), polled by the same 60 s scheduler; never per visitor.

### Streamer channels and stats

`Streamer` gains `channels: { youtubeChannelId: string | null; youtubeHandle: string | null; kickSlug: string | null }`.
`PUT /streamers/:id/channels` (STREAMER/ADMIN) body `{ youtubeChannelId?: string | null; youtubeHandle?: string | null; kickSlug?: string | null }` — a YouTube handle (`@name`) is resolved to a channel id via YouTube `channels.list?forHandle=` when an API key is set.
`GET /streamers/:slug/stats` → `{ youtubeSubscribers: number | null; youtubeViews: number | null; youtubeVideos: number | null; kickFollowers: number | null; hoursStreamed: number; communityMembers: number; updatedAt: string | null }` (external numbers refreshed by the scheduler every 30 min and stored; `hoursStreamed` = sum of finished stream durations; `communityMembers` = viewers with an account). Null = unknown → the UI hides that figure instead of inventing one.

`GameStat` gains `topHeroes: { name: string; matches: number | null; winRate: number | null }[]` (editable). `PUT /streamers/:id/game-stats` (STREAMER/ADMIN) body `{ items: { gameSlug: string; rank?: string|null; winRate?: number|null; mainRole?: string|null; matches?: number|null; topHeroes?: {name:string;matches?:number|null;winRate?:number|null}[] }[] }`.

### Sign-up / account

First Google/Discord login creates the account (that is "sign up"). `User` gains `onboarded: boolean`.
- `POST /users/me/onboard` body `{ username: string; acceptTerms: true }` → `User` (sets onboarded=true, records terms acceptance time). Username: 3–20 chars `[A-Za-z0-9_.]`, case-insensitive unique, not reserved (admin, saftaz, support, api, root, moderator …). 409 if taken.
- `GET /users/username-available?username=` → `{ available: boolean; reason?: 'taken'|'invalid'|'reserved' }`.
- `PATCH /users/me` body `{ username?: string }` → `User` (same rules).
- `DELETE /users/me` → 204. Deletes the account and social logins, revokes sessions; point transactions / giveaway entries are kept but detached/anonymised where required by FKs; an ADMIN who is the last admin cannot delete themselves (409).
Viewers who are not onboarded can browse and are sent to `/welcome` by the frontend; earning/spending points and entering giveaways require `onboarded` (403 `ONBOARDING_REQUIRED` otherwise).

### Production behaviour

- `POST /auth/dev-login` is impossible in production (404) regardless of env.
- Production seed `npm run seed:prod` (idempotent): creates streamer `saftaz` (display name, empty bio placeholder the admin edits), its channels from env `YOUTUBE_CHANNEL_ID` / `YOUTUBE_HANDLE` / `KICK_CHANNEL_SLUG`, the games (MLBB, …) and nothing else — no demo viewers, videos, giveaways or events.
- Frontend with `NEXT_PUBLIC_ENABLE_DEMO=false` never shows mock data: unreachable API → empty states / "түр ажиллахгүй байна" messages.

### Real channels and video import

Saftaz: YouTube channel id `UCq893wRYZjtutVgpcAN0EKg`, Kick slug `saftaz` (production defaults).
Videos are imported automatically from the public YouTube RSS feed (`https://www.youtube.com/feeds/videos.xml?channel_id=<id>`, no API key) every 30 min and on boot; `POST /videos/sync` (STREAMER/ADMIN) runs it now → `{ added: number; updated: number }`. Imported videos keep admin edits (title/category); with `YOUTUBE_API_KEY` set, duration and views are filled and Shorts (≤ 60 s) become `CLIP`.

### Implementation notes (phase 3)

- Error responses may carry a machine `code`: `USERNAME_INVALID` (400), `USERNAME_TAKEN` / `USERNAME_RESERVED` / `ALREADY_ONBOARDED` / `LAST_ADMIN` (409), `ONBOARDING_REQUIRED` (403). Reserved prefixes (`saftaz…`, `admin…`, `moderator…`, `deleted…`) are rejected too.
- `DELETE /users/me` anonymises the account (email/username replaced, `deleted_at` set, sessions revoked) so point history and giveaway results stay consistent.
- The 100-point welcome bonus is granted once, on `POST /users/me/onboard`.
- OAuth callback redirects users who are not onboarded to `FRONTEND_URL/welcome?next=<path>`; `/auth/me` returns `onboarded`.
- `POST /videos/sync` → `{ streamerId, status, fetched, created, updated }`.
- `kickFollowers` is always `null` (the official Kick API exposes no follower count).

### MLBB heroes (full roster)

All MLBB heroes (133 as of Dec 2026) with Moonton's official hero relations, imported from Rone Arena API (`https://arena.rone.dev/api`, community API serving Moonton data; credit: "Game data © Moonton", Rone Arena API by ridwaanhall). Stored in `mlbb_heroes`; refreshed weekly (checked daily), seeded from the bundled snapshot (`scripts/mlbb-snapshot.mjs` regenerates it) when empty; a failed or partial fetch (< 100 heroes) never replaces existing data.

```ts
type HeroRole = 'Tank' | 'Fighter' | 'Assassin' | 'Mage' | 'Marksman' | 'Support';
type HeroLane = 'exp' | 'mid' | 'roam' | 'jungle' | 'gold';
type Hero = {
  id: number;              // Moonton hero id
  slug: string;            // "Yi Sun-shin" → yi-sun-shin, "X.Borg" → x-borg, "Chang'e" → change
  name: string;
  iconUrl: string | null;  // official icon, original Moonton CDN URL (https://akmweb.youngjoygame.com/...)
  roles: HeroRole[];       // 1–2 roles
  role: HeroRole;          // first role (compatibility)
  lanes: HeroLane[];       // may be empty
  counters: string[];      // slugs this hero is strong against (own "strong" ∪ heroes listing it as "weak")
  counteredBy: string[];   // slugs strong against this hero (own "weak" ∪ heroes listing it as "strong")
  synergy: string[];       // good teammates ("assist")
  tips: string;            // English hand-written tip, or '' (clients build a data-only description)
};
```

- `GET /games/mlbb/heroes?role=&lane=&q=` → `Hero[]`, `meta: { source: string; updatedAt: string; total: number }`. Replaces the earlier `Hero` shape (`role`, `counters`, `counteredBy`, Mongolian `tips`).
- `POST /games/mlbb/heroes/sync` (ADMIN) → `{ heroes: number; updatedAt: string }`; 503 when the source is unreachable or incomplete. Audit-logged (`mlbb.heroes.sync`).
- Env: `MLBB_DATA_API` (default `https://arena.rone.dev/api`), `MLBB_IMPORT_ENABLED` (default `true`).
- Counter tool scoring (client): per candidate, +2 for each picked enemy it counters, −1.5 for each picked enemy that counters it; tie-break by enemies countered, then name; optional lane filter.

## Phase 4: e-mail + password, device verification, sessions, main log

### Passwords
- Stored only as **Argon2id** hashes (`users.password_hash`, random salt per user, OWASP parameters m=19 MiB, t=2, p=1). Login re-hashes the typed password with the salt stored in the hash and compares in constant time (`argon2.verify`). Plain passwords are never stored or logged.
- Rules: 8–128 characters, not equal to the e-mail. `PASSWORD_WEAK` (400) otherwise.
- 10 wrong passwords within 15 min lock the account for 15 min: `ACCOUNT_LOCKED` (429, `retryAfter` seconds in `errors[0]`).

### E-mail OTP
- 6-digit code, valid 10 min, max 5 wrong tries (then `OTP_TOO_MANY_ATTEMPTS`, start again), resend after 60 s (max 5 sends per challenge). Only an HMAC of the code is stored (`email_otps`).
- E-mail is sent over SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `MAIL_FROM`). Local stack: Mailpit (http://localhost:8125 shows every e-mail). Without SMTP in development the code is printed in the backend log; without SMTP in production password login is off (`/auth/providers` → `password:false`, endpoints 503 `EMAIL_UNAVAILABLE`).

```ts
type OtpChallenge = { challengeId: string; email: string /* masked, e.g. s***z@gmail.com */; purpose: 'SIGNUP'|'LOGIN_DEVICE'|'PASSWORD_RESET'; expiresIn: number /* s */; resendIn: number /* s */ };
type AuthResult = { user: User; next: string /* '/welcome' when not onboarded, else the requested path or '/profile' */ };
type LoginResult = { otpRequired: false; user: User; next: string } | ({ otpRequired: true } & OtpChallenge);
```

| Method | Endpoint | Body → data |
|---|---|---|
| POST | /auth/signup | `{ email, password }` → `OtpChallenge` (purpose SIGNUP). The account is created only after the code is verified. 409 `EMAIL_TAKEN` when an account with a password already exists for that e-mail (an existing Google/Discord account gets the password added after verification). |
| POST | /auth/login | `{ email, password, next? }` → `LoginResult`. Wrong e-mail or password → 401 `INVALID_CREDENTIALS` (same answer for both). Known device → session started. Unknown device → OTP e-mailed (purpose LOGIN_DEVICE). |
| POST | /auth/otp/verify | `{ challengeId, code, next? }` → `AuthResult` and session cookies; the device becomes trusted. Codes: `OTP_INVALID` (400, `errors[0].attemptsLeft`), `OTP_DEVICE_MISMATCH` (400, the code must be entered in the browser that requested it), `OTP_EXPIRED` (410), `OTP_TOO_MANY_ATTEMPTS` (429). Banned account: 403 `ACCOUNT_SUSPENDED` (also from /auth/login). |
| POST | /auth/otp/resend | `{ challengeId }` → `OtpChallenge`. 429 `OTP_RESEND_TOO_SOON`. |
| POST | /auth/password/forgot | `{ email }` → `OtpChallenge` (purpose PASSWORD_RESET). Same answer whether or not the e-mail exists. |
| POST | /auth/password/reset | `{ challengeId, code, password, next? }` → `AuthResult`; signs out every other session and forgets other trusted devices. |
| POST | /auth/activity | — → `{ idleTimeout: number /* s */; expiresAt: string }`. The browser calls it (at most every 30 s) while the user is active. |
| POST | /users/me/password | `{ currentPassword?, newPassword }` → `null`. `currentPassword` required when a password is already set (401 `INVALID_CREDENTIALS`). Signs out the user's other sessions. |

`User` gains `hasPassword: boolean`.

### Devices
The API sets an httpOnly cookie `saftaz_did` (random device id, 1 year, path `/api/v1/auth`) on the first auth call. `trusted_devices` stores its SHA-256 per user after an OTP was verified on it (also after sign-up and password reset). Google/Discord logins don't need the device check (the provider already verified the person).

### Sessions and inactivity
- Login of any kind (Google, Discord, password, dev) creates a `sessions` row: `user_id`, `method`, `device_id`, ip, user agent, `last_activity_at`, `expires_at` (12 h), `revoked_at`, `revoke_reason`.
- **Activity** = `POST /auth/activity`, any non-GET request, and sign-in. Background GETs (notifications, LIVE status polling) do not count.
- `SESSION_IDLE_SECONDS` (default 300) without activity → the next authenticated request gets 401 `SESSION_EXPIRED`, the session is revoked (`idle`) and the cookies are cleared. Logout revokes the session (`logout`).
- Frontend: user input (pointer, keys, scroll, touch) and an open, visible LIVE page with the player count as activity; after 5 min without it the site logs out and shows "Та 5 минут идэвхгүй байсан тул системээс гарлаа" with a "Дахин нэвтрэх" button. It also shows that popup when any request returns `SESSION_EXPIRED`. Activity is shared between tabs.
- Socket.IO joins the user room only for an active session.

### Main log (`main_logs` table)
Every HTTP request to the API and its response are saved: `request_id`, `method`, `path`, `query`, `status_code`, `duration_ms`, `user_id`, `session_id`, `ip`, `user_agent`, `request_headers` (selected), `request_body`, `response_body`, `error_code`, `created_at`.
- Secrets are replaced by `"[REDACTED]"` before saving: passwords, OTP codes, tokens, cookies, `Authorization`, OAuth `code`/`state`, presigned upload URLs. Bodies over 16 KB are cut.
- Not logged: `GET /health` (Docker health checks) and Swagger docs assets.
- Written in batches (every 2 s) so requests are not slowed; kept `MAIN_LOG_RETENTION_DAYS` (default 90), cleaned daily.
- `GET /admin/main-logs` (ADMIN) query `page, limit, method?, status? (e.g. 401 or 4xx), path? (contains), userId?, from?, to?` → paginated `MainLog[]` (newest first).

```ts
type MainLog = { id: string; requestId: string; method: string; path: string; query: unknown; statusCode: number; durationMs: number; userId: string | null; username: string | null; sessionId: string | null; ip: string | null; userAgent: string | null; requestHeaders: unknown; requestBody: unknown; responseBody: unknown; errorCode: string | null; createdAt: string };
```

