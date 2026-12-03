# saftaz-backend

REST API for **saftaz.mn**, built with NestJS 11, TypeScript, Prisma 6 and PostgreSQL.
The API contract shared with the frontend is in [`../docs/API_CONTRACT.md`](../docs/API_CONTRACT.md).

- Base URL: `https://api.saftaz.mn/api/v1`; locally `http://localhost:4000/api/v1`
- Swagger UI: `/api/docs` (OpenAPI JSON at `/api/docs-json`)
- Health check: `GET /api/v1/health`
- Realtime: Socket.IO namespace `/realtime`
  - `stream.status` is broadcast to everyone.
  - `notification` is sent only to the signed-in user.

## Quick start

```bash
cp .env.example .env            # fill in values; see below
npm ci
npx prisma migrate dev          # create/upgrade the schema
npm run db:seed                 # demo data: streamer "saftaz", videos, viewers, giveaways…
npm run start:dev
```

You need PostgreSQL 14 or newer. The root `docker-compose.yml` can start one for you, or use your own server.

### Logging in during local development

Google and Discord OAuth need real client credentials, so local development has a shortcut. Set `DEV_LOGIN_ENABLED=true` (with `NODE_ENV` not `production`) and call:

```bash
curl -c jar -X POST localhost:4000/api/v1/auth/dev-login \
  -H 'content-type: application/json' -d '{"email":"admin@saftaz.mn"}'
```

The seed creates these accounts:

| Account | Role |
|---|---|
| `admin@saftaz.mn` | ADMIN, owner of the `saftaz` streamer |
| `streamer@saftaz.mn` | STREAMER, editor of the `saftaz` streamer |
| `*@example.mn` | VIEWER (sample viewers) |

The config validation refuses to start in production while `DEV_LOGIN_ENABLED=true`.

## Scripts

| Script | What it does |
|---|---|
| `npm run start:dev` | Watch mode |
| `npm run build` / `npm run start:prod` | Production build and run |
| `npm run lint` / `npm run typecheck` | ESLint and `tsc --noEmit` |
| `npm test` | Unit tests (giveaway draw, RBAC guard, crypto, MLBB dataset, envelope…) |
| `npm run test:e2e` | e2e tests against `DATABASE_URL`; run the seed first |
| `npm run prisma:migrate` | `prisma migrate dev` |
| `npm run prisma:deploy` | `prisma migrate deploy`, for staging/production |
| `npm run db:seed` | Idempotent demo seed (local / staging) |
| `npm run seed:prod` | Idempotent production seed: the real streamer, its YouTube/Kick channels and socials, the games. No demo data |

## Folder structure

```
src/
  auth/           Google + Discord OAuth 2.0, JWT access + rotating refresh tokens, global JwtAuthGuard
  users/          user lookup / OAuth upsert
  streamers/      profile, social links, game stats
  streams/        LIVE status (read side), 60-second sync scheduler, schedule & history
  videos/         video CRUD
  games/          games list + MLBB hero counter dataset
  community/      points (all balance changes run in a transaction), leaderboard endpoints
  leaderboard/    leaderboard query service
  giveaways/      giveaways, entries, fair & atomic draw
  events/         events CRUD
  notifications/  notifications + Socket.IO gateway
  integrations/   YouTube Data API v3, Twitch Helix, Cloudflare R2 presigned uploads
  admin/          dashboard, users & roles, audit logs, analytics
  common/         envelope interceptor, exception filter, RBAC, pagination, crypto, audit
prisma/           schema.prisma, migrations/, seed.ts
test/             e2e tests
docker/           container entrypoint
```

## Key design decisions

- **Response envelope.** Every response is `{ success, data, message, meta? }`. A global interceptor and exception filter add it. Validation errors return `message: "Validation failed"` plus an `errors[]` array.
- **Roles.** `VIEWER < STREAMER < ADMIN`.
  - `@Authenticated()` allows any signed-in user.
  - `@Roles(...)` limits a route to the listed roles.
  - A STREAMER can only manage streamers they belong to (`streamer_members`).
  - Users whose e-mail is in `ADMIN_EMAILS` become ADMIN on login.
- **Sessions.**
  - Access JWT lasts 15 minutes and is stored in the httpOnly cookie `saftaz_at`.
  - Refresh token lasts 30 days, is stored in the httpOnly cookie `saftaz_rt` and is rotated on every use.
  - Only SHA-256 hashes of refresh tokens are stored.
  - Reusing an old refresh token revokes all of that user's sessions.
  - Changing a user's role also revokes their sessions.
  - `Authorization: Bearer` is accepted too.
- **OAuth tokens** are stored encrypted with AES-256-GCM using `ENCRYPTION_KEY`.
- **LIVE status** follows spec §4.8. A scheduler checks **YouTube and Kick** (Twitch optional) every 60 seconds and writes the result to the `streams` table. `GET /streams/current` only reads from the database, through a 30-second in-memory cache, and returns `platforms: { youtube, kick, twitch }`. Visitor requests never reach the platforms.
  - YouTube is checked through the uploads playlist and `videos.list`, about 2 quota units per check. `search.list` would cost 100 units.
  - Kick uses the official API: an app token (`POST https://id.kick.com/oauth/token`, client credentials, cached until shortly before expiry), then `GET https://api.kick.com/public/v1/channels?slug=…`; live = `stream.is_live`. Kick documents no rate limit, so on 429/5xx the client backs off (1 → 15 min, honouring `Retry-After`) and leaves stored state untouched.
  - A platform with no credentials is skipped.
  - Channels are linked with `PUT /streamers/:id/channels` `{ youtubeChannelId?, youtubeHandle?, kickSlug? }` (null unlinks). A handle is resolved to a channel id when `YOUTUBE_API_KEY` is set. On first boot, empty fields are filled from `YOUTUBE_CHANNEL_ID` / `YOUTUBE_HANDLE` / `KICK_CHANNEL_SLUG`.
- **Channel stats.** `GET /streamers/:slug/stats` → `{ youtubeSubscribers, youtubeViews, youtubeVideos, kickFollowers, hoursStreamed, communityMembers, updatedAt }`. A scheduler stores YouTube statistics every 30 minutes (`channels.list part=statistics`, 1 quota unit). Kick's official API has no follower count, so `kickFollowers` stays `null`. `hoursStreamed` merges overlapping streams (a YouTube + Kick simulcast counts once); `communityMembers` = signed-up viewers with points for the streamer.
- **YouTube video import.** Every 30 minutes and shortly after boot (and on demand with `POST /videos/sync`, STREAMER/ADMIN) the latest ~15 uploads are read from the public RSS feed `https://www.youtube.com/feeds/videos.xml?channel_id=…` (no API key, no quota) and upserted by `(streamer_id, platform, external_id)`. New videos: Shorts → `CLIP`, others → `VOD`; with `YOUTUBE_API_KEY`, durations and view counts come from `videos.list` (1 unit per 50 videos). Videos an admin edited (`edited_by_admin`) keep their title, description, category and thumbnail; only view counts and durations are refreshed. Turn off with `VIDEO_IMPORT_ENABLED=false`.
- **Game stats.** `PUT /streamers/:id/game-stats` `{ items: [{ gameSlug, rank?, winRate?, mainRole?, matches?, topHeroes? }] }` upserts the listed games (others unchanged). `GameStat.topHeroes` = `[{ name, matches, winRate }]`.
- **Sign-up (onboarding).** The first Google/Discord login creates the account with `onboarded: false` and a suggested username (Mongolian Cyrillic names are transliterated); the OAuth callback then redirects to `${FRONTEND_URL}/welcome?next=…`.
  - `GET /users/username-available?username=` → `{ available, reason?: 'taken'|'invalid'|'reserved' }`.
  - `POST /users/me/onboard` `{ username, acceptTerms: true }` sets the name, records `terms_accepted_at`, grants the 100-point welcome bonus once. Errors carry a `code`: `USERNAME_INVALID` (400), `USERNAME_TAKEN` / `USERNAME_RESERVED` / `ALREADY_ONBOARDED` (409).
  - Usernames: 3–20 characters `A–Z a–z 0–9 _ .`, unique case-insensitively (`users_username_lower_key` index on `lower(username)`), reserved names and prefixes (`admin…`, `saftaz…`, `moderator…`, `deleted…`, `support`, `api`, `root`, …).
  - Check-in, watch heartbeats and giveaway entry need a finished sign-up: otherwise `403` with `code: "ONBOARDING_REQUIRED"` (`@RequireOnboarded()`).
  - `PATCH /users/me` `{ username }` renames with the same rules.
  - `DELETE /users/me` (204) removes logins, sessions, notifications, balances and memberships and anonymises the row (`deleted_at`, e-mail and name replaced), so point history and giveaway results stay consistent. The last active admin gets `409 LAST_ADMIN`.
- **Giveaways.**
  - Entering, and paying the entry cost in points, happen in one transaction.
  - The `(giveaway_id, user_id)` unique constraint stops double entries.
  - The draw locks the giveaway row (`SELECT … FOR UPDATE`) and picks winners with `crypto.randomInt` (Fisher–Yates).
  - A giveaway can only be drawn once; a second draw returns `409`.
- **Earning points** (Ulaanbaatar calendar days, UTC+8; rules in `src/community/earn.util.ts`):
  - `POST /community/checkin`: once per day, 50 points +10 per consecutive day, max 100. The check-in row, balance and history row are one transaction; the unique `(user_id, streamer_id, day)` constraint makes a second or simultaneous check-in return `409`.
  - `POST /community/watch/heartbeat` `{ streamId }`: the `/live` page sends it every 60 s while a stream is LIVE. 1 point per accepted heartbeat, at most 240 a day; heartbeats less than 50 s after the last accepted one return `awarded: 0`. The viewer's `watch_sessions` row is locked (`SELECT … FOR UPDATE`) for each heartbeat, so the rules hold across restarts and several API instances. Each day has one `watch_live` history row whose amount grows.
- **Real-time (Socket.IO `/realtime`).** `stream.status` (CurrentStream shape, when LIVE/OFFLINE changes), `notification` and `points.updated` (to room `user:<id>`), `giveaway.drawn` (broadcast). `points.updated` is sent only after the point transaction commits: open point transactions with `PointsService.transaction()`.
- **Uploads.** `POST /uploads/presign` `{ folder, filename, contentType, size }` returns a 5-minute R2 URL with Content-Type and Content-Length signed in. JPEG/PNG/WebP/GIF only, max 5 MB, key `<folder>/<uuid>.<ext>`. Returns `503` unless all `R2_*` variables (including `R2_PUBLIC_URL`) are set.
- **Error monitoring.** Sentry (`src/instrument.ts`, loaded first in `main.ts`) is active only when `SENTRY_DSN` is set. It reports unexpected 5xx errors and sends no personal data (no user fields, cookies, headers, bodies, query strings or SQL values).
- **Production rails.** With `NODE_ENV=production` the app refuses to start unless `JWT_SECRET` (≥32 chars), `ENCRYPTION_KEY`, an `https://` `FRONTEND_URL` and `COOKIE_DOMAIN` are set and `DEV_LOGIN_ENABLED` is not `true`; `POST /auth/dev-login` always returns 404 there. Cookies are `Secure`, `SameSite=Lax`, `Domain=COOKIE_DOMAIN`. Helmet adds HSTS in production. CORS allows only `FRONTEND_URL`.
- **Client IP behind proxies.** `TRUST_PROXY` = number of proxies in front of the API (default 1 = Nginx; 2 for Cloudflare → Nginx), `true/false`, or trusted addresses. If the origin only accepts Cloudflare traffic, `TRUST_CF_CONNECTING_IP=true` uses `CF-Connecting-IP`. Rate limits and audit logs use this IP.
- **Rate limiting:**
  - 120 requests/min per IP by default
  - 30/min on `/auth/*`
  - 10/min on giveaway entry and on check-in
  - 6/min on watch heartbeats
- **Audit logs** are written for every streamer and admin change, and for logins.

## Environment variables

See [`.env.example`](.env.example). These come from spec §5.4:

```
NODE_ENV  DATABASE_URL  JWT_SECRET
GOOGLE_CLIENT_ID  GOOGLE_CLIENT_SECRET
DISCORD_CLIENT_ID  DISCORD_CLIENT_SECRET
YOUTUBE_API_KEY  TWITCH_CLIENT_ID  TWITCH_CLIENT_SECRET
R2_ACCOUNT_ID  R2_ACCESS_KEY  R2_SECRET_KEY  R2_BUCKET_NAME
FRONTEND_URL  BACKEND_URL
```

These are extra:

| Variable | Purpose |
|---|---|
| `PORT` | Port the API listens on |
| `ENCRYPTION_KEY` | 32 bytes, for example from `openssl rand -base64 32` |
| `ADMIN_EMAILS` | E-mails that become ADMIN on login |
| `COOKIE_DOMAIN` | For example `.saftaz.mn` |
| `DEFAULT_STREAMER_SLUG` | Which streamer this deployment serves |
| `STREAM_SYNC_ENABLED` | Turns the 60-second live-status and 30-minute stats schedulers on or off |
| `VIDEO_IMPORT_ENABLED` | Turns the YouTube RSS video import (every 30 minutes) on or off |
| `YOUTUBE_CHANNEL_ID` / `YOUTUBE_HANDLE` | First-boot default channel (Saftaz: `UCq893wRYZjtutVgpcAN0EKg`) |
| `KICK_CLIENT_ID` / `KICK_CLIENT_SECRET` | Kick developer app (kick.com/settings/developer, 2FA required) |
| `KICK_CHANNEL_SLUG` | First-boot default Kick channel (`saftaz`) |
| `TRUST_PROXY` / `TRUST_CF_CONNECTING_IP` | Real client IP behind Nginx / Cloudflare |
| `DEV_LOGIN_ENABLED` | Enables the local dev login shortcut |
| `R2_PUBLIC_URL` | Public base URL for uploaded files (required for uploads) |
| `SENTRY_DSN` | Enables Sentry error monitoring (empty = off) |
| `SENTRY_ENVIRONMENT` | Sentry environment name, defaults to `NODE_ENV` |

Each OAuth app must use this redirect URI: `${BACKEND_URL}/api/v1/auth/callback/google` (or `/discord`).

**Never commit real values.** In production, keep them in the server's secret manager.

## Docker

```bash
docker build -t saftaz-backend .
docker run --env-file .env -p 4000:4000 saftaz-backend
```

The container runs `prisma migrate deploy` before it starts. Set `SKIP_MIGRATIONS=true` to skip that.

The `tools` stage (`docker build --target tools`) contains the full source and dev dependencies. Its command applies migrations, then seeds according to `SEED_MODE`: `demo` (default; `docker-compose.local.yml` uses it), `prod` (real streamer only, for a fresh production database) or `none` (migrations only).
