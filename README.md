# Saftie's Web — SAFTAZ.MN

Стримерийн хувийн брэнд, контент, шууд дамжуулалт болон үзэгчдийн community-г нэг дор нэгтгэсэн веб платформ.

![Homepage](docs/screenshots/home-desktop.png)

## Бүтэц

```
saftie-s-web/
├── saftaz-frontend/   Next.js + TypeScript + Tailwind + shadcn/ui  (UI, SSR, SEO)
├── saftaz-backend/    NestJS + Prisma + PostgreSQL                 (REST API, auth, scheduler)
├── nginx/             Reverse proxy (saftaz.mn, api.saftaz.mn, www → redirect)
├── scripts/           Database backup
├── docs/              API contract, screenshots
├── docker-compose.yml Production stack
└── .github/workflows  CI/CD (lint, build, test, deploy)
```

| Модуль | Хуудас | API |
|---|---|---|
| Homepage | `/` | — |
| Profile | `/about` | `/streamers/:slug` |
| Live | `/live` | `/streams/current`, `/streams/schedule` |
| Media | `/videos` | `/videos` |
| Gaming + MLBB Counter Tool | `/games` | `/games`, `/games/mlbb/heroes` |
| Community | `/community` | `/community/leaderboard`, `/community/points` |
| Giveaway / Events | `/events` | `/giveaways`, `/events` |
| Login | `/login`, `/profile` | `/auth/google`, `/auth/discord`, `/auth/me` |
| Admin | `/admin` | `/admin/*` |

API-ийн дэлгэрэнгүй: [docs/API_CONTRACT.md](docs/API_CONTRACT.md). Ажиллаж буй backend дээр Swagger: `/api/docs`.

## Компьютер дээрээ бүтэн сайтыг ажиллуулах (Docker)

Шаардлага: [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows дээр WSL2-тэй).

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1          # build + асаах, browser нээнэ
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1 -Reset   # database-ийг цэвэрлээд дахин эхлэх
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1 -Stop    # зогсоох
```

| | Хаяг |
|---|---|
| Вебсайт | http://localhost:3100 |
| API / Swagger | http://localhost:4100/api/v1 · http://localhost:4100/api/docs |
| Database | `localhost:5433` (saftaz / saftaz_local / saftaz) |

Demo өгөгдөл автоматаар орно. `/login` → **Локал туршилт** → *Admin-аар нэвтрэх* эсвэл *Viewer-ээр нэвтрэх* (Google/Discord түлхүүргүйгээр бүх хуудсыг шалгах боломжтой).
Mac/Linux дээр: `docker compose -f docker-compose.local.yml up --build -d`.

## Код хөгжүүлэх (Development)

Шаардлага: Node.js 22+, Docker (database-д).

```bash
# 1. Database (5434 порт)
docker run -d --name saftaz-dev-db -e POSTGRES_USER=saftaz -e POSTGRES_PASSWORD=saftaz_dev   -e POSTGRES_DB=saftaz_dev -p 127.0.0.1:5434:5432 postgres:16-alpine

# 2. Backend  → http://localhost:4000/api/v1  (Swagger: /api/docs)
cd saftaz-backend
cp .env.example .env          # DATABASE_URL=postgresql://saftaz:saftaz_dev@localhost:5434/saftaz_dev, JWT_SECRET, ENCRYPTION_KEY ...
npm install
npx prisma migrate dev
npx prisma db seed
npm run start:dev

# 3. Frontend → http://localhost:3000
cd ../saftaz-frontend
cp .env.example .env.local
npm install
npm run dev
```

Backend ажиллахгүй байсан ч frontend demo өгөгдлөөр бүрэн харагдана.

## Production (Docker)

```bash
cp .env.example .env     # бодит утгуудыг бөглөнө — GitHub-д хэзээ ч commit хийхгүй
docker compose up -d --build
```

Cloudflare DNS (SSL/CDN) → сервер:80 → Nginx → `frontend:3000` / `backend:4000` → `postgres`.
Database-ийг `backup` сервис өдөр бүр `./backups/` руу хадгална (14 хоног). Сэргээх заавар: `scripts/backup.sh`.

| Domain | Зориулалт |
|---|---|
| saftaz.mn | Үндсэн вебсайт |
| www.saftaz.mn | saftaz.mn руу redirect |
| api.saftaz.mn | Backend API |
| admin.saftaz.mn | Admin Panel (эсвэл `saftaz.mn/admin`) |

## Орчнууд (Development / Staging / Production)

| Орчин | Branch | Domain | Ажиллуулах |
|---|---|---|---|
| Development | дурын | localhost | дээрх заавар |
| Staging (QA, UAT) | `develop` | staging.saftaz.mn, api.staging.saftaz.mn | `docker compose -p saftaz-staging --env-file .env.staging -f docker-compose.yml -f docker-compose.staging.yml up -d --build` |
| Production | `main` | saftaz.mn, api.saftaz.mn | `docker compose up -d --build` |

Staging нь өөрийн database, OAuth app, `.env.staging`-тэй. Production-тай нэг сервер дээр байвал `.env.staging`-д `NGINX_PORT=8080` тавина. Staging-ийг Cloudflare Access-ээр хамгаалж зөвхөн багийнхан үзэх боломжтой болгоно.

## CI/CD

`.github/workflows/ci.yml`: push / PR бүрд backend (migrate, lint, build, test, e2e) болон frontend (lint, build) шалгана.
Автомат deploy (repository → Settings → Secrets and variables → Actions):

- Production (`main`): variable `DEPLOY_ENABLED=true`, secrets `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_PATH`
- Staging (`develop`): variable `STAGING_DEPLOY_ENABLED=true`, secrets `STAGING_HOST`, `STAGING_USER`, `STAGING_SSH_KEY`, `STAGING_PATH`

## Гадаад API тохиргоо

Ажиллуулахаас өмнө дараах developer account / credential-уудыг үүсгэнэ:

- **Google OAuth** — console.cloud.google.com → Credentials → OAuth client. Redirect URI: `https://api.saftaz.mn/api/v1/auth/callback/google`
- **Discord OAuth** — discord.com/developers → Application → OAuth2. Redirect URI: `https://api.saftaz.mn/api/v1/auth/callback/discord`
- **YouTube Data API v3** — API key (сувгийн хаягийг Admin → сошиал тохиргоонд оруулна)
- **Twitch Helix** — dev.twitch.tv → Application (Client ID/Secret)
- **Cloudflare R2** — bucket + access key

LIVE төлөвийг backend-ийн scheduler 60 секунд тутамд шалгаж database-д хадгална; хэрэглэгч бүрийн хүсэлтээр гадаад API дуудахгүй.
