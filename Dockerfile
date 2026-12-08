# ==========================================================================
# AllVideoSaver — Production Dockerfile (Railway.app & Render.com ready)
# Railway & Render both auto-detect this root Dockerfile and inject PORT.
# Multi-stage build:
#   1. client-builder : React/Vite frontend
#   2. pot-builder    : bgutil-ytdlp-pot-provider v2.0.2 loopback server
#                       (mints YouTube Proof-of-Origin tokens locally)
#   3. runtime        : Node 22 LTS Bookworm Slim + Express + FFmpeg
#                       + Python 3 venv with yt-dlp[default,curl-cffi]
#                       (yt-dlp-ejs + Chrome TLS impersonation)
#                       + matching bgutil-ytdlp-pot-provider==2.0.2 plugin
# ==========================================================================

ARG BGUTIL_VERSION=2.0.2

# Stage 1: Build React frontend
FROM node:22-bookworm-slim AS client-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci --no-audit --no-fund
COPY client/ ./
RUN npm run build

# Stage 2: Build bgutil PO Token HTTP server (pinned to match Python plugin)
FROM node:22-bookworm-slim AS pot-builder
ARG BGUTIL_VERSION
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /tmp/pot-src
RUN curl --retry 3 --retry-delay 2 -fsSL \
      "https://github.com/Brainicism/bgutil-ytdlp-pot-provider/archive/refs/tags/${BGUTIL_VERSION}.tar.gz" \
    | tar -xz --strip-components=1 \
  && mv server /opt/bgutil-pot \
  && rm -rf /tmp/pot-src
WORKDIR /opt/bgutil-pot
RUN npm ci --no-audit --no-fund \
  && npx tsc \
  && npm prune --omit=dev \
  && test -f /opt/bgutil-pot/build/main.js

# Stage 3: Production runtime (Node 22 satisfies yt-dlp >= 22 JS runtime requirement!)
FROM node:22-bookworm-slim AS runtime
ARG BGUTIL_VERSION

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    ffmpeg \
    procps \
    python3 \
    python3-pip \
    python3-venv \
  && python3 -m venv /opt/ytdlp-venv \
  && /opt/ytdlp-venv/bin/pip install --no-cache-dir --upgrade pip \
  && /opt/ytdlp-venv/bin/pip install --no-cache-dir --prefer-binary \
      "yt-dlp[default,curl-cffi]" \
      "bgutil-ytdlp-pot-provider==${BGUTIL_VERSION}" \
  && ln -sf /opt/ytdlp-venv/bin/yt-dlp /usr/local/bin/yt-dlp \
  && chmod -R a+rX /opt/ytdlp-venv \
  && /usr/local/bin/yt-dlp --version \
  && /opt/ytdlp-venv/bin/python3 -c "import yt_dlp, yt_dlp_ejs, curl_cffi, yt_dlp_plugins.extractor.getpot_bgutil_http; print('yt-dlp + ejs + curl_cffi + bgutil-pot OK')" \
  && rm -rf /var/lib/apt/lists/*

COPY --from=pot-builder --chown=node:node /opt/bgutil-pot /opt/bgutil-pot

WORKDIR /app

COPY package.json ./
COPY server/package*.json ./server/
RUN npm --prefix server ci --omit=dev --no-audit --no-fund

COPY server/ ./server/
COPY docker-entrypoint.sh ./docker-entrypoint.sh
COPY --from=client-builder /app/client/dist ./client/dist

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=10000
ENV POT_MAX_HEAP_MB=160
ENV FFMPEG_PATH=/usr/bin/ffmpeg
ENV YTDLP_PATH=/usr/local/bin/yt-dlp

# Run as non-root user for security
RUN chmod 755 /app/docker-entrypoint.sh && chown -R node:node /app
USER node

EXPOSE 10000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 10000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/app/docker-entrypoint.sh"]
