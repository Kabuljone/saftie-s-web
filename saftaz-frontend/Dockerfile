# syntax=docker/dockerfile:1

# ---- deps ----
FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json ./
RUN npm ci

# ---- build ----
FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# NEXT_PUBLIC_* values are inlined at build time, so pass them as build args.
ARG NEXT_PUBLIC_SITE_URL=https://saftaz.mn
ARG NEXT_PUBLIC_API_URL=https://api.saftaz.mn/api/v1
ARG NEXT_PUBLIC_STREAMER_SLUG=saftaz
ARG NEXT_PUBLIC_YOUTUBE_CHANNEL_ID=UCq893wRYZjtutVgpcAN0EKg
ARG NEXT_PUBLIC_KICK_CHANNEL=saftaz
ARG NEXT_PUBLIC_TWITCH_CHANNEL=
ARG NEXT_PUBLIC_ENABLE_DEMO=false
ARG NEXT_PUBLIC_DEV_LOGIN=false
ARG NEXT_PUBLIC_SENTRY_DSN=
ARG NEXT_PUBLIC_SENTRY_ENVIRONMENT=
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_STREAMER_SLUG=$NEXT_PUBLIC_STREAMER_SLUG \
    NEXT_PUBLIC_YOUTUBE_CHANNEL_ID=$NEXT_PUBLIC_YOUTUBE_CHANNEL_ID \
    NEXT_PUBLIC_KICK_CHANNEL=$NEXT_PUBLIC_KICK_CHANNEL \
    NEXT_PUBLIC_TWITCH_CHANNEL=$NEXT_PUBLIC_TWITCH_CHANNEL \
    NEXT_PUBLIC_ENABLE_DEMO=$NEXT_PUBLIC_ENABLE_DEMO \
    NEXT_PUBLIC_DEV_LOGIN=$NEXT_PUBLIC_DEV_LOGIN \
    NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN \
    NEXT_PUBLIC_SENTRY_ENVIRONMENT=$NEXT_PUBLIC_SENTRY_ENVIRONMENT \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---- run ----
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# API_INTERNAL_URL (server-side API base, e.g. http://backend:4000/api/v1) is read at runtime: set it on the container.
RUN addgroup -S nodejs -g 1001 && adduser -S nextjs -u 1001 -G nodejs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:3000/robots.txt >/dev/null || exit 1
CMD ["node", "server.js"]
