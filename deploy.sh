#!/usr/bin/env bash
# Starts or restarts Elvo on the dev server, as the normal user. Nothing is installed.
#
#   ./deploy.sh                   start or restart
#   git pull && ./deploy.sh       update
#
# The code runs in ~/elvo, the saved data is in ~/elvo-data and the log is ~/elvo.log.
# The first run moves the project there if it is in public_html, where the keys in .env could be read from the internet.

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

DOMAIN=elvo.nyusoft.in
PORT=4081
APP="$HOME/elvo"
DATA="$HOME/elvo-data"
LOG="$HOME/elvo.log"
PID="$HOME/elvo.pid"

stop() { printf 'STOPPED: %s\n' "$*" >&2; exit 1; }
# Only a number that still belongs to Elvo: after a reboot another program may have it.
running() { [ -s "$PID" ] && tr '\0' ' ' 2>/dev/null < "/proc/$(cat "$PID")/cmdline" | grep -q 'python3 server.py'; }

[ "$(id -u)" != 0 ] || stop "Run it as the normal user, not as root."
[ -d "$HOME/domains" ] || stop "This script is for the dev server. On your own computer run:  python3 server.py"
[ -f .env ] || [ -f "$APP/.env" ] || stop "There is no .env in $PWD."

# ---- 1. out of the public folder
if [[ "$PWD/" == */public_html/* ]]; then
    if [ ! -e "$APP" ]; then
        [ -d .git ] && [ -f .env ] || stop "$PWD needs both .git and .env. Nothing was moved."
        for file in .env .git/config; do  # 200 means that anyone could read it
            code="$(curl -s -o /dev/null --max-time 10 -w '%{http_code}' "https://$(basename "$(dirname "$PWD")")/$file" || true)"
            echo "Public check $file: $code"
        done
        mkdir -m 700 "$APP"
        mv .git .env "$APP/"
        git -C "$APP" checkout -q -f
        echo "Moved to $APP"
    else
        stop "Elvo is already in $APP. Run:  cd $APP && ./deploy.sh"
    fi
fi
[ "$PWD" = "$APP" ] || cd "$APP" || stop "$APP is missing."
[ -f server.py ] && [ -f .env ] || stop "$APP needs both server.py and .env."

# ---- 2. settings
if grep -q '^APP_DOMAIN=' .env; then
    sed -i "s/^APP_DOMAIN=.*/APP_DOMAIN=$DOMAIN/" .env
else
    printf '\nAPP_DOMAIN=%s\n' "$DOMAIN" >> .env
fi
chmod 600 .env
mkdir -p -m 700 "$DATA"

# ---- 3. restart
if running; then
    kill "$(cat "$PID")"
    for _ in $(seq 10); do running || break; sleep 1; done
    ! running || stop "The old Elvo does not stop. Its process number is $(cat "$PID")."
fi
PORT=$PORT LISTEN_ON=127.0.0.1 DATA_DIR="$DATA" PYTHONUNBUFFERED=1 nohup python3 server.py > "$LOG" 2>&1 < /dev/null &
echo $! > "$PID"

healthy=""
for _ in $(seq 20); do
    sleep 1
    running || break
    if curl -fs -o /dev/null --max-time 2 "http://127.0.0.1:$PORT/health"; then healthy=yes; break; fi
done
cat "$LOG"
[ "$healthy" ] || stop "Elvo did not start. The reason is in the lines above."
echo "Elvo runs on http://127.0.0.1:$PORT for https://$DOMAIN"
