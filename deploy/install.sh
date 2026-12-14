#!/usr/bin/env bash
# SRL TMS – install or update on an Ubuntu 22.04 / 24.04 server.
#
#   bash install.sh /root/Transport          # a git clone of this repo
#   bash install.sh /root/srl-tms.tar.gz     # or an archive of it
#
# Safe to re-run: secrets, the database and uploads are kept; only the code is replaced.
# It does not touch other apps on the server:
#   - Node is installed privately in /opt/srl-node (the system `node` is left alone)
#   - an existing PostgreSQL / Nginx is reused, never reinstalled
#   - if port 80 already serves another site, the app is published on port 8050 instead
#
# With a domain (DNS A record already pointing at this server) it also gets free HTTPS:
#   DOMAIN=transport.example.com bash install.sh /root/Transport
set -euo pipefail

SRC="${1:-$(cd "$(dirname "$0")/.." && pwd)}"
SRC=$(realpath "$SRC")
BASE=/opt/srl-tms
APP="$BASE/app"
SHARED="$BASE/shared"
NODE_DIR=/opt/srl-node
APP_USER=srl
DB_NAME=srl_tms
DB_USER=srl_tms
API_PORT=5050
WEB_PORT=3050
PUBLIC_PORT="${PUBLIC_PORT:-}"
DOMAIN="${DOMAIN:-}"

say()  { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m!!  %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31mxx  %s\033[0m\n' "$*" >&2; exit 1; }
port_in_use() { ss -ltnH "( sport = :$1 )" | grep -q .; }
as_app() { sudo -u "$APP_USER" env PATH="$NODE_DIR/bin:/usr/bin:/bin" HOME="$BASE" "$@"; }

[ "$(id -u)" -eq 0 ] || die "Run as root (sudo bash install.sh)."
[ -e "$SRC/apps/api/package.json" ] || [ -f "$SRC" ] || die "No SRL TMS code found at: $SRC"
[ "$(uname -m)" = "x86_64" ] || die "This script expects an x86_64 server."
cd /tmp
for p in $API_PORT $WEB_PORT; do
  if port_in_use "$p" && ! systemctl is-active --quiet srl-api srl-web; then
    die "Port $p is used by another program. Free it or change API_PORT/WEB_PORT at the top of this script."
  fi
done

say "Base packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq curl ca-certificates xz-utils openssl sudo >/dev/null

# ---------------------------------------------------------------- Node (private)
if [ ! -x "$NODE_DIR/bin/node" ]; then
  say "Installing Node 24 LTS into $NODE_DIR (system node untouched)"
  dist=https://nodejs.org/dist/latest-v24.x
  tmp=$(mktemp -d)
  curl -fsSL "$dist/SHASUMS256.txt" -o "$tmp/SHASUMS256.txt"
  file=$(grep -o 'node-v[0-9.]*-linux-x64\.tar\.xz' "$tmp/SHASUMS256.txt" | head -1)
  curl -fsSL "$dist/$file" -o "$tmp/$file"
  (cd "$tmp" && grep " $file\$" SHASUMS256.txt | sha256sum -c --quiet) || die "Node download checksum failed"
  mkdir -p "$NODE_DIR"
  tar -xJf "$tmp/$file" -C "$NODE_DIR" --strip-components=1
  rm -rf "$tmp"
fi
echo "node $("$NODE_DIR/bin/node" -v)"

# ---------------------------------------------------------------- PostgreSQL
if command -v psql >/dev/null 2>&1 && ls /etc/postgresql/*/main >/dev/null 2>&1; then
  say "Reusing existing PostgreSQL ($(psql --version))"
else
  say "Installing PostgreSQL 17 (official PostgreSQL apt repo)"
  apt-get install -y -qq postgresql-common >/dev/null
  /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y >/dev/null
  apt-get install -y -qq postgresql-17 >/dev/null
fi
systemctl enable --now postgresql >/dev/null
PG_PORT=$(sudo -u postgres psql -tAc "SHOW port" | tr -d '[:space:]')

# ---------------------------------------------------------------- user + folders
id "$APP_USER" >/dev/null 2>&1 || useradd --system --home-dir "$BASE" --shell /usr/sbin/nologin "$APP_USER"
mkdir -p "$SHARED/uploads"

# ---------------------------------------------------------------- secrets (first run only)
ENV_FILE="$SHARED/api.env"
if [ ! -f "$ENV_FILE" ]; then
  say "Creating database and secrets"
  DB_PASS=$(openssl rand -hex 24)
  ADMIN_PASS="Srl@$(openssl rand -hex 5)"
  sudo -u postgres psql -v ON_ERROR_STOP=1 -q <<SQL
DO \$\$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = '$DB_USER') THEN
    ALTER ROLE $DB_USER WITH LOGIN PASSWORD '$DB_PASS';
  ELSE
    CREATE ROLE $DB_USER WITH LOGIN PASSWORD '$DB_PASS';
  END IF;
END \$\$;
SQL
  sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" | grep -q 1 \
    || sudo -u postgres createdb -O "$DB_USER" "$DB_NAME"
  cat > "$ENV_FILE" <<ENV
NODE_ENV=production
HOST=127.0.0.1
PORT=$API_PORT
DATABASE_URL=postgresql://$DB_USER:$DB_PASS@127.0.0.1:$PG_PORT/$DB_NAME?schema=public
JWT_SECRET=$(openssl rand -hex 48)
JWT_EXPIRES_IN=7d
UPLOAD_DIR=$SHARED/uploads
# Plain-HTTP demo. Set to true (or delete) once the site is on HTTPS.
COOKIE_SECURE=false
WEB_ORIGIN=http://localhost:$WEB_PORT
SEED_ADMIN_NAME=Admin
SEED_ADMIN_EMAIL=admin@srl.local
SEED_ADMIN_PASSWORD=$ADMIN_PASS
ENV
  chmod 600 "$ENV_FILE"
  echo "$ADMIN_PASS" > "$SHARED/.first-admin-password"
  chmod 600 "$SHARED/.first-admin-password"
fi
chown -R "$APP_USER:$APP_USER" "$BASE"

# ---------------------------------------------------------------- memory for the build
avail_mb=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
if [ -z "$(swapon --show --noheadings)" ] && [ "$avail_mb" -lt 2048 ] && [ ! -f /swapfile ]; then
  say "Only ${avail_mb} MB RAM free – adding a 2 GB swap file for the build"
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# ---------------------------------------------------------------- code
say "Unpacking code"
rm -rf "$APP.new"
mkdir -p "$APP.new"
if [ -d "$SRC" ]; then
  (cd "$SRC" && tar --exclude=.git --exclude=node_modules --exclude=.next --exclude=dist --exclude=.env -cf - .) | tar -xf - -C "$APP.new"
else
  tar -xzf "$SRC" -C "$APP.new"
fi
chown -R "$APP_USER:$APP_USER" "$APP.new"

say "Building API"
as_app bash -c "cd '$APP.new/apps/api' && npm ci --no-audit --no-fund --loglevel=error && npx prisma generate >/dev/null && npm run build --silent"

say "Migrating database"
as_app bash -c "set -a && . '$ENV_FILE' && set +a && cd '$APP.new/apps/api' && npx prisma migrate deploy && npm run db:seed --silent"

say "Building web app (takes a few minutes)"
as_app bash -c "cd '$APP.new/apps/web' && npm ci --no-audit --no-fund --loglevel=error && NEXT_TELEMETRY_DISABLED=1 API_URL=http://127.0.0.1:$API_PORT npm run build --silent"

# ---------------------------------------------------------------- services
cat > /etc/systemd/system/srl-api.service <<UNIT
[Unit]
Description=SRL TMS API
After=network.target postgresql.service

[Service]
User=$APP_USER
WorkingDirectory=$APP/apps/api
EnvironmentFile=$ENV_FILE
ExecStart=$NODE_DIR/bin/node dist/main
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
UNIT

cat > /etc/systemd/system/srl-web.service <<UNIT
[Unit]
Description=SRL TMS web
After=network.target srl-api.service

[Service]
User=$APP_USER
WorkingDirectory=$APP/apps/web
Environment=NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 API_URL=http://127.0.0.1:$API_PORT
ExecStart=$NODE_DIR/bin/node node_modules/next/dist/bin/next start -p $WEB_PORT -H 127.0.0.1
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
UNIT

say "Switching to the new version"
systemctl stop srl-web srl-api 2>/dev/null || true
rm -rf "$APP.old"
[ -d "$APP" ] && mv "$APP" "$APP.old"
mv "$APP.new" "$APP"
systemctl daemon-reload
systemctl enable --now srl-api srl-web >/dev/null
systemctl restart srl-api srl-web

# ---------------------------------------------------------------- nginx
SITE=/etc/nginx/sites-available/srl-tms
set_env() { sed -i "s|^$1=.*|$1=$2|" "$ENV_FILE"; grep -q "^$1=" "$ENV_FILE" || echo "$1=$2" >> "$ENV_FILE"; }

if [ -n "$DOMAIN" ]; then
  # Name-based virtual host: shares port 80/443 with any other sites on this server.
  PUBLIC_PORT=80
  LISTEN="listen 80;
    listen [::]:80;"
  SERVER_NAME="$DOMAIN"
  if port_in_use 80 && ! ss -ltnpH '( sport = :80 )' | grep -q nginx; then
    die "Port 80 is held by a program other than Nginx (e.g. Apache) – cannot serve $DOMAIN."
  fi
else
  if [ -z "$PUBLIC_PORT" ]; then
    if [ -f "$SITE" ] && grep -q 'server_name _;' "$SITE"; then
      PUBLIC_PORT=$(grep -oE 'listen [0-9]+' "$SITE" | head -1 | awk '{print $2}')
    elif ! command -v nginx >/dev/null 2>&1; then
      port_in_use 80 && PUBLIC_PORT=8050 || PUBLIC_PORT=80
    else
      others=$(grep -lsE 'listen[[:space:]]+(\[::\]:)?80([[:space:];]|$)' /etc/nginx/sites-enabled/* /etc/nginx/conf.d/*.conf \
        | grep -vE '/(default|srl-tms)$' || true)
      if [ -n "$others" ] || { port_in_use 80 && ! ss -ltnpH '( sport = :80 )' | grep -q nginx; }; then
        PUBLIC_PORT=8050
      else
        PUBLIC_PORT=80
      fi
    fi
  fi
  LISTEN="listen $PUBLIC_PORT default_server;
    listen [::]:$PUBLIC_PORT default_server;"
  SERVER_NAME="_"
fi

say "Nginx: ${DOMAIN:-port $PUBLIC_PORT}"
command -v nginx >/dev/null 2>&1 || apt-get install -y -qq nginx >/dev/null
if [ -z "$DOMAIN" ] && [ "$PUBLIC_PORT" = 80 ] && [ -L /etc/nginx/sites-enabled/default ]; then
  rm /etc/nginx/sites-enabled/default   # stock "Welcome to nginx" page
fi
cat > "$SITE" <<NGINX
server {
    $LISTEN
    server_name $SERVER_NAME;
    client_max_body_size 12m;

    location / {
        proxy_pass http://127.0.0.1:$WEB_PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
    }
}
NGINX
ln -sf "$SITE" /etc/nginx/sites-enabled/srl-tms
nginx -t -q
systemctl enable --now nginx >/dev/null
systemctl reload nginx

if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  ufw allow "$PUBLIC_PORT/tcp" >/dev/null
  if [ -n "$DOMAIN" ]; then ufw allow 443/tcp >/dev/null; fi
fi

# ---------------------------------------------------------------- HTTPS (domain only)
HTTPS=no
if [ -n "$DOMAIN" ]; then
  MY_IPS=" $(hostname -I) "
  DNS_IP=$(getent ahostsv4 "$DOMAIN" | awk 'NR==1 {print $1}' || true)
  if [ -z "$DNS_IP" ] || [[ "$MY_IPS" != *" $DNS_IP "* ]]; then
    warn "DNS for $DOMAIN points to '${DNS_IP:-nothing}', not this server ($(hostname -I | awk '{print $1}'))."
    warn "Site is set up on plain HTTP. Re-run this script once the DNS A record has updated to get HTTPS."
  else
    say "HTTPS certificate for $DOMAIN (Let's Encrypt)"
    command -v certbot >/dev/null 2>&1 || apt-get install -y -qq certbot python3-certbot-nginx >/dev/null
    if certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email \
         --redirect --keep-until-expiring; then
      HTTPS=yes
    else
      warn "Certificate request failed – the site stays on HTTP. Check that ports 80 and 443 are open."
    fi
  fi
fi

if [ "$HTTPS" = yes ]; then
  set_env COOKIE_SECURE true
  set_env WEB_ORIGIN "https://$DOMAIN"
else
  set_env COOKIE_SECURE false
fi
systemctl restart srl-api

# ---------------------------------------------------------------- check
say "Checking"
for i in $(seq 1 30); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$WEB_PORT/login" || true)
  [ "$code" = 200 ] && break
  sleep 2
done
[ "$code" = 200 ] || { journalctl -u srl-api -u srl-web -n 40 --no-pager; die "App did not come up (HTTP $code)."; }

if [ "$HTTPS" = yes ]; then
  URL="https://$DOMAIN"
elif [ -n "$DOMAIN" ]; then
  URL="http://$DOMAIN"
else
  URL="http://$(hostname -I | awk '{print $1}')"; [ "$PUBLIC_PORT" = 80 ] || URL="$URL:$PUBLIC_PORT"
fi
printf '\n\033[1;32mSRL TMS is live:  %s\033[0m\n' "$URL"
if [ -f "$SHARED/.first-admin-password" ]; then
  echo "Login:  admin@srl.local  /  $(cat "$SHARED/.first-admin-password")"
  echo "(Change it in Settings → My account. Delete $SHARED/.first-admin-password afterwards.)"
fi
echo "Logs:   journalctl -u srl-api -u srl-web -f"
