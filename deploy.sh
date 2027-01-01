#!/usr/bin/env bash
# Puts Elvo online on an Ubuntu or Debian server, with Python, Nginx and HTTPS. No Docker.
#
#   First time:  sudo bash deploy.sh      (asks for the domain, accounts and keys, unless .env is already here)
#   Update:      git pull && sudo bash deploy.sh
#
# Safe to run again: the settings (.env), the saved data and the certificate are kept.
# If port 8000 is taken on this server:  sudo HOST_PORT=8010 bash deploy.sh

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

HOST_PORT="${HOST_PORT:-8000}"
SITE=/etc/nginx/sites-available/elvo
APP=/opt/elvo-app        # the copy of the code that runs
DATA=/var/lib/elvo       # the database, and a copy of it from before each update
UNIT=/etc/systemd/system/elvo.service

say()  { printf '\n==> %s\n' "$*"; }
stop() { printf '\nSTOPPED: %s\n' "$*" >&2; exit 1; }
setting() { sed -n "s/^[[:space:]]*$1[[:space:]]*=//p" .env | tail -1 | sed -E "s/^[[:space:]\"']+//; s/[[:space:]\"']+\$//"; }
ask() {  # name, question, "secret" to hide the typing
    local value=""
    while [ -z "$value" ]; do
        if [ "${3:-}" = secret ]; then read -rsp "$2: " value; echo; else read -rp "$2: " value; fi
    done
    printf -v "$1" '%s' "$value"
}

[ "$(id -u)" = 0 ] || stop "Run it with sudo:  sudo bash deploy.sh"
command -v apt-get >/dev/null || stop "This script is for Ubuntu or Debian."
[ -f server.py ] && [ -d web ] || stop "Keep deploy.sh in the project folder, next to server.py."
[ "$PWD" != "$APP" ] || stop "Put the project in another folder than $APP."
[[ "$HOST_PORT" =~ ^[0-9]+$ ]] || stop "HOST_PORT must be a number."

# ---- 1. settings
if [ ! -f .env ]; then
    say "Settings (Yash gives you these values; the keys are not shown while you paste them)"
    ask domain   "Domain, without https:// (for example elvo.example.com)"
    ask accounts "Accounts, as name:password,name2:password2 (passwords of 12 or more characters)" secret
    ask inworld  "INWORLD_API_KEY" secret
    read -rp "INWORLD_VOICE (Enter for the standard voice): " voice
    ask groq     "GROQ_API_KEY" secret
    read -rsp "OPENROUTER_API_KEY (Enter to skip): " openrouter; echo
    (umask 077; cat > .env <<EOF
APP_DOMAIN=$domain
TEST_ACCOUNTS=$accounts
DAILY_LIMIT=500
RIVA_ANIMATION=true
APP_LANGUAGES=en,fr,ar
ELEVEN_VOICE=false
ELEVEN_LISTENING=false
INWORLD_MODEL=flash
INWORLD_VOICE=$voice
INWORLD_API_KEY=$inworld
GROQ_API_KEY=$groq
OPENROUTER_API_KEY=$openrouter
EOF
    )
fi
chmod 600 .env
DOMAIN="$(setting APP_DOMAIN)"
[[ "$DOMAIN" =~ ^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$ ]] || stop "APP_DOMAIN in .env must be a domain such as elvo.example.com, without https:// or a path."
[ -n "$(setting TEST_ACCOUNTS)" ] || stop "TEST_ACCOUNTS in .env is empty. Add name:password, with a password of 12 or more characters."

# ---- 2. programs
say "Installing what is missing"
export DEBIAN_FRONTEND=noninteractive
packages=(python3 curl ca-certificates nginx certbot python3-certbot-nginx)
apt-get update -q
apt-get install -y -q "${packages[@]}"
systemctl enable --now nginx || stop "Nginx did not start. Another program may be using port 80: sudo ss -ltnp | grep ':80 '"

python3 -c 'import sys; sys.exit(sys.version_info < (3, 10))' || stop "Elvo needs Python 3.10 or newer: Ubuntu 22.04, Debian 12 or later."

# ---- 3. the app. It runs as its own user, who can change nothing but the saved data
say "Installing Elvo"
id elvo >/dev/null 2>&1 || useradd --system --home-dir "$DATA" --shell /usr/sbin/nologin elvo
rm -rf "$APP.new"
install -d -m 755 "$APP.new"
cp -r ./*.py phrases.json web fixed_lines "$APP.new/"
chmod -R u=rwX,go=rX "$APP.new"
install -m 640 -g elvo .env "$APP.new/.env"

systemctl stop elvo 2>/dev/null || true
if command -v ss >/dev/null && [ -n "$(ss -Hltn "sport = :$HOST_PORT")" ]; then
    systemctl start elvo 2>/dev/null || true
    stop "Another program uses port $HOST_PORT. Choose another one:  sudo HOST_PORT=8010 bash deploy.sh"
fi
install -d -m 700 -o elvo -g elvo "$DATA"
[ ! -f "$DATA/elvo.db" ] || install -m 600 "$DATA/elvo.db" "$DATA/elvo-before-update.db"
rm -rf "$APP"
mv "$APP.new" "$APP"

say "Starting Elvo"
cat > "$UNIT" <<EOF
[Unit]
Description=Elvo
After=network-online.target
Wants=network-online.target

[Service]
User=elvo
WorkingDirectory=$APP
ExecStart=/usr/bin/python3 server.py
Environment=PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PORT=$HOST_PORT DATA_DIR=$DATA LISTEN_ON=127.0.0.1
Restart=always
RestartSec=3
KillSignal=SIGINT
TimeoutStopSec=10
NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true
ProtectSystem=strict
ReadWritePaths=$DATA

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable -q elvo
systemctl start elvo
healthy=""
for _ in $(seq 20); do
    if curl -fs -o /dev/null --max-time 2 "http://127.0.0.1:$HOST_PORT/health"; then healthy=yes; break; fi
    sleep 1
done
journalctl -u elvo -n 12 --no-pager -o cat || true
[ "$healthy" ] || stop "Elvo does not answer. The reason is in the lines above. Correct .env, then run this script again."

# ---- 4. Nginx. A site that is already right is left alone, because certbot adds the HTTPS lines to it
if ! grep -qsF "server_name $DOMAIN;" "$SITE" || ! grep -qsF "127.0.0.1:$HOST_PORT;" "$SITE"; then
    say "Setting up Nginx for $DOMAIN"
    ipv6=""
    grep -qs . /proc/net/if_inet6 && ipv6="listen [::]:80;"  # without this line, visitors on IPv6 get the standard page of Nginx
    cat > "$SITE" <<EOF
server {
    listen 80;
    $ipv6
    server_name $DOMAIN;
    client_max_body_size 5m;

    location / {
        proxy_pass http://127.0.0.1:$HOST_PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_buffering off;
        proxy_read_timeout 120s;
    }
}
EOF
fi
ln -sfn "$SITE" /etc/nginx/sites-enabled/elvo
nginx -t
systemctl reload nginx

# ---- 5. HTTPS. Without it, browsers do not allow the microphone
if ! grep -q "ssl_certificate " "$SITE"; then
    say "Getting the HTTPS certificate (certbot may ask for an email address and to accept its terms)"
    certbot --nginx --redirect --keep-until-expiring -d "$DOMAIN" \
        || stop "Elvo runs, but there is no HTTPS yet. Check that $DOMAIN points to this server and that ports 80 and 443 are open, then run this script again."
fi

say "Done. Open https://$DOMAIN"
echo "Logs:     sudo journalctl -u elvo -f"
echo "Restart:  sudo systemctl restart elvo   (after a change in .env, run this script again instead)"
echo "The saved data is in $DATA. Do not delete it."
