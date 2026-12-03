#!/bin/sh
# Refresh the Cloudflare IP list nginx trusts for the real visitor IP, then reload nginx.
set -eu
OUT=nginx/snippets/cloudflare-realip.conf
TMP=$(mktemp)
{ echo "# Cloudflare edge IP ranges (from https://www.cloudflare.com/ips/ , fetched $(date -u +%F))."
  echo "# Refresh with: scripts/update-cloudflare-ips.sh"
  for f in ips-v4 ips-v6; do curl -fsS "https://www.cloudflare.com/$f" | sed '/^$/d; s/^/set_real_ip_from /; s/$/;/'; done
  echo "real_ip_header CF-Connecting-IP;"
  echo "real_ip_recursive on;"; } > "$TMP"
grep -q set_real_ip_from "$TMP" && mv "$TMP" "$OUT"
docker compose exec nginx nginx -t && docker compose exec nginx nginx -s reload
echo "Updated $OUT"
