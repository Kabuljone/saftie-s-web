#!/bin/sh
# Refresh the pages that `next build` pre-rendered without the API (the build has no database access),
# so the first real visitors get live data. Run right after `docker compose up -d`.
# Usage: scripts/warm-cache.sh [compose args...]   e.g. scripts/warm-cache.sh -f docker-compose.local.yml
set -eu
docker compose "$@" exec -T frontend node -e '
const paths = ["/", "/live", "/videos", "/games", "/community", "/events", "/about"];
const hit = () => Promise.all(paths.map(p => fetch("http://127.0.0.1:3000" + p).then(r => r.status).catch(() => 0)));
(async () => {
  for (let i = 0; i < 30; i++) { const s = await hit(); if (s.every(c => c === 200)) break; await new Promise(r => setTimeout(r, 2000)); }
  await new Promise(r => setTimeout(r, 1500));
  const s = await hit();
  console.log("warm-cache:", paths.map((p, i) => p + "=" + s[i]).join(" "));
})();'
