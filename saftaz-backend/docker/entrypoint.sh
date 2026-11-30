#!/bin/sh
set -e

if [ "${SKIP_MIGRATIONS:-false}" != "true" ]; then
  echo "[entrypoint] Applying database migrations…"
  npx --no-install prisma migrate deploy
fi

echo "[entrypoint] Starting SAFTAZ API on port ${PORT:-4000}"
exec node dist/main.js
