#!/usr/bin/env bash
# Puts Elvo on a dev server (Ubuntu or Debian): Docker runs the app, nginx gives it an https address.
# Https is needed: without it the browser blocks the microphone and the sign-in does not stay.
#
#   sudo ./setup.sh elvo-dev.example.com you@example.com   a domain that points to this server, with a free Let's Encrypt certificate
#   sudo ./setup.sh 203.0.113.10                           only an IP address: https on port 8443, and the browser shows a warning once
#
# Run the same command again to update the app. The saved data stays, and a copy of it is made first.
# Other settings: APP_PORT (8000, only open inside the server), HTTPS_PORT (8443, only with an IP address), such as
#   sudo APP_PORT=8010 ./setup.sh elvo-dev.example.com you@example.com

set -Eeuo pipefail
cd "$(dirname "$(readlink -f "$0")")"

NAME=elvo
APP_PORT=${APP_PORT:-8000}
HTTPS_PORT=${HTTPS_PORT:-8443}
DATA=/var/lib/$NAME/data
BACKUPS=/var/lib/$NAME/backups
CERTS=/etc/ssl/$NAME
WEBROOT=/var/www/$NAME
SITE=/etc/nginx/conf.d/$NAME.conf
KEEP_BACKUPS=10

say() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33mNote: %s\033[0m\n' "$*"; }
stop() { printf '\n\033[1;31mStopped: %s\033[0m\n' "$*" >&2; exit 1; }
trap 'printf "\n\033[1;31mStopped: line %s of setup.sh did not work.\033[0m\n" "$LINENO" >&2' ERR

in_use() { [ -n "$(ss -Hltn "sport = :$1")" ]; }
exists() { docker container inspect "$1" >/dev/null 2>&1; }
running() { [ "$(docker container inspect -f '{{.State.Running}}' "$1" 2>/dev/null)" = true ]; }
answers() {  # waits up to 30 seconds until the app is running
    for _ in {1..30}; do
        ! curl -fsS -m 3 "http://127.0.0.1:$APP_PORT/health" >/dev/null 2>&1 || return 0
        sleep 1
    done
    return 1
}
setting() { sed -nE "s/\r$//; s/^[[:space:]]*$1[[:space:]]*=[[:space:]]*//p" .env | tail -n 1 | sed -E "s/[[:space:]]+$//; s/^[\"']+//; s/[\"']+$//"; }

# ---- checks, before anything is changed

ADDRESS=${1:-}
EMAIL=${2:-}
[ -n "$ADDRESS" ] || stop "give the address, such as: sudo ./setup.sh elvo-dev.example.com you@example.com"
[ "$(id -u)" = 0 ] || stop "run it with sudo."
command -v apt-get >/dev/null || stop "this script is for Ubuntu and Debian."
[ -f Dockerfile ] && [ -f server.py ] || stop "setup.sh must be in the project folder, next to server.py."
ADDRESS=${ADDRESS,,}
if [[ $ADDRESS =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; then
    BY_IP=true
elif [[ $ADDRESS =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]([a-z0-9-]*[a-z0-9])$ ]]; then
    BY_IP=false
else
    stop "\"$ADDRESS\" is not a domain or an IP address. Leave out https:// and the slash at the end."
fi

if [ ! -f .env ]; then
    install -m 600 -o "${SUDO_UID:-0}" -g "${SUDO_GID:-0}" .env.example .env
    stop "there was no .env, so it was made from .env.example. Put your keys in it (nano .env), then run the same command again."
fi
chmod 600 .env

if ! systemctl is-active --quiet nginx 2>/dev/null; then
    for port in 80 443; do
        ! in_use "$port" || stop "another program than nginx uses port $port. See which one: sudo ss -ltnp 'sport = :$port'"
    done
fi
if ! { command -v docker >/dev/null && running "$NAME"; } && in_use "$APP_PORT"; then
    stop "port $APP_PORT is taken by another program. Choose another: sudo APP_PORT=8010 ./setup.sh $*"
fi
if ! $BY_IP && [ -d /etc/nginx ]; then  # do not take the address away from another project on this server
    other=$(grep -RlE "^[^#]*server_name[^;#]*[[:space:]]${ADDRESS//./\\.}[[:space:];]" /etc/nginx/sites-enabled /etc/nginx/conf.d 2>/dev/null | grep -vxF "$SITE" | head -n 1 || true)
    [ -z "$other" ] || stop "$ADDRESS is already used in $other."
fi
if $BY_IP && in_use "$HTTPS_PORT" && ! grep -qs "listen $HTTPS_PORT ssl" "$SITE"; then
    stop "port $HTTPS_PORT is taken by another program. Choose another: sudo HTTPS_PORT=9443 ./setup.sh $*"
fi

# ---- programs

say "Installing what is missing"
packages=(nginx curl openssl ca-certificates)
command -v docker >/dev/null || packages+=(docker.io)
$BY_IP || packages+=(certbot)
missing=()
for package in "${packages[@]}"; do
    dpkg-query -W -f '${Status}' "$package" 2>/dev/null | grep -q "ok installed" || missing+=("$package")
done
if [ ${#missing[@]} -gt 0 ]; then
    apt-get update -q
    DEBIAN_FRONTEND=noninteractive apt-get install -y -q "${missing[@]}"
fi
systemctl enable --now docker nginx

# ---- sign-in

ACCOUNT=
if [ -z "$(setting TEST_ACCOUNTS)" ]; then
    if [ -z "$(setting APP_PASSWORD)" ]; then
        password=$(openssl rand -hex 8)
        printf '\nTEST_ACCOUNTS=demo:%s\n' "$password" >>.env
        ACCOUNT="name demo, password $password (saved in .env as TEST_ACCOUNTS)"
    else
        warn "TEST_ACCOUNTS is empty in .env, so the app has one shared password (APP_PASSWORD) and NO parent page. For the parent page, add TEST_ACCOUNTS=name:a-long-password and run this again."
    fi
fi

# ---- the app

say "Building the app"
docker build -t "$NAME" .

say "Starting the app"
install -d -m 700 "/var/lib/$NAME" "$BACKUPS"
install -d -m 700 -o 65534 -g 65534 "$DATA"  # the user "nobody" of the Dockerfile
clean=$(mktemp)
trap 'rm -f "$clean"' EXIT
# Docker reads quotes and spaces as a part of the value, the app does not.
sed -E "1s/^\xEF\xBB\xBF//; s/\r$//; /^[[:space:]]*#/d; /=/!d; s/^[[:space:]]*([A-Za-z0-9_]+)[[:space:]]*=[[:space:]]*/\1=/; s/[[:space:]]+$//; s/=[\"']+/=/; s/[\"']+$//" .env >"$clean"

old=$NAME-old
if exists "$NAME"; then
    ! exists "$old" || docker rm -f "$old" >/dev/null
    docker stop "$NAME" >/dev/null
    docker rename "$NAME" "$old"
fi
if [ -f "$DATA/elvo.db" ]; then  # copied while the app is stopped, so the copy is complete
    install -m 600 "$DATA/elvo.db" "$BACKUPS/elvo-$(date +%Y%m%d-%H%M%S).db"
    find "$BACKUPS" -name 'elvo-*.db' | sort -r | tail -n +$((KEEP_BACKUPS + 1)) | xargs -r rm -f --
fi

healthy=false
if docker run -d --name "$NAME" --init --restart unless-stopped --log-opt max-size=10m --log-opt max-file=3 \
    --env-file "$clean" -e PORT=8000 -e DATA_DIR=/data -e APP_DOMAIN="$ADDRESS" \
    -v "$DATA:/data" -p "127.0.0.1:$APP_PORT:8000" "$NAME" >/dev/null && answers; then
    healthy=true
fi
if ! $healthy; then
    docker logs --tail 30 "$NAME" 2>&1 || true
    docker rm -f "$NAME" >/dev/null 2>&1 || true
    if exists "$old"; then
        docker rename "$old" "$NAME"
        docker start "$NAME" >/dev/null
        APP_PORT=$(docker port "$NAME" 8000/tcp | head -n 1 | sed 's/.*://')  # it may have had another port
        answers || stop "the new version did not start, and the version before it does not answer either. See: sudo docker logs $NAME"
        stop "the new version did not start, so the version before it runs again. The reason is above."
    fi
    stop "the app did not start. The reason is above. It is often a setting in .env."
fi
! exists "$old" || docker rm "$old" >/dev/null
docker image prune -f --filter dangling=true >/dev/null

# ---- https

write_site() {  # the port, the certificate and its key. Without them: only port 80, to get the certificate
    {
        echo "# Written by setup.sh of Elvo. Changes here are lost when it runs again."
        if ! $BY_IP; then
            cat <<NGINX
server {
    listen 80;
    server_name $ADDRESS;
    location /.well-known/acme-challenge/ { root $WEBROOT; }
    location / { return 301 https://\$host\$request_uri; }
}
NGINX
        fi
        if [ $# = 3 ]; then
            cat <<NGINX
server {
    listen $1 ssl;
    server_name $ADDRESS;
    ssl_certificate $2;
    ssl_certificate_key $3;
    ssl_protocols TLSv1.2 TLSv1.3;
    client_max_body_size 20m;
    location / {
        proxy_pass http://127.0.0.1:$APP_PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header Connection "";
        proxy_buffering off;  # the speech is sent in pieces, and each must arrive at once
        proxy_read_timeout 120s;
    }
}
NGINX
        fi
    } >"$SITE.new"
    [ ! -f "$SITE" ] || cp "$SITE" "$SITE.before"
    mv "$SITE.new" "$SITE"
    if ! nginx -t; then  # the other sites on this server must go on working
        if [ -f "$SITE.before" ]; then mv "$SITE.before" "$SITE"; else rm -f "$SITE"; fi
        stop "nginx does not accept its settings, so they were put back. The reason is above."
    fi
    rm -f "$SITE.before"
    systemctl reload nginx
}

say "Setting up https"
if command -v ufw >/dev/null && ufw status | grep -q "^Status: active"; then
    if $BY_IP; then ufw allow "$HTTPS_PORT/tcp"; else ufw allow 80/tcp; ufw allow 443/tcp; fi
fi
if $BY_IP; then
    install -d -m 700 "$CERTS"
    if [ ! -f "$CERTS/$ADDRESS.crt" ] || ! openssl x509 -checkend 2592000 -noout -in "$CERTS/$ADDRESS.crt" >/dev/null; then
        openssl req -x509 -newkey rsa:2048 -nodes -days 825 -subj "/CN=$ADDRESS" -addext "subjectAltName=IP:$ADDRESS" \
            -keyout "$CERTS/$ADDRESS.key" -out "$CERTS/$ADDRESS.crt" 2>/dev/null
    fi
    write_site "$HTTPS_PORT" "$CERTS/$ADDRESS.crt" "$CERTS/$ADDRESS.key"
    URL=https://$ADDRESS:$HTTPS_PORT
else
    live=/etc/letsencrypt/live/$ADDRESS
    install -d "$WEBROOT"
    if [ ! -f "$live/fullchain.pem" ]; then
        write_site
        if [ -n "$EMAIL" ]; then contact=(-m "$EMAIL"); else contact=(--register-unsafely-without-email); fi
        certbot certonly --webroot -w "$WEBROOT" -d "$ADDRESS" --cert-name "$ADDRESS" -n --agree-tos "${contact[@]}" --deploy-hook "systemctl reload nginx" ||
            stop "no certificate. $ADDRESS must point to this server, and ports 80 and 443 must be open to the internet. Then run this again. The app itself runs already."
    fi
    write_site 443 "$live/fullchain.pem" "$live/privkey.pem"
    URL=https://$ADDRESS
fi

curl -fsSk -m 10 --retry 5 --retry-delay 1 --retry-all-errors --connect-to "::127.0.0.1:" "$URL/health" >/dev/null || stop "the app runs, but nginx does not reach it. See: sudo tail /var/log/nginx/error.log"

say "Elvo is online: $URL"
[ -z "$ACCOUNT" ] || echo "Sign in:  $ACCOUNT"
! $BY_IP || echo "Warning:  the browser says the connection is not private. Choose Advanced, then Proceed."
cat <<DONE
Open:     $($BY_IP && echo "port $HTTPS_PORT" || echo "ports 80 and 443") must also be open in the firewall of your hosting company
Logs:     sudo docker logs -f $NAME
Restart:  sudo docker restart $NAME      (after a change in .env, run setup.sh again instead)
Data:     $DATA/elvo.db, copies in $BACKUPS
Update:   get the new code, then run the same command again
DONE
