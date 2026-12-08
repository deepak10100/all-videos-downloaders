# AllVideoSaver — Multi-Platform Social Video Downloader

A full-stack JavaScript web application to download videos and extract audio from **YouTube**, **Instagram**, **Facebook**, and **TikTok** with a modern gradient glassmorphic UI.

## Features

- **4 Platforms, Auto-Detected** — YouTube (Videos, Shorts, 4K 60fps), Instagram (Reels, Posts, IGTV), Facebook (Watch, Reels, `fb.watch`), and TikTok (watermark-free stream prioritized, short links supported).
- **Platform-Reactive Gradient UI** — Smooth obsidian dark mode and porcelain light mode with dynamic aurora mesh gradients that shift to match YouTube, Instagram, Facebook, or TikTok.
- **Real 4K & HD Merging** — Node.js + Express backend powered by `yt-dlp` and bundled `ffmpeg-static` to merge adaptive 1080p / 1440p / 4K video and audio streams into clean MP4 files.
- **Audio Extraction** — Convert to MP3 (`320 / 192 / 128 kbps`) or grab untouched native `M4A / Opus` audio streams.
- **Live Download Progress (SSE)** — Real-time Server-Sent Events showing stage (`downloading`, `merging`, `converting`), percentage, speed, ETA, and instant cancellation (`DELETE /api/jobs/:id`).
- **Extras** — Custom filename editor before download, HD thumbnail cover download via safe CDN proxy, and `localStorage` download history.
- **Security Hardened** — Strict domain allowlist, SSRF guards, format selector validation, zero shell execution (`spawn(..., { shell: false })`), RFC 5987 safe filenames, IP rate limiting, and automatic temp-file cleanup.

## Tech Stack

- **Frontend:** React 18, Vite, Lucide Icons, custom CSS design tokens & animated gradients
- **Backend:** Node.js (ES Modules), Express 4, `yt-dlp`, `ffmpeg-static`

## Project Structure

```text
allvideosaver/
├── package.json              # Root helper scripts
├── setup.sh                  # One-command dependency setup
├── server/
│   ├── index.js              # Express API + static React host
│   ├── package.json
│   └── utils/
│       ├── platforms.js      # URL validation, SSRF guards, MIME/filename helpers
│       ├── ytdlp.js          # Engine resolver, metadata extractor, format normalizer
│       ├── jobs.js           # SSE progress job manager & temp cleanup
│       ├── thumbnailProxy.js # Safe CDN-whitelisted thumbnail proxy
│       └── rateLimiter.js    # In-memory sliding-window rate limiter
└── client/
    ├── index.html
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── styles/main.css
        ├── utils/
        └── components/
```

## Quick Start (Local Machine)

### Prerequisites
- **Node.js 18+** (`node -v`)
- **yt-dlp** (`pip install yt-dlp` or download the binary into `server/bin/yt-dlp`)
- *FFmpeg is automatically bundled via `ffmpeg-static`!*

### Install & Run (Production Single-Port Mode)

```bash
cd allvideosaver
pip install -U yt-dlp
npm run install:all
npm run build
npm start
```

Open **http://localhost:3000** in your browser.

### Development Mode (Hot Reload)

```bash
# Terminal 1 — Backend API on port 3000
npm run dev:server

# Terminal 2 — Vite React dev server on port 5173 (proxies /api -> 3000)
npm run dev:client
```

## Optional: Production Domain SEO (`SITE_URL`)

By default, `/sitemap.xml`, `/robots.txt`, canonical links, and Open Graph tags detect your domain automatically from request headers. In production behind a proxy or custom domain, set:

```bash
SITE_URL=https://yourdomain.com NODE_ENV=production npm start
```

Then submit `https://yourdomain.com/sitemap.xml` in Google Search Console.

## Optional: Login-Gated / Age-Restricted Videos (`cookies.txt`)

Platforms like Instagram or YouTube occasionally require authentication from datacenter/cloud IPs or for age-restricted posts. If needed, export a Netscape-format `cookies.txt` file from your browser and place it at:

```text
allvideosaver/server/cookies.txt
```

(Or set the `COOKIES_FILE=/path/to/cookies.txt` environment variable.)

## Disclaimer

AllVideoSaver is not affiliated with YouTube, Instagram, Facebook, or TikTok. Please use this tool only for videos you own, Creative Commons / openly licensed media, or content you have explicit permission to download. Respect copyright laws and each platform's Terms of Service.
