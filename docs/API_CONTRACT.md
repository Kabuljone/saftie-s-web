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

Session = JWT access token (15 min) in httpOnly cookie `saftaz_at` + refresh token (30 days) in httpOnly cookie `saftaz_rt`.
`Authorization: Bearer <token>` is also accepted.
Roles: `GUEST` (no account), `VIEWER`, `STREAMER`, `ADMIN`.

| Method | Endpoint | Notes |
|---|---|---|
| GET | /auth/google | redirect to Google |
| GET | /auth/discord | redirect to Discord |
| GET | /auth/callback/:provider | OAuth callback, sets cookies, redirects to `FRONTEND_URL/profile` |
| POST | /auth/logout | clears cookies |
| GET | /auth/me | `User` |
| POST | /auth/refresh | rotates tokens |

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
