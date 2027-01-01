#!/usr/bin/env bash
# Starts or restarts Elvo on the dev server:  ./deploy.sh

set -euo pipefail
umask 077  # the log, the data and the key are only for this user
cd "$(dirname "${BASH_SOURCE[0]}")"

export APP_DOMAIN=elvo.nyusoft.in
export PORT=4081
export LISTEN_ON=127.0.0.1
export DATA_DIR="$HOME/elvo-data"
export PYTHONUNBUFFERED=1
LOG="$HOME/elvo.log"
PID="$HOME/elvo.pid"
KEY="$HOME/elvo-data.key"

stop() { echo "STOPPED: $*" >&2; exit 1; }
# Only a number that still belongs to Elvo: after a reboot another program may have it.
running() { [ -s "$PID" ] && tr '\0' ' ' 2>/dev/null < "/proc/$(cat "$PID")/cmdline" | grep -q 'python3 server.py'; }

[ -d "$HOME/domains" ] || stop "This script is for the dev server. On your own computer run:  python3 server.py"
mkdir -p -m 700 "$DATA_DIR"
chmod 700 "$DATA_DIR"
[ ! -f .env ] || chmod 600 .env

# The saved data is encrypted with this key. It is made once. Keep a copy somewhere safe, not beside the data: without it the data cannot be read.
python3 -c 'import cryptography' 2>/dev/null || stop "The package cryptography is missing. The old Elvo still runs. Ask the admin for:  sudo apt install python3-cryptography"
if [ ! -s "$KEY" ]; then
    python3 -c 'import secrets; print(secrets.token_hex(32))' > "$KEY"
    echo "A new key for the saved data is in $KEY. Keep a copy of it somewhere safe."
fi
DATA_KEY="$(cat "$KEY")"
export DATA_KEY

# Stop the old one
if running; then
    kill "$(cat "$PID")"
    for _ in $(seq 10); do running || break; sleep 1; done
    ! running || stop "The old Elvo does not stop. Its process number is $(cat "$PID")."
fi

# Start the new one
nohup python3 server.py > "$LOG" 2>&1 < /dev/null &
echo $! > "$PID"

# Check it
healthy=""
for _ in $(seq 20); do
    sleep 1
    running || break
    if curl -fs -o /dev/null --max-time 2 "http://127.0.0.1:$PORT/health"; then healthy=yes; break; fi
done
cat "$LOG"
[ "$healthy" ] || stop "Elvo did not start. The reason is in the lines above."
echo "Elvo runs on http://127.0.0.1:$PORT for https://$APP_DOMAIN"
