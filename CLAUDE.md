# SAFTAZ.MN — project notes for Claude

Streamer platform for the Mongolian MLBB streamer **Saftaz**: personal brand, LIVE (YouTube/Twitch), videos, MLBB counter tool, viewer community with points, giveaways, events, admin panel. First version serves one streamer, but DB/API/auth/admin are built so more streamers can be added (everything scoped by `streamer_id`).

The owner writes in English or Mongolian; reply in the language they use. All website UI copy is **Mongolian (Cyrillic)**, with gaming terms (LIVE, Giveaway, Highlight, Rank, Win rate) kept in English.

## Layout

| Path | What |
|---|---|
| `saftaz-frontend/` | Next.js 16 (App Router, Cache Components) + TypeScript + Tailwind v4 + shadcn-style UI. `output: 'standalone'`. |
| `saftaz-backend/` | NestJS 11 + Prisma 6 + PostgreSQL 16. Global prefix `/api/v1`, Swagger at `/api/docs`. |
| `docs/API_CONTRACT.md` | **Source of truth** for endpoints, JSON envelope and shapes. Update it first when changing the API, then both apps. |
| `prototype/index.html` | Self-contained clickable prototype (demo data) for showing the streamer. Not part of the app. |
| `docker-compose.yml` | Production stack (nginx → frontend/backend → postgres, daily backups). |
| `docker-compose.staging.yml` | Staging override (`develop` branch, staging.saftaz.mn). |
| `docker-compose.local.yml` | **Full stack on this laptop** with demo data and dev login. |
| `scripts/start-local.ps1` | Windows one-command start (`-Reset` wipes the DB, `-Stop` stops). |
| `.github/workflows/ci.yml` | CI: backend (migrate, lint, build, unit, seed, e2e) + frontend (lint, build); SSH deploy jobs gated by repo variables. |

Design system (spec §6.1): bg `#0B0B12`, surface `#171722`, primary `#7654D9`, accent `#38D9A9`, text `#FFFFFF`, secondary `#A1A1AA`, radius 12–16px, fonts Geist (body) + Unbounded (headings). Dark esports look; must work 320px → 1440px+.

## This laptop

- Windows 11, Node 22, Docker Desktop (WSL2). Git has `core.autocrlf=true`; `.gitattributes` forces LF for `*.sh` — keep it, CRLF breaks container entrypoints.
- **Ports 3000 and 5432 belong to another project (walkwalk containers). Never stop or reuse them.**
- Local stack: website http://localhost:3100 · API http://localhost:4100/api/v1 · Swagger http://localhost:4100/api/docs · Postgres `localhost:5433` (saftaz / saftaz_local / saftaz) · Mailpit inbox (all e-mail codes) http://localhost:8125.
- `start-local.ps1 -Lan` exposes the stack on the Wi-Fi IP (e.g. http://192.168.40.202:3100) for testing on the iPhone; it also warms the main pages after start (pages pre-rendered at build time show empty data until warmed).
- Dev/test database for `npm run start:dev` and e2e tests: Docker container `saftaz-dev-db` on `localhost:5434` (saftaz / saftaz_dev / saftaz_dev). Run temporary dev servers on 4200 (API) / 3200 (web).
- The repo lives under OneDrive; if OneDrive sync is turned on, `node_modules` will sync — prefer pausing sync or moving the repo.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1     # build + start, opens the site
docker compose -f docker-compose.local.yml logs -f backend             # logs
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1 -Stop
```

- Login without OAuth: `/login` → "Локал туршилт" → Admin (`admin@saftaz.mn`, ADMIN via `ADMIN_EMAILS`) or Viewer. Backed by `POST /auth/dev-login` (only when `NODE_ENV!=production` and `DEV_LOGIN_ENABLED=true`). Or sign up with any e-mail + password at `/signup`; the code arrives in Mailpit.
- Sessions end after 5 min without activity (`SESSION_IDLE_SECONDS`), so expect the logged-out popup when you leave a tab.
- Server-side rendering in Docker uses `API_INTERNAL_URL=http://backend:4000/api/v1`; the browser uses `NEXT_PUBLIC_API_URL` (baked in at build). Pages are cached ~60 s, so right after startup they can show the built-in mock data for up to a minute.
- When the API is unreachable the frontend falls back to `saftaz-frontend/lib/mock-data.ts` (demo mode). Keep that working.

## Checks before calling work done

- Backend: `npm run lint`, `npm run build`, `npm test`, `npm run test:e2e` (needs the dev DB + seed).
- Frontend: `npm run lint`, `npm run build`; look at changed pages at 375px and 1440px (no horizontal scroll, no console errors).
- Docker: `docker compose -f docker-compose.local.yml up --build -d` and click through http://localhost:3100.
- API change → update `docs/API_CONTRACT.md` and Swagger decorators.
- Prisma schema change → `npx prisma migrate dev --name <change>`; never edit applied migrations. Rules: UUID PKs, snake_case columns via `@map`, `created_at`/`updated_at`, FKs + indexes, unique constraints against duplicates, points/giveaway changes inside `prisma.$transaction`, OAuth tokens encrypted (AES-256-GCM).
- Never commit `.env` files or real secrets.

## Status

Done: all spec pages and modules; e-mail + password sign-up/login (Argon2id, e-mail OTP, trusted devices via `saftaz_did` cookie, lockout, reset/change password); server-side sessions (`sessions` table, 5-min idle logout + popup, 12 h max); `main_logs` table with every API request/response (secrets redacted, 90-day retention, admin "Main log" tab); real YouTube (`UCq893wRYZjtutVgpcAN0EKg`, RSS import) and Kick (`saftaz`) live status; all 133 MLBB heroes with icons and best-counter suggestions (Rone Arena API, weekly); Google/Discord OAuth code; JWT access + rotating refresh cookies; RBAC (VIEWER/STREAMER/ADMIN); LIVE scheduler every 60 s (YouTube + Twitch) writing to DB, frontend never calls external APIs; Socket.IO `/realtime` (`stream.status`, `notification`, `points.updated`, `giveaway.drawn`); daily check-in and watch-time points; giveaways with fair atomic draw; R2 presigned uploads with admin image upload UI; Sentry (only when DSN set); audit log; staging env; local Docker stack.

Not verified: real Google/Discord/Kick/YouTube API/R2/SMTP credentials (none configured; Google/Discord buttons stay hidden until set); no production server or DNS yet.

Placeholders to replace with the streamer's real data: follower/subscriber counts and MLBB main heroes (frontend mock data, no API for them yet), seed video URLs (`watch?v=sample-NN`), social handles (`@saftaz`), MLBB counter dataset (`saftaz-frontend/lib/mlbb-heroes.ts`, backend copy in `saftaz-backend/src/games`). UI/UX not formally approved by the streamer yet.

Next steps: collect real content and design feedback; create OAuth apps, an SMTP account and API keys (docs/LAUNCH.md); choose a server and Cloudflare DNS for saftaz.mn / api.saftaz.mn; add endpoints for streamer stats and MLBB mains so the last mock data comes from the DB.

## Git

GitHub `Kabuljone/saftie-s-web`; `main` = production, `develop` = staging. Small descriptive commits; push after finishing a task.
