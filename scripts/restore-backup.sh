#!/bin/sh
# Restore a database dump made by scripts/backup.sh.
# Usage (on the server, in the project folder):
#   scripts/restore-backup.sh backups/saftaz-YYYYmmdd-HHMM.sql.gz            # restore into the live database
#   scripts/restore-backup.sh backups/saftaz-YYYYmmdd-HHMM.sql.gz --verify   # restore into a scratch DB, print row counts, drop it
set -eu
FILE="${1:?usage: restore-backup.sh <dump.sql.gz> [--verify]}"
MODE="${2:-}"
[ -f "$FILE" ] || { echo "no such file: $FILE" >&2; exit 1; }
DC="${DC:-docker compose}"
set -a; . ./.env; set +a
if [ "$MODE" = "--verify" ]; then
  DB="restore_check_$(date +%s)"
  $DC exec -T postgres createdb -U "$POSTGRES_USER" "$DB"
  gunzip -c "$FILE" | $DC exec -T postgres psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$DB" >/dev/null
  echo "Restored into scratch database $DB. Row counts:"
  for t in users streamers videos streams point_transactions giveaways giveaway_entries; do
    printf '  %-20s %s\n' "$t" "$($DC exec -T postgres psql -U "$POSTGRES_USER" -d "$DB" -tAc "select count(*) from $t" 2>/dev/null || echo '-')"
  done
  $DC exec -T postgres dropdb -U "$POSTGRES_USER" "$DB"
  echo "Scratch database dropped. Backup is restorable."
else
  printf 'This REPLACES the live database "%s" with %s. Type RESTORE to continue: ' "$POSTGRES_DB" "$FILE"
  read -r ok; [ "$ok" = "RESTORE" ] || { echo "aborted"; exit 1; }
  $DC stop backend
  gunzip -c "$FILE" | $DC exec -T postgres psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"
  $DC start backend
  echo "Restore finished."
fi
