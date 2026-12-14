#!/usr/bin/env bash
# SRL TMS – back up the database and uploaded files. Read-only for the app; safe any time.
#
#   bash backup.sh                    # writes to /root/srl-tms-backups, keeps 14 days
#   KEEP_DAYS=30 bash backup.sh /mnt/backups
#
# Restore a database dump (overwrites the current SRL data only):
#   sudo -u postgres pg_restore --clean --if-exists --no-owner --role=srl_tms -d srl_tms FILE.dump
set -euo pipefail

DEST="${1:-/root/srl-tms-backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
DB_NAME=srl_tms
UPLOADS=/opt/srl-tms/shared/uploads

[ "$(id -u)" -eq 0 ] || { echo "Run as root." >&2; exit 1; }
cd /tmp
mkdir -p "$DEST"
chmod 700 "$DEST"
stamp=$(date +%Y-%m-%d_%H%M)

sudo -u postgres pg_dump -Fc "$DB_NAME" > "$DEST/${DB_NAME}_$stamp.dump"
[ -d "$UPLOADS" ] && tar -czf "$DEST/uploads_$stamp.tar.gz" -C "$(dirname "$UPLOADS")" "$(basename "$UPLOADS")"

find "$DEST" -maxdepth 1 -type f \( -name "${DB_NAME}_*.dump" -o -name 'uploads_*.tar.gz' \) -mtime +"$KEEP_DAYS" -delete

echo "Backup done: $DEST"
ls -lh "$DEST" | tail -n 4
