/**
 * AllVideoSaver — Express Backend Server
 * Supports YouTube, Instagram, Facebook & TikTok via yt-dlp + FFmpeg,
 * real-time SSE download progress, safe thumbnail proxying, contact API,
 * dynamic server-side SEO meta injection, sitemap.xml, and robots.txt.
 */
import cors from 'cors';
import express from 'express';
import {
  appendFileSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  attachSseClient,
  deleteJob,
  getJob,
  getJobSnapshot,
  markJobDownloaded,
  startDownloadJob,
} from './utils/jobs.js';
import { buildContentDisposition, PLATFORMS, validateMediaUrl } from './utils/platforms.js';
import { createRateLimiter } from './utils/rateLimiter.js';
import {
  generateRobotsTxt,
  generateSitemapXml,
  getSiteOrigin,
  normalizePathname,
  REDIRECT_MAP,
  renderSeoHtml,
} from './utils/seo.js';
import { handleThumbnailProxy } from './utils/thumbnailProxy.js';
import { extractMediaInfo, getEngineStatus, redactSensitive } from './utils/ytdlp.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, '..', 'client', 'dist');
const DATA_DIR = path.resolve(__dirname, 'data');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(cors());
app.use(express.json({ limit: '64kb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const infoLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  message: 'Too many metadata lookups. Please wait a few seconds and try again.',
});

const jobLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 15,
  message: 'Too many download starts. Please wait a moment and try again.',
});

const contactLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 5,
  message: 'Too many messages sent. Please try again in a few minutes.',
});

// Cache index.html template in production (refreshes automatically if mtime changes)
let cachedHtml = null;
let cachedMtime = 0;
function getIndexTemplate() {
  const indexPath = path.join(CLIENT_DIST, 'index.html');
  if (!existsSync(indexPath)) return null;
  const mtime = statSync(indexPath).mtimeMs;
  if (!cachedHtml || mtime !== cachedMtime) {
    cachedHtml = readFileSync(indexPath, 'utf8');
    cachedMtime = mtime;
  }
  return cachedHtml;
}

// --- Technical SEO Endpoints ---
app.get('/robots.txt', (req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.send(generateRobotsTxt(getSiteOrigin(req)));
});

app.get('/sitemap.xml', (req, res) => {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.send(generateSitemapXml(getSiteOrigin(req)));
});

// --- Health & Engine Status ---
app.get('/api/health', async (_req, res) => {
  const status = await getEngineStatus();
  const c = status.cookies || {
    loaded: status.cookiesLoaded,
    source: status.cookiesSource || 'none',
    validFormat: false,
    convertedFromJson: false,
    cookieCount: 0,
    youtube: false,
    youtubeAuth: false,
    instagram: false,
    instagramAuth: false,
    facebook: false,
    facebookAuth: false,
  };

  const hints = [];
  if (!status.ytdlpAvailable) {
    hints.push('yt-dlp binary is missing. Deploy using Docker (Dockerfile / render.yaml).');
  }
  if (!status.ffmpegAvailable) {
    hints.push('FFmpeg is missing. Deploy using Docker so HD merging and MP3 conversion work.');
  }
  if (!status.jsRuntime) {
    hints.push(
      'Node.js >= 22 JS runtime is inactive. Use Docker runtime on Render (or set NODE_VERSION=22).'
    );
  }
  if (status.potPluginAvailable && !status.potServerReady && process.env.DISABLE_POT_SERVER !== '1') {
    hints.push('Local bgutil PO token server (127.0.0.1:4416) is starting or unreachable.');
  }
  if (c.source !== 'none' && !c.validFormat) {
    hints.push(
      'Cookies file/variable was found but has an invalid format. Paste Netscape cookies.txt or Cookie-Editor JSON.'
    );
  } else if (c.loaded && !c.youtubeAuth && !status.youtubeProxySet && !status.globalProxySet) {
    hints.push(
      'cookies.txt is loaded without active signed-in YouTube auth cookies. Sign in to YouTube in Incognito first, open youtube.com/robots.txt, then export.'
    );
  } else if (!c.loaded && !status.youtubeProxySet && !status.globalProxySet) {
    hints.push(
      'For YouTube on Render cloud IPs, add Secret File "cookies.txt" (or COOKIES_TEXT) exported from an Incognito window, or set YOUTUBE_PROXY.'
    );
  }

  res.json({
    ok: true,
    service: 'AllVideoSaver API',
    version: '1.3.0',
    renderYoutubeReady: Boolean(
      (status.youtubeNodeEngine || status.ytdlpAvailable) &&
        status.ffmpegAvailable &&
        (c.youtubeAuth || status.youtubeProxySet || status.globalProxySet)
    ),
    engine: {
      youtubeNodeEngine: status.youtubeNodeEngine || null,
      youtubeEngineMode: status.youtubeEngineMode || 'auto',
      ytdlpAvailable: status.ytdlpAvailable,
      ytdlpVersion: status.ytdlpVersion,
      ffmpegAvailable: status.ffmpegAvailable,
      jsRuntime: status.jsRuntime ? `${status.jsRuntime.name}-${status.jsRuntime.version}` : null,
      ejsAvailable: status.ejsAvailable,
      impersonationReady: status.impersonationReady,
      potPluginAvailable: Boolean(status.potPluginAvailable),
      potServerReady: Boolean(status.potServerReady),
      cookiesLoaded: status.cookiesLoaded,
      cookiesSource: status.cookiesSource || 'none',
      cookies: {
        loaded: Boolean(c.loaded),
        source: c.source,
        validFormat: Boolean(c.validFormat),
        convertedFromJson: Boolean(c.convertedFromJson),
        cookieCount: c.cookieCount || 0,
        youtube: Boolean(c.youtube),
        youtubeAuth: Boolean(c.youtubeAuth),
        instagram: Boolean(c.instagram),
        instagramAuth: Boolean(c.instagramAuth),
        facebook: Boolean(c.facebook),
        facebookAuth: Boolean(c.facebookAuth),
      },
      youtubeProxySet: Boolean(status.youtubeProxySet),
      globalProxySet: Boolean(status.globalProxySet),
    },
    hints,
    platforms: Object.keys(PLATFORMS),
  });
});

// --- Extract Video Metadata ---
app.post('/api/info', infoLimiter, async (req, res) => {
  const check = validateMediaUrl(req.body?.url);
  if (!check.valid) {
    return res.status(400).json({ error: check.error, code: 'INVALID_URL' });
  }

  try {
    const info = await extractMediaInfo(check.normalizedUrl, check.platform);
    return res.json(info);
  } catch (err) {
    const status =
      err.code === 'ENGINE_MISSING'
        ? 503
        : err.code === 'NOT_FOUND'
          ? 404
          : err.code === 'TIMEOUT' || err.code === 'NETWORK_TIMEOUT'
            ? 504
            : 422;

    const rawDetail = redactSensitive(String(err.details || err.message || ''))
      .replace(/\/(?:opt|etc|tmp|home|app|usr|var)\/[^\s'":]+/g, '[path]')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 280);

    console.warn(
      `[/api/info] ${check.platform} ${err.code || 'EXTRACTION_FAILED'} (cookies=${
        err.cookiesLoaded ? 'yes' : 'no'
      }${err.triedClients ? `, tried=${err.triedClients.join('->')}` : ''}): ${rawDetail}`
    );

    return res.status(status).json({
      error: err.message || 'Could not extract video information.',
      code: err.code || 'EXTRACTION_FAILED',
      hint: err.hint || null,
      details: rawDetail || null,
      platform: check.platform,
      cookiesLoaded: Boolean(err.cookiesLoaded),
    });
  }
});

// --- Start Download Job ---
app.post('/api/jobs', jobLimiter, async (req, res) => {
  const {
    url,
    formatId,
    ext,
    title,
    qualityLabel,
    mode,
    requiresMerge,
    audioExtract,
    audioQuality,
    extractorClient,
  } = req.body || {};

  const check = validateMediaUrl(url);
  if (!check.valid) {
    return res.status(400).json({ error: check.error, code: 'INVALID_URL' });
  }

  if (!formatId || typeof formatId !== 'string') {
    return res.status(400).json({ error: 'Please select a format to download.', code: 'MISSING_FORMAT' });
  }

  try {
    const job = await startDownloadJob({
      url: check.normalizedUrl,
      platform: check.platform,
      formatId,
      ext,
      title,
      qualityLabel,
      mode,
      requiresMerge: Boolean(requiresMerge),
      audioExtract: audioExtract === 'mp3' || audioExtract === 'm4a' ? audioExtract : null,
      audioQuality: ['320K', '192K', '128K'].includes(audioQuality) ? audioQuality : '192K',
      extractorClient: typeof extractorClient === 'string' ? extractorClient : null,
    });
    return res.status(202).json(job);
  } catch (err) {
    return res.status(err.status || 500).json({
      error: err.message || 'Unable to start download job.',
      code: err.code || 'JOB_START_FAILED',
    });
  }
});

// --- Poll Job Snapshot ---
app.get('/api/jobs/:jobId', (req, res) => {
  const snapshot = getJobSnapshot(req.params.jobId);
  if (!snapshot) {
    return res.status(404).json({ error: 'Download job not found or expired.' });
  }
  return res.json(snapshot);
});

// --- SSE Real-Time Progress Stream ---
app.get('/api/jobs/:jobId/events', (req, res) => {
  const ok = attachSseClient(req.params.jobId, res);
  if (!ok) {
    return res.status(404).json({ error: 'Download job not found or expired.' });
  }
});

// --- Stream Completed File ---
app.get('/api/jobs/:jobId/file', (req, res) => {
  const job = getJob(req.params.jobId);
  const allowSilent = req.query.allowSilent === '1';
  const downloadable = job && (job.status === 'ready' || (job.status === 'no_audio' && allowSilent));
  if (!downloadable || !job.filePath || !existsSync(job.filePath)) {
    return res.status(404).json({ error: 'File is not ready or has already expired.' });
  }

  const stat = statSync(job.filePath);
  res.setHeader('Content-Type', job.mimeType || 'application/octet-stream');
  res.setHeader('Content-Length', String(stat.size));
  res.setHeader('Content-Disposition', buildContentDisposition(job.filename));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const stream = createReadStream(job.filePath);
  stream.on('error', () => {
    if (!res.headersSent) res.status(500).end();
    else res.end();
  });
  stream.on('end', () => {
    markJobDownloaded(job.id);
  });
  stream.pipe(res);
});

// --- Cancel / Delete Job ---
app.delete('/api/jobs/:jobId', (req, res) => {
  const deleted = deleteJob(req.params.jobId);
  return res.json({ cancelled: deleted });
});

// --- Safe Thumbnail Proxy (+ optional download) ---
app.get('/api/thumbnail', handleThumbnailProxy);

// --- Contact Form Endpoint (with validation & honeypot guard) ---
app.post('/api/contact', contactLimiter, (req, res) => {
  const { name, email, topic, message, website } = req.body || {};

  // Silent accept for bots filling the hidden honeypot field
  if (typeof website === 'string' && website.trim().length > 0) {
    return res.status(200).json({ ok: true, id: 'accepted' });
  }

  const cleanName = String(name || '').trim().slice(0, 100);
  const cleanEmail = String(email || '').trim().slice(0, 160);
  const cleanTopic = ['support', 'bug', 'feature', 'dmca', 'privacy', 'general'].includes(topic)
    ? topic
    : 'general';
  const cleanMessage = String(message || '').trim().slice(0, 2000);

  if (cleanName.length < 2) {
    return res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (cleanMessage.length < 10) {
    return res.status(400).json({ error: 'Please write a message of at least 10 characters.' });
  }

  try {
    mkdirSync(DATA_DIR, { recursive: true });
    const ticketId = `AVS-${Date.now().toString(36).toUpperCase()}`;
    const record = {
      id: ticketId,
      receivedAt: new Date().toISOString(),
      name: cleanName,
      email: cleanEmail,
      topic: cleanTopic,
      message: cleanMessage,
    };
    appendFileSync(path.join(DATA_DIR, 'contact-messages.jsonl'), `${JSON.stringify(record)}\n`, 'utf8');
    return res.status(201).json({
      ok: true,
      id: ticketId,
      message: 'Your message has been received. Thank you for reaching out!',
    });
  } catch (err) {
    console.error('[Contact Save Error]', err);
    return res.status(500).json({ error: 'Could not save your message. Please try again later.' });
  }
});

// --- Serve Static Frontend Assets (JS/CSS/OG image/manifest) ---
if (existsSync(CLIENT_DIST)) {
  app.use(
    express.static(CLIENT_DIST, {
      index: false,
      maxAge: '7d',
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('site.webmanifest') || filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'public, max-age=300');
        }
      },
    })
  );

  // SEO-friendly trailing slash removal + 301 shorthand redirects + SSR meta injection
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();

    // Missing static asset extension -> true 404 (not HTML)
    if (/\.(js|css|map|png|jpg|jpeg|webp|svg|ico|woff2?|json)$/i.test(req.path)) {
      return res.status(404).end();
    }

    // Trailing slash 301 normalization (avoid duplicate URLs in Google)
    if (req.path.length > 1 && req.path.endsWith('/')) {
      const qs = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
      return res.redirect(301, `${req.path.replace(/\/+$/, '')}${qs}`);
    }

    const normalized = normalizePathname(req.path);
    if (REDIRECT_MAP[normalized]) {
      return res.redirect(301, REDIRECT_MAP[normalized]);
    }

    const template = getIndexTemplate();
    if (!template) return next();

    const { html, statusCode } = renderSeoHtml(template, normalized, getSiteOrigin(req));
    res.status(statusCode);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    return res.send(html);
  });
}

// --- JSON 404 for unknown /api routes ---
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// --- Global error handler ---
app.use((err, _req, res, _next) => {
  console.error('[AllVideoSaver API Error]', err);
  res.status(500).json({ error: 'Unexpected server error.' });
});

app.listen(PORT, HOST, async () => {
  const status = await getEngineStatus();
  const c = status.cookies;
  const cookieTag = c?.loaded
    ? `${c.source.toUpperCase()}(${c.cookieCount},ytAuth=${c.youtubeAuth ? 'yes' : 'no'}${
        c.convertedFromJson ? ',fromJSON' : ''
      })`
    : c?.source && c.source !== 'none'
      ? `INVALID(${c.source})`
      : 'none';
  console.log(`AllVideoSaver server v1.3.0 running at http://${HOST}:${PORT}`);
  console.log(
    `  yt-node: ${status.youtubeNodeEngine || 'off'} (${status.youtubeEngineMode}) | yt-dlp: ${
      status.ytdlpAvailable ? status.ytdlpVersion : 'NOT FOUND'
    } | ffmpeg: ${
      status.ffmpegAvailable ? 'READY' : 'NOT FOUND'
    } | js: ${status.jsRuntime ? `${status.jsRuntime.name}-${status.jsRuntime.version}` : 'none'} | pot: ${
      status.potServerReady ? 'READY' : status.potPluginAvailable ? 'plugin-only' : 'off'
    } | cookies: ${cookieTag} | yt-proxy: ${
      status.youtubeProxySet ? 'YT-ONLY' : status.globalProxySet ? 'GLOBAL' : 'direct'
    }`
  );
});
