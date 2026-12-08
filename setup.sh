#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
echo "==> Setting up AllVideoSaver in $ROOT_DIR"

if ! command -v yt-dlp >/dev/null 2>&1; then
  echo "==> Installing yt-dlp via pip..."
  python3 -m pip install --upgrade yt-dlp
else
  echo "==> yt-dlp found: $(yt-dlp --version)"
fi

echo "==> Installing backend dependencies..."
npm --prefix "$ROOT_DIR/server" install

echo "==> Installing frontend dependencies..."
npm --prefix "$ROOT_DIR/client" install

echo "==> Building React frontend..."
npm --prefix "$ROOT_DIR/client" run build

echo "==> Done! Run 'npm start' inside $ROOT_DIR to launch on port 3000."
