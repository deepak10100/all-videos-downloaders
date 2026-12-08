#!/usr/bin/env bash
# AllVideoSaver container entrypoint
# Starts the local loopback-only bgutil PO Token HTTP provider (127.0.0.1:4416)
# for YouTube anti-bot Proof-of-Origin tokens (set DISABLE_POT_SERVER=1 to skip),
# then launches the Express server with graceful SIGTERM/SIGINT forwarding.
set -euo pipefail

POT_DIR="/opt/bgutil-pot"
POT_MAIN="${POT_DIR}/build/main.js"
POT_PORT="${POT_SERVER_PORT:-4416}"
POT_HEAP="${POT_MAX_HEAP_MB:-192}"
if ! [[ "${POT_HEAP}" =~ ^[0-9]+$ ]] || [ "${POT_HEAP}" -lt 64 ] || [ "${POT_HEAP}" -gt 2048 ]; then
  POT_HEAP=192
fi
POT_LOOP_PID=""
APP_PID=""

cleanup() {
  if [ -n "${APP_PID}" ] && kill -0 "${APP_PID}" 2>/dev/null; then
    kill -TERM "${APP_PID}" 2>/dev/null || true
    wait "${APP_PID}" 2>/dev/null || true
  fi
  if [ -n "${POT_LOOP_PID}" ] && kill -0 "${POT_LOOP_PID}" 2>/dev/null; then
    kill -TERM "${POT_LOOP_PID}" 2>/dev/null || true
    pkill -TERM -P "${POT_LOOP_PID}" 2>/dev/null || true
  fi
}
trap cleanup TERM INT

if [ "${DISABLE_POT_SERVER:-0}" != "1" ] && [ -z "${YOUTUBE_POT_PROVIDER_URL:-}" ] && [ -f "${POT_MAIN}" ]; then
  echo "[entrypoint] Starting loopback bgutil PO token server on 127.0.0.1:${POT_PORT}..."
  (
    backoff=3
    while true; do
      node --max-old-space-size="${POT_HEAP}" "${POT_MAIN}" --host 127.0.0.1 --port "${POT_PORT}" \
        2>&1 | sed -u 's/^/[pot] /' || true
      echo "[entrypoint] bgutil PO token server exited; restarting in ${backoff}s..." >&2
      sleep "${backoff}"
      if [ "${backoff}" -lt 30 ]; then
        backoff=$((backoff + 5))
      fi
    done
  ) &
  POT_LOOP_PID=$!

  # Wait briefly (max ~4s) for /ping so the first health check reports potServerReady: true
  for _ in 1 2 3 4 5 6 7 8; do
    if node -e "fetch('http://127.0.0.1:${POT_PORT}/ping').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then
      echo "[entrypoint] bgutil PO token server is READY on 127.0.0.1:${POT_PORT}"
      break
    fi
    sleep 0.5
  done
elif [ "${DISABLE_POT_SERVER:-0}" = "1" ]; then
  echo "[entrypoint] Local bgutil PO token server disabled (DISABLE_POT_SERVER=1)."
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
node "${SCRIPT_DIR}/server/index.js" &
APP_PID=$!
wait "${APP_PID}"
EXIT_CODE=$?
cleanup
exit "${EXIT_CODE}"
