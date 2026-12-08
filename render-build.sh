#!/usr/bin/env bash
# Build script if you choose Render's Native Node runtime instead of Docker.
# Recommended Render option is Docker (see Dockerfile / render.yaml), which includes
# Node 22 + system FFmpeg + yt-dlp[default,curl-cffi] (EJS solver + TLS impersonation).
# If using Native Node on Render, set environment variable: NODE_VERSION=22
set -euo pipefail

echo "==> Installing backend dependencies..."
npm --prefix server ci --omit=dev --no-audit --no-fund

echo "==> Installing frontend dependencies & building React app..."
npm --prefix client ci --no-audit --no-fund
npm --prefix client run build

echo "==> Downloading latest standalone yt-dlp Linux binary..."
mkdir -p server/bin
curl -fsSL https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux -o server/bin/yt-dlp
chmod a+rx server/bin/yt-dlp

echo "==> Verifying yt-dlp..."
./server/bin/yt-dlp --version

echo "==> Build complete! Start command: node server/index.js"
