#!/bin/sh
# Daily PostgreSQL dump, keeps KEEP_DAYS days. Restore with:
#   gunzip -c backups/saftaz-YYYYmmdd-HHMM.sql.gz | docker compose exec -T postgres psql -U $POSTGRES_USER -d $POSTGRES_DB
set -e
TS=$(date +%Y%m%d-%H%M)
pg_dump --no-owner --clean --if-exists | gzip > "/backups/saftaz-$TS.sql.gz"
find /backups -name 'saftaz-*.sql.gz' -mtime +"${KEEP_DAYS:-14}" -delete
echo "backup saftaz-$TS.sql.gz done"
