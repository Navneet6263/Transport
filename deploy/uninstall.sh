#!/usr/bin/env bash
# SRL TMS – remove the app from this server, and nothing else.
#
#   bash uninstall.sh          # asks for confirmation, takes a final backup first
#   bash uninstall.sh --yes    # no prompt (still takes the backup)
#
# Removes ONLY what install.sh created:
#   services srl-api / srl-web, Nginx site "srl-tms" and its HTTPS certificate,
#   database srl_tms + its user srl_tms, /opt/srl-tms, /opt/srl-node, system user "srl".
# Leaves alone: PostgreSQL itself and every other database, Nginx and every other site,
#   certbot, firewall rules, swap, and any other app on the server.
set -euo pipefail

BASE=/opt/srl-tms
NODE_DIR=/opt/srl-node
APP_USER=srl
DB_NAME=srl_tms
DB_USER=srl_tms
SITE_AVAIL=/etc/nginx/sites-available/srl-tms
SITE_ENABLED=/etc/nginx/sites-enabled/srl-tms
BACKUP_DIR=/root/srl-tms-backups

say() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
[ "$(id -u)" -eq 0 ] || { echo "Run as root." >&2; exit 1; }
cd /tmp

DOMAIN=""
[ -f "$SITE_AVAIL" ] && DOMAIN=$(awk '/server_name/ && $2 != "_;" {gsub(";", "", $2); print $2; exit}' "$SITE_AVAIL")
db_exists() { sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" 2>/dev/null | grep -q 1; }

echo "This will permanently remove SRL TMS from this server:"
echo "  - services srl-api, srl-web"
echo "  - Nginx site srl-tms${DOMAIN:+ ($DOMAIN) and its certificate}"
echo "  - PostgreSQL database '$DB_NAME' and user '$DB_USER' (other databases untouched)"
echo "  - $BASE, $NODE_DIR, system user '$APP_USER'"
echo "A final backup goes to $BACKUP_DIR first."
if [ "${1:-}" != "--yes" ]; then
  read -r -p "Type DELETE to continue: " answer
  [ "$answer" = "DELETE" ] || { echo "Cancelled."; exit 1; }
fi

say "Final backup"
mkdir -p "$BACKUP_DIR" && chmod 700 "$BACKUP_DIR"
stamp=$(date +%Y-%m-%d_%H%M)
if command -v psql >/dev/null 2>&1 && db_exists; then
  sudo -u postgres pg_dump -Fc "$DB_NAME" > "$BACKUP_DIR/final_${DB_NAME}_$stamp.dump"
fi
[ -d "$BASE/shared" ] && tar -czf "$BACKUP_DIR/final_shared_$stamp.tar.gz" -C "$BASE" shared
ls -lh "$BACKUP_DIR" | grep "final_.*$stamp" || true

say "Stopping services"
systemctl disable --now srl-web srl-api 2>/dev/null || true
rm -f /etc/systemd/system/srl-web.service /etc/systemd/system/srl-api.service
systemctl daemon-reload

say "Removing Nginx site"
rm -f "$SITE_ENABLED" "$SITE_AVAIL"
if command -v nginx >/dev/null 2>&1; then
  nginx -t -q && systemctl reload nginx
fi
if [ -n "$DOMAIN" ] && command -v certbot >/dev/null 2>&1 && [ -d "/etc/letsencrypt/live/$DOMAIN" ]; then
  certbot delete --cert-name "$DOMAIN" --non-interactive
fi

say "Dropping database $DB_NAME and user $DB_USER"
if command -v psql >/dev/null 2>&1; then
  sudo -u postgres psql -v ON_ERROR_STOP=1 -q -c "DROP DATABASE IF EXISTS $DB_NAME WITH (FORCE);"
  sudo -u postgres psql -v ON_ERROR_STOP=1 -q -c "DROP ROLE IF EXISTS $DB_USER;"
fi

say "Removing files and user"
rm -rf "$BASE" "$NODE_DIR"
id "$APP_USER" >/dev/null 2>&1 && userdel "$APP_USER"
crontab -l 2>/dev/null | grep -q 'deploy/backup.sh' && (crontab -l | grep -v 'deploy/backup.sh' | crontab -)

printf '\n\033[1;32mSRL TMS removed.\033[0m Backup kept in %s\n' "$BACKUP_DIR"
