# saftaz-frontend

Next.js (App Router) + TypeScript + Tailwind CSS v4 frontend for **saftaz.mn**.

## Quick start

```bash
cp .env.example .env.local   # point NEXT_PUBLIC_API_URL at saftaz-backend
npm install
npm run dev                   # http://localhost:3000
npm run lint && npm run build # what CI runs
```

The site renders fully **without the backend**: every read falls back to demo data in
`lib/mock-data.ts` when the API is unreachable. When `NEXT_PUBLIC_ENABLE_DEMO=true`, the login
page also offers a client-only "demo user" so the profile and admin screens can be previewed.
Set it to `false` in production (the Dockerfile defaults to `false`).

## Structure

```
app/                 routes: /, about, live, videos, games, community, events, login, profile, admin
                     + sitemap.ts, robots.ts, opengraph-image.tsx, icon.svg
components/
  layout/            header (desktop nav + mobile sheet), footer
  homepage/          hero, community section, MLBB highlight, socials CTA
  live/              click-to-load YouTube/Twitch player, schedule, history
  video/             cards, grid + player modal, browser (filter/search/pagination)
  gaming/            game stats, MLBB Counter Tool
  community/ events/ profile/ admin/ auth/
  shared/            logo, live badge, thumbnail, avatar, pagination, auth gate…
  ui/                shadcn-style primitives (button, card, badge, input, dialog, skeleton)
hooks/               use-auth (session + demo), use-async, use-debounce
lib/                 config, utils, mock-data, mlbb-heroes (45 heroes + counter graph)
services/            api.ts (typed fetch + envelope), public.ts (cached server reads), client.ts (browser calls)
types/               shapes from docs/API_CONTRACT.md
```

## Data & caching

- Public pages read through `services/public.ts`, which uses `"use cache"` + `cacheLife("minutes")`
  (Cache Components are enabled), so LIVE status is refreshed about every minute — matching the
  backend's 60s scheduler — without every visitor hitting the API.
- User-specific data (session, points, notifications, admin) is fetched in the browser with
  `credentials: "include"` so the API's httpOnly cookies are sent.
- The admin UI is gated client-side by role (`ADMIN` / `STREAMER`); real authorization is enforced by the API.

## Environment

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Canonical URL for metadata / sitemap |
| `NEXT_PUBLIC_API_URL` | Backend base URL, e.g. `https://api.saftaz.mn/api/v1` |
| `NEXT_PUBLIC_STREAMER_SLUG` | Streamer profile to show |
| `NEXT_PUBLIC_YOUTUBE_CHANNEL_ID` | Optional, for the YouTube `live_stream` embed fallback |
| `NEXT_PUBLIC_TWITCH_CHANNEL` | Twitch channel for the player |
| `NEXT_PUBLIC_ENABLE_DEMO` | `true` shows the demo-user login when the API is down |

`NEXT_PUBLIC_*` values are inlined at build time — pass them as Docker build args.

## Docker

```bash
docker build -t saftaz-frontend \
  --build-arg NEXT_PUBLIC_API_URL=https://api.saftaz.mn/api/v1 .
docker run -p 3000:3000 saftaz-frontend
```

The image uses Next.js `output: "standalone"` and runs as a non-root user.

## Notes

- Twitch embeds require the `parent` parameter to match the page's hostname; the player sets it from
  `window.location.hostname` automatically.
- Players load only after the viewer clicks play (facade), which keeps third-party iframes off the
  critical path for Lighthouse.
