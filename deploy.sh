#!/usr/bin/env bash
# Starts or restarts Elvo on the dev server:  ./deploy.sh

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

export APP_DOMAIN=api-elvo.nyusoft.in
export PORT=4182
export LISTEN_ON=127.0.0.1
export DATA_DIR="$HOME/elvo-data"
export PYTHONUNBUFFERED=1
LOG="$HOME/elvo.log"
PID="$HOME/elvo.pid"

stop() { echo "STOPPED: $*" >&2; exit 1; }
# Only a number that still belongs to Elvo: after a reboot another program may have it.
running() { [ -s "$PID" ] && tr '\0' ' ' 2>/dev/null < "/proc/$(cat "$PID")/cmdline" | grep -q 'python3 server.py'; }

[ -d "$HOME/domains" ] || stop "This script is for the dev server. On your own computer run:  python3 server.py"
mkdir -p -m 700 "$DATA_DIR"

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
