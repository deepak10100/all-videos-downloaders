/**
 * Real-time download job manager with SSE progress streaming, process cancellation,
 * multi-client YouTube retries, multi-stage audio rescue across IG/FB/TT/YT,
 * direct FFmpeg audio extraction (no ffprobe dependency), universal AAC-LC MP4 audio
 * optimization, strict "with sound" verification, and automatic temp cleanup.
 */
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  getMimeType,
  isValidClientSpec,
  isValidFormatSelector,
  sanitizeFilename,
} from './platforms.js';
import {
  buildBaseArgs,
  downloadVerifiedAudioUrl,
  extractInstagramFallbackAudioUrl,
  getAlternateMediaUrls,
  getEngineStatus,
  getYouTubeClientLadder,
  parseYtdlpError,
  pickHigherPriorityError,
  probeMediaStreams,
  resolveCookiesFile,
  resolveProxyForPlatform,
  resolveShareUrl,
  runFfmpeg,
} from './ytdlp.js';
import {
  downloadWithYoutubei,
  getYoutubeEngineMode,
  isYoutubeiEnabled,
  supportsProxyInYoutubei,
} from './youtubei.js';

const TMP_BASE = path.join(os.tmpdir(), 'allvideosaver-jobs');
const JOB_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CONCURRENT_JOBS = 4;
const TERMINAL_STATUSES = new Set(['ready', 'no_audio', 'error', 'cancelled']);

const RETRYABLE_DOWNLOAD_CODES = new Set([
  'FORBIDDEN_403',
  'FORMAT_UNAVAILABLE',
  'AUTH_REQUIRED',
  'EXTRACTION_FAILED',
  'PLATFORM_RATE_LIMIT',
]);

mkdirSync(TMP_BASE, { recursive: true });

// Purge orphaned temp folders left behind by previous server restarts
try {
  for (const entry of readdirSync(TMP_BASE)) {
    const full = path.join(TMP_BASE, entry);
    try {
      rmSync(full, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
} catch {
  // ignore
}

const jobs = new Map();

function countActiveJobs() {
  let count = 0;
  for (const job of jobs.values()) {
    if (['queued', 'downloading', 'merging', 'converting'].includes(job.status)) {
      count += 1;
    }
  }
  return count;
}

function serializeJob(job) {
  return {
    id: job.id,
    status: job.status,
    stageLabel: job.stageLabel,
    percent: job.percent,
    downloaded: job.downloaded,
    total: job.total,
    speed: job.speed,
    eta: job.eta,
    filename: job.filename,
    fileSize: job.fileSize,
    mimeType: job.mimeType,
    ext: job.ext,
    hasAudio: job.hasAudio,
    audioCodec: job.audioCodec,
    videoCodec: job.videoCodec,
    warning: job.warning,
    error: job.error,
    hint: job.hint,
    createdAt: job.createdAt,
  };
}

function broadcast(job) {
  const payload = `data: ${JSON.stringify(serializeJob(job))}\n\n`;
  for (const res of job.clients) {
    try {
      res.write(payload);
    } catch {
      job.clients.delete(res);
    }
  }
  if (TERMINAL_STATUSES.has(job.status)) {
    for (const res of job.clients) {
      try {
        res.end();
      } catch {
        // ignore
      }
    }
    job.clients.clear();
  }
}

function cleanupDirContents(dir) {
  if (!dir || !existsSync(dir)) return;
  try {
    for (const entry of readdirSync(dir)) {
      rmSync(path.join(dir, entry), { recursive: true, force: true });
    }
  } catch {
    // ignore
  }
}

function cleanupJobDir(job) {
  if (job.dir && existsSync(job.dir)) {
    try {
      rmSync(job.dir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

function findLargestOutputFile(dir) {
  if (!dir || !existsSync(dir)) return null;
  try {
    const files = readdirSync(dir)
      .filter(
        (f) =>
          !f.endsWith('.part') &&
          !f.endsWith('.ytdl') &&
          !f.endsWith('.temp') &&
          !f.startsWith('tmp-out-')
      )
      .map((f) => {
        const full = path.join(dir, f);
        const st = statSync(full);
        return st.isFile() ? { name: f, full, size: st.size } : null;
      })
      .filter((x) => x && x.size > 0)
      .sort((a, b) => b.size - a.size);
    return files[0] || null;
  } catch {
    return null;
  }
}

function safeUnlink(filePath) {
  try {
    if (filePath && existsSync(filePath)) unlinkSync(filePath);
  } catch {
    // ignore
  }
}

function formatAudioLabel(probe) {
  if (!probe?.probed || !probe.hasAudio) return null;
  if (probe.isAacLc) return 'AAC-LC';
  if (probe.audioCodec === 'aac' && probe.audioProfile) return `AAC (${probe.audioProfile})`;
  return probe.audioCodec ? probe.audioCodec.toUpperCase() : 'Audio';
}

function formatVideoLabel(probe) {
  if (!probe?.probed || !probe.hasVideo) return null;
  const map = { h264: 'H.264', vp9: 'VP9', av1: 'AV1', hevc: 'HEVC' };
  return map[probe.videoCodec] || (probe.videoCodec ? probe.videoCodec.toUpperCase() : 'Video');
}

export function deleteJob(jobId) {
  const job = jobs.get(jobId);
  if (!job) return false;

  if (job.child && !job.child.killed) {
    try {
      job.child.kill('SIGTERM');
      setTimeout(() => {
        try {
          if (job.child && !job.child.killed) job.child.kill('SIGKILL');
        } catch {
          // ignore
        }
      }, 1500).unref?.();
    } catch {
      // ignore
    }
  }

  job.cancelled = true;
  if (job.abortController) {
    try {
      job.abortController.abort();
    } catch {
      // ignore
    }
  }
  if (!TERMINAL_STATUSES.has(job.status)) {
    job.status = 'cancelled';
    job.stageLabel = 'Download cancelled';
    broadcast(job);
  }

  cleanupJobDir(job);
  jobs.delete(jobId);
  return true;
}

export function getJob(jobId) {
  return jobs.get(jobId) || null;
}

export function getJobSnapshot(jobId) {
  const job = jobs.get(jobId);
  return job ? serializeJob(job) : null;
}

export function attachSseClient(jobId, res) {
  const job = jobs.get(jobId);
  if (!job) return false;

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  res.write(`data: ${JSON.stringify(serializeJob(job))}\n\n`);

  if (TERMINAL_STATUSES.has(job.status)) {
    res.end();
    return true;
  }

  job.clients.add(res);
  // Keepalive ping every 15s so Render/Nginx reverse proxies never drop SSE mid-conversion
  const ping = setInterval(() => {
    try {
      if (!res.writableEnded) res.write(': keepalive\n\n');
    } catch {
      clearInterval(ping);
      job.clients.delete(res);
    }
  }, 15_000);
  ping.unref?.();

  res.on('close', () => {
    clearInterval(ping);
    job.clients.delete(res);
  });
  return true;
}

export function markJobDownloaded(jobId) {
  const job = jobs.get(jobId);
  if (!job) return;
  clearTimeout(job.cleanupTimer);
  job.cleanupTimer = setTimeout(() => {
    cleanupJobDir(job);
    jobs.delete(jobId);
  }, 90_000);
  job.cleanupTimer.unref?.();
}

const sweepTimer = setInterval(() => {
  const now = Date.now();
  for (const [id, job] of jobs.entries()) {
    if (
      now - job.updatedAt > JOB_TTL_MS &&
      !['downloading', 'merging', 'converting'].includes(job.status)
    ) {
      cleanupJobDir(job);
      jobs.delete(id);
    }
  }
}, 60_000);
sweepTimer.unref?.();

/**
 * Create and kick off a new background download/muxing/conversion job.
 */
export async function startDownloadJob({
  url,
  platform,
  formatId,
  ext,
  title,
  qualityLabel,
  mode,
  requiresMerge,
  audioExtract,
  audioQuality,
  extractorClient,
  allowSilent = false,
}) {
  if (countActiveJobs() >= MAX_CONCURRENT_JOBS) {
    const err = new Error(
      'Too many active downloads right now. Wait for one to finish and try again.'
    );
    err.code = 'QUEUE_FULL';
    err.status = 429;
    throw err;
  }

  if (!isValidFormatSelector(formatId)) {
    const err = new Error('Invalid format selector.');
    err.code = 'INVALID_FORMAT';
    err.status = 400;
    throw err;
  }

  if (!isValidClientSpec(extractorClient)) {
    const err = new Error('Invalid extractor client specification.');
    err.code = 'INVALID_CLIENT';
    err.status = 400;
    throw err;
  }

  const cleanExtract = audioExtract === 'mp3' ? 'mp3' : audioExtract === 'm4a' ? 'm4a' : null;
  const cleanMode =
    mode === 'audio' || cleanExtract
      ? 'audio'
      : mode === 'videoOnly'
        ? 'videoOnly'
        : 'combined';

  const safeExt =
    String(cleanExtract || ext || (cleanMode === 'audio' ? 'm4a' : 'mp4'))
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 6) || 'mp4';

  const safeStem = sanitizeFilename(title, `allvideosaver-${platform}`);
  const suffix = qualityLabel ? ` [${sanitizeFilename(qualityLabel, '')}]` : '';
  const finalFilename = `${safeStem}${suffix}.${safeExt}`;

  const id = crypto.randomUUID();
  const dir = path.join(TMP_BASE, id);
  mkdirSync(dir, { recursive: true });

  const job = {
    id,
    dir,
    status: 'queued',
    stageLabel: 'Starting extractor…',
    percent: 2,
    downloaded: null,
    total: null,
    speed: null,
    eta: null,
    filename: finalFilename,
    filePath: null,
    fileSize: null,
    ext: safeExt,
    mimeType: getMimeType(safeExt),
    hasAudio: cleanMode === 'videoOnly' ? false : null,
    audioCodec: null,
    videoCodec: null,
    warning: null,
    error: null,
    hint: null,
    cancelled: false,
    child: null,
    clients: new Set(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    cleanupTimer: null,
  };

  jobs.set(id, job);

  job.cleanupTimer = setTimeout(() => {
    deleteJob(id);
  }, JOB_TTL_MS);
  job.cleanupTimer.unref?.();

  runYtdlpJob(job, {
    url,
    platform,
    formatId: formatId.trim(),
    safeExt,
    mode: cleanMode,
    requiresMerge: Boolean(requiresMerge),
    audioExtract: cleanExtract,
    audioQuality: ['320K', '192K', '128K'].includes(audioQuality) ? audioQuality : '192K',
    extractorClient: extractorClient ? extractorClient.trim() : null,
    allowSilent: Boolean(allowSilent),
  });

  return serializeJob(job);
}

function failJob(job, message, hint = null, stageLabel = 'Download failed') {
  if (job.cancelled) {
    cleanupJobDir(job);
    return;
  }
  job.status = 'error';
  job.error = message;
  job.hint = hint;
  job.stageLabel = stageLabel;
  job.child = null;
  job.updatedAt = Date.now();
  broadcast(job);
  cleanupJobDir(job);
}

/**
 * Execute a single yt-dlp download invocation and stream progress into `job`.
 */
function spawnYtdlpDownload(
  job,
  engine,
  opts,
  {
    targetUrl = opts.url,
    selector,
    youtubeClient = null,
    workDir,
    mergeToMp4 = false,
    quietProgress = false,
    timeoutMs = 180_000,
  }
) {
  return new Promise((resolve) => {
    if (job.cancelled) {
      resolve({ code: -1, stderr: 'cancelled' });
      return;
    }

    mkdirSync(workDir, { recursive: true });
    const outTemplate = path.join(workDir, 'media.%(ext)s');
    const args = [
      ...engine.ytdlpRunner.prefixArgs,
      ...buildBaseArgs(engine, opts.platform, { youtubeClient }),
      '--newline',
      '--progress',
      '-f',
      selector,
      '-o',
      outTemplate,
    ];

    if (mergeToMp4) {
      args.push('--merge-output-format', 'mp4');
    }

    args.push('--max-filesize', '2G');
    args.push('--', targetUrl);

    const child = spawn(engine.ytdlpRunner.cmd, args, {
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    job.child = child;

    let stderr = '';
    let streamIndex = 0;
    const expectMultiStream = mergeToMp4 && selector.includes('+');
    let outBuffer = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        child.kill('SIGTERM');
        setTimeout(() => child.kill('SIGKILL'), 1500).unref?.();
      } catch {
        // ignore
      }
      job.child = null;
      resolve({ code: -3, stderr: 'timed out' });
    }, timeoutMs);

    const handleLine = (line) => {
      if (job.cancelled || quietProgress) return;
      const trimmed = line.trim();
      if (!trimmed) return;

      if (trimmed.startsWith('[download] Destination:')) {
        streamIndex += 1;
        if (expectMultiStream) {
          job.stageLabel =
            streamIndex === 1 ? 'Downloading video stream…' : 'Downloading audio stream…';
        } else {
          job.stageLabel =
            opts.mode === 'audio' ? 'Downloading audio stream…' : 'Downloading stream…';
        }
        job.updatedAt = Date.now();
        broadcast(job);
        return;
      }

      const dlMatch = trimmed.match(
        /^\[download\]\s+(\d+(?:\.\d+)?)%\s+of\s+~?\s*([^\s]+)(?:\s+at\s+([^\s]+))?(?:\s+ETA\s+([^\s]+))?/
      );
      if (dlMatch) {
        const rawPct = parseFloat(dlMatch[1]);
        let scaledPct = rawPct;
        if (expectMultiStream) {
          scaledPct = streamIndex <= 1 ? rawPct * 0.72 : 72 + rawPct * 0.16;
        } else if (opts.mode === 'audio') {
          scaledPct = rawPct * 0.80;
        } else {
          scaledPct = rawPct * 0.90;
        }

        job.status = 'downloading';
        job.percent = Math.min(92, Math.max(job.percent, Math.round(scaledPct)));
        job.total = dlMatch[2] && dlMatch[2] !== 'Unknown' ? dlMatch[2] : job.total;
        job.speed = dlMatch[3] && dlMatch[3] !== 'Unknown' ? dlMatch[3] : job.speed;
        job.eta = dlMatch[4] && dlMatch[4] !== 'Unknown' ? dlMatch[4] : job.eta;
        job.updatedAt = Date.now();
        broadcast(job);
        return;
      }

      if (trimmed.startsWith('[Merger]') || trimmed.includes('Merging formats')) {
        job.status = 'merging';
        job.stageLabel = 'Merging video & audio with FFmpeg…';
        job.percent = Math.max(job.percent, 92);
        job.eta = 'Almost done';
        job.updatedAt = Date.now();
        broadcast(job);
      }
    };

    child.stdout.on('data', (chunk) => {
      outBuffer += chunk.toString('utf8');
      const lines = outBuffer.split(/\r?\n/);
      outBuffer = lines.pop() || '';
      for (const l of lines) handleLine(l);
    });

    child.stderr.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      if (stderr.length < 16_000) stderr += text;
      if (text.includes('[download]')) {
        for (const l of text.split(/\r?\n/)) handleLine(l);
      }
    });

    child.on('error', (spawnErr) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      job.child = null;
      resolve({ code: -2, stderr: `Failed to launch yt-dlp: ${spawnErr.message}` });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (outBuffer) handleLine(outBuffer);
      if (settled) return;
      settled = true;
      job.child = null;
      resolve({ code: code ?? 1, stderr });
    });
  });
}

function buildDownloadClientAttempts(platform, preferredClient) {
  if (platform !== 'youtube') return [null];
  const ladder = getYouTubeClientLadder(Boolean(resolveCookiesFile()));
  const ordered = [];
  if (preferredClient && !String(preferredClient).startsWith('ytjs:')) {
    ordered.push(preferredClient);
  }
  for (const c of ladder) {
    if (!ordered.includes(c)) ordered.push(c);
  }
  return ordered.slice(0, 4);
}

/**
 * Multi-stage audio rescue when an initial download lacks an audio stream.
 * Tries DASH audio, progressive formats (with !=?none), explicit platform IDs,
 * canonical alternate URLs, YouTube fallback clients, and Instagram embedded music URLs.
 * Returns `{ file, probe }` on first verified audio stream, or `null`.
 */
async function rescueAudioTrack(job, engine, opts, winningClient, rescueDir) {
  const ffmpeg = engine.ffmpegPath;
  if (!ffmpeg) return null;

  const safeYtClient =
    winningClient && String(winningClient).startsWith('ytjs:') ? null : winningClient;

  const tryYtdlpCandidate = async (targetUrl, selector, ytClient = safeYtClient) => {
    if (job.cancelled || !engine.ytdlpAvailable || !engine.ytdlpRunner) return null;
    cleanupDirContents(rescueDir);
    const res = await spawnYtdlpDownload(job, engine, opts, {
      targetUrl,
      selector,
      youtubeClient: ytClient,
      workDir: rescueDir,
      mergeToMp4: false,
      quietProgress: true,
      timeoutMs: 25_000,
    });
    if (job.cancelled || res.code !== 0) return null;
    const f = findLargestOutputFile(rescueDir);
    if (!f) return null;
    const p = await probeMediaStreams(ffmpeg, f.full);
    return p.probed && p.hasAudio ? { file: f, probe: p } : null;
  };

  // Stage 1: Best audio-only or progressive stream using !=?none (matches unknown/null codecs!)
  const s1 = await tryYtdlpCandidate(
    opts.url,
    'bestaudio[acodec!=?none]/best[acodec!=?none][vcodec!=?none]/best[acodec!=?none]'
  );
  if (s1) return s1;

  // Stage 2: Explicit progressive format probes for Instagram & Facebook
  const explicitSelectors =
    opts.platform === 'instagram'
      ? ['1', '2', '3', '0']
      : opts.platform === 'facebook'
        ? ['hd', 'sd']
        : opts.platform === 'tiktok'
          ? ['audio', 'download']
          : [];

  for (const sel of explicitSelectors) {
    if (job.cancelled) return null;
    const hit = await tryYtdlpCandidate(opts.url, sel);
    if (hit) return hit;
  }

  // Stage 3: Alternate canonical URLs (e.g. IG /reel/ vs /p/ vs /embed/captioned/, FB /watch/ vs /reel/)
  const altUrls = getAlternateMediaUrls(opts.url, opts.platform);
  for (const altUrl of altUrls) {
    if (job.cancelled) return null;
    const hit = await tryYtdlpCandidate(
      altUrl,
      'bestaudio[acodec!=?none]/best[acodec!=?none][vcodec!=?none]/1/hd/sd'
    );
    if (hit) return hit;
  }

  // Stage 4: YouTube fallback player client audio fetch
  if (opts.platform === 'youtube') {
    const ladder = getYouTubeClientLadder(Boolean(resolveCookiesFile()));
    for (const c of ladder) {
      if (job.cancelled) return null;
      if (c === winningClient) continue;
      const hit = await tryYtdlpCandidate(
        opts.url,
        'bestaudio[ext=m4a]/bestaudio[acodec!=?none]/best[acodec!=?none]',
        c
      );
      if (hit) return hit;
    }
  }

  // Stage 5: Instagram SSRF-safe HTML/embed music_asset_info / original_sound_info audio URL
  if (opts.platform === 'instagram' && !job.cancelled) {
    const cdnAudioUrl = await extractInstagramFallbackAudioUrl(opts.url);
    if (cdnAudioUrl && !job.cancelled) {
      cleanupDirContents(rescueDir);
      mkdirSync(rescueDir, { recursive: true });
      const rawAudioPath = path.join(rescueDir, 'ig-music.m4a');
      const ok = await downloadVerifiedAudioUrl(cdnAudioUrl, rawAudioPath, 12_000);
      if (ok && existsSync(rawAudioPath)) {
        const p = await probeMediaStreams(ffmpeg, rawAudioPath);
        if (p.probed && p.hasAudio) {
          return {
            file: { name: 'ig-music.m4a', full: rawAudioPath, size: statSync(rawAudioPath).size },
            probe: p,
          };
        }
      }
    }
  }

  return null;
}

async function runYtdlpJob(job, opts) {
  const engine = await getEngineStatus();
  const canUseYoutubei = opts.platform === 'youtube' && isYoutubeiEnabled();
  if ((!engine.ytdlpAvailable || !engine.ytdlpRunner) && !canUseYoutubei) {
    failJob(job, 'yt-dlp is not available on the server.', null, 'Engine unavailable');
    return;
  }

  const platformName =
    { youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok' }[
      opts.platform
    ] || 'this platform';

  // Resolve Instagram /share/ links safely before downloading
  opts.url = await resolveShareUrl(opts.url, opts.platform);
  if (job.cancelled) {
    cleanupJobDir(job);
    return;
  }

  job.status = 'downloading';
  job.stageLabel = 'Connecting to stream…';
  job.percent = 3;
  job.updatedAt = Date.now();
  broadcast(job);

  const shouldMergeToMp4 =
    opts.mode === 'combined' &&
    (opts.requiresMerge || opts.formatId.includes('+') || opts.safeExt === 'mp4');

  const cookiesPath = resolveCookiesFile();
  const cookiesLoaded = Boolean(cookiesPath);
  const clientAttempts = buildDownloadClientAttempts(opts.platform, opts.extractorClient);
  let lastResult = { code: 1, stderr: '' };
  let bestParsedError = null;
  let winningClient = clientAttempts[0] ?? null;
  let handledByYoutubei = false;

  // --- Fast Primary Engine for YouTube: pure Node.js `youtubei.js` chunked Range stream ---
  const ytProxy = opts.platform === 'youtube' ? resolveProxyForPlatform('youtube') : null;
  if (canUseYoutubei && supportsProxyInYoutubei(ytProxy)) {
    const abortController = new AbortController();
    job.abortController = abortController;
    const ytjsRes = await downloadWithYoutubei({
      url: opts.url,
      formatId: opts.formatId,
      mode: opts.mode,
      extractorClient: opts.extractorClient,
      workDir: job.dir,
      ffmpegPath: engine.ffmpegPath,
      runFfmpeg,
      cookiesPath,
      proxyUrl: ytProxy,
      signal: abortController.signal,
      onProgress: (p) => {
        if (job.cancelled) return;
        if (p.status) job.status = p.status;
        if (p.stageLabel) job.stageLabel = p.stageLabel;
        if (Number.isFinite(p.percent)) job.percent = p.percent;
        if (p.downloaded !== undefined) job.downloaded = p.downloaded;
        if (p.total !== undefined) job.total = p.total;
        if (p.speed !== undefined) job.speed = p.speed;
        if (p.eta !== undefined) job.eta = p.eta;
        job.updatedAt = Date.now();
        broadcast(job);
      },
    });
    job.abortController = null;

    if (job.cancelled) {
      cleanupJobDir(job);
      return;
    }

    if (ytjsRes.ok) {
      handledByYoutubei = true;
      lastResult = { code: 0, stderr: '' };
      winningClient = ytjsRes.client || 'ytjs';
    } else {
      cleanupDirContents(job.dir);
      const parsedYtjs = parseYtdlpError(ytjsRes.reason || '', 'youtube', { cookiesLoaded });
      bestParsedError = pickHigherPriorityError(bestParsedError, parsedYtjs);

      if (getYoutubeEngineMode() === 'youtubei' || !engine.ytdlpAvailable || !engine.ytdlpRunner) {
        failJob(job, parsedYtjs.message, parsedYtjs.hint, 'Download failed');
        return;
      }

      job.status = 'downloading';
      job.stageLabel = 'Switching to fallback download engine…';
      job.percent = 6;
      job.speed = null;
      job.eta = null;
      job.updatedAt = Date.now();
      broadcast(job);
    }
  }

  if (!handledByYoutubei) {
    for (let i = 0; i < clientAttempts.length; i += 1) {
      if (job.cancelled) {
        cleanupJobDir(job);
        return;
      }
      const clientSpec = clientAttempts[i];
      if (i > 0) {
        cleanupDirContents(job.dir);
        job.stageLabel = 'Retrying with fallback stream client…';
        job.percent = 5;
        job.speed = null;
        job.eta = null;
        job.updatedAt = Date.now();
        broadcast(job);
      }

      lastResult = await spawnYtdlpDownload(job, engine, opts, {
        selector: opts.formatId,
        youtubeClient: clientSpec,
        workDir: job.dir,
        mergeToMp4: shouldMergeToMp4,
      });

      if (lastResult.code === 0) {
        winningClient = clientSpec;
        break;
      }

      const parsed = parseYtdlpError(lastResult.stderr, opts.platform, { cookiesLoaded });
      bestParsedError = pickHigherPriorityError(bestParsedError, parsed);
      if (!RETRYABLE_DOWNLOAD_CODES.has(parsed.code)) {
        break;
      }
    }
  }

  if (job.cancelled) {
    cleanupJobDir(job);
    return;
  }

  // Fallback format retry if rotated/expired DASH ID or strict [acodec!=?none] rejected all formats
  if (lastResult.code !== 0) {
    const parsed = parseYtdlpError(lastResult.stderr, opts.platform, { cookiesLoaded });
    if (parsed.code === 'FORMAT_UNAVAILABLE') {
      cleanupDirContents(job.dir);
      const genericSelector =
        opts.mode === 'audio'
          ? 'bestaudio[acodec!=?none]/best[acodec!=?none][vcodec!=?none]/best[acodec!=?none]/best'
          : opts.mode === 'videoOnly'
            ? 'bestvideo/best'
            : 'bestvideo+bestaudio[acodec!=?none]/best[acodec!=?none][vcodec!=?none]/best[acodec!=?none]/best';

      job.stageLabel = 'Refreshing stream selector…';
      job.updatedAt = Date.now();
      broadcast(job);

      lastResult = await spawnYtdlpDownload(job, engine, opts, {
        selector: genericSelector,
        youtubeClient: winningClient,
        workDir: job.dir,
        mergeToMp4: shouldMergeToMp4,
      });
    }
  }

  if (job.cancelled) {
    cleanupJobDir(job);
    return;
  }

  if (lastResult.code !== 0) {
    const latestParsed = parseYtdlpError(lastResult.stderr, opts.platform, { cookiesLoaded });
    const parsed = pickHigherPriorityError(bestParsedError, latestParsed);
    failJob(job, parsed.message, parsed.hint, 'Download failed');
    return;
  }

  let winner = findLargestOutputFile(job.dir);
  if (!winner) {
    failJob(
      job,
      'Download finished, but the output file could not be located (it may exceed the 2 GB limit).',
      null,
      'File missing'
    );
    return;
  }

  const ffmpeg = engine.ffmpegPath;

  // =========================================================================
  // AUDIO-ONLY PIPELINE (direct FFmpeg conversion — ZERO ffprobe dependency!)
  // =========================================================================
  if (opts.mode === 'audio') {
    let probe = await probeMediaStreams(ffmpeg, winner.full);

    if (probe.probed && !probe.hasAudio) {
      const rescueDir = path.join(job.dir, 'audio-rescue');
      job.stageLabel = 'Searching alternate audio track…';
      job.updatedAt = Date.now();
      broadcast(job);

      const rescued = await rescueAudioTrack(job, engine, opts, winningClient, rescueDir);
      if (job.cancelled) {
        cleanupJobDir(job);
        return;
      }

      if (rescued) {
        const rescueExt = path.extname(rescued.file.name) || '.m4a';
        const moved = path.join(job.dir, `rescued-audio${rescueExt}`);
        renameSync(rescued.file.full, moved);
        safeUnlink(winner.full);
        winner = { name: path.basename(moved), full: moved, size: statSync(moved).size };
        probe = rescued.probe;
      }
      rmSync(rescueDir, { recursive: true, force: true });

      if (!probe.hasAudio) {
        failJob(
          job,
          `This ${platformName} video does not contain a downloadable audio track.`,
          opts.platform === 'instagram' || opts.platform === 'facebook'
            ? 'The Reel may be muted, or its licensed music track requires adding logged-in cookies.txt on the server.'
            : 'Verify the original post has audio enabled, or choose Video Only.',
          'No audio track'
        );
        return;
      }
    }

    const currentExt = path.extname(winner.name).replace(/^\./, '').toLowerCase();

    if (opts.audioExtract === 'mp3') {
      if (!ffmpeg) {
        failJob(
          job,
          'FFmpeg is required to convert audio to MP3.',
          'Choose a native M4A/WebM audio track instead.',
          'FFmpeg unavailable'
        );
        return;
      }
      job.status = 'converting';
      job.stageLabel = `Converting audio to MP3 (${opts.audioQuality.toLowerCase()})…`;
      job.percent = Math.max(job.percent, 88);
      job.speed = null;
      job.eta = 'Almost done';
      job.updatedAt = Date.now();
      broadcast(job);

      const bitrate = opts.audioQuality.toLowerCase();
      const outPath = path.join(job.dir, 'tmp-out-audio.mp3');
      try {
        await runFfmpeg(
          ffmpeg,
          [
            '-y',
            '-hide_banner',
            '-loglevel',
            'error',
            '-i',
            winner.full,
            '-vn',
            '-map',
            '0:a:0',
            '-c:a',
            'libmp3lame',
            '-b:a',
            bitrate,
            '-ar',
            '44100',
            '-ac',
            '2',
            '-id3v2_version',
            '3',
            outPath,
          ],
          { onSpawn: (c) => { job.child = c; } }
        );
        job.child = null;
        if (job.cancelled) {
          cleanupJobDir(job);
          return;
        }
        const finalPath = path.join(job.dir, 'media-final.mp3');
        renameSync(outPath, finalPath);
        safeUnlink(winner.full);
        winner = { name: 'media-final.mp3', full: finalPath, size: statSync(finalPath).size };
        probe = await probeMediaStreams(ffmpeg, finalPath);
      } catch (ffErr) {
        job.child = null;
        safeUnlink(outPath);
        failJob(
          job,
          `Could not convert ${platformName} audio to MP3.`,
          ffErr.message?.slice(0, 200) || 'Try downloading the Original audio format instead.',
          'Conversion failed'
        );
        return;
      }
    } else if (
      ffmpeg &&
      (opts.audioExtract === 'm4a' ||
        (probe.probed && probe.hasVideo) ||
        (currentExt === 'm4a' && probe.probed && !probe.isAacLc))
    ) {
      job.status = 'converting';
      job.stageLabel =
        probe.hasVideo ? 'Extracting audio track (M4A)…' : 'Optimizing audio (AAC-LC)…';
      job.percent = Math.max(job.percent, 90);
      job.speed = null;
      job.eta = 'Almost done';
      job.updatedAt = Date.now();
      broadcast(job);

      const outPath = path.join(job.dir, 'tmp-out-audio.m4a');
      const codecArgs = probe.isAacLc
        ? ['-c:a', 'copy']
        : ['-c:a', 'aac', '-profile:a', 'aac_low', '-b:a', '192k', '-ar', '44100', '-ac', '2'];

      try {
        await runFfmpeg(
          ffmpeg,
          [
            '-y',
            '-hide_banner',
            '-loglevel',
            'error',
            '-i',
            winner.full,
            '-vn',
            '-map',
            '0:a:0',
            ...codecArgs,
            '-disposition:a:0',
            'default',
            '-movflags',
            '+faststart',
            outPath,
          ],
          { onSpawn: (c) => { job.child = c; } }
        );
        job.child = null;
        if (job.cancelled) {
          cleanupJobDir(job);
          return;
        }
        if (existsSync(outPath) && statSync(outPath).size > 0) {
          const finalPath = path.join(job.dir, 'media-final.m4a');
          renameSync(outPath, finalPath);
          safeUnlink(winner.full);
          winner = { name: 'media-final.m4a', full: finalPath, size: statSync(finalPath).size };
          probe = await probeMediaStreams(ffmpeg, finalPath);
        }
      } catch (firstErr) {
        job.child = null;
        safeUnlink(outPath);
        // Secondary minimal fallback in case an older FFmpeg binary rejects -profile:a or -disposition
        try {
          await runFfmpeg(
            ffmpeg,
            [
              '-y',
              '-hide_banner',
              '-loglevel',
              'error',
              '-i',
              winner.full,
              '-vn',
              '-map',
              '0:a:0',
              '-c:a',
              'aac',
              '-b:a',
              '192k',
              '-ar',
              '44100',
              '-ac',
              '2',
              '-movflags',
              '+faststart',
              outPath,
            ],
            { onSpawn: (c) => { job.child = c; } }
          );
          job.child = null;
          if (!job.cancelled && existsSync(outPath) && statSync(outPath).size > 0) {
            const finalPath = path.join(job.dir, 'media-final.m4a');
            renameSync(outPath, finalPath);
            safeUnlink(winner.full);
            winner = { name: 'media-final.m4a', full: finalPath, size: statSync(finalPath).size };
            probe = await probeMediaStreams(ffmpeg, finalPath);
          }
        } catch (secondErr) {
          job.child = null;
          safeUnlink(outPath);
          console.warn(
            `[jobs] M4A compat pass failed (${firstErr?.message || secondErr?.message || 'unknown'})`
          );
          if (opts.audioExtract === 'm4a' && probe.hasVideo) {
            failJob(
              job,
              'Could not extract the M4A audio track from this video.',
              'Try selecting one of the MP3 quality presets instead.',
              'Extraction failed'
            );
            return;
          }
        }
      }
    }

    job.hasAudio = true;
    job.audioCodec = formatAudioLabel(probe) || (opts.audioExtract === 'mp3' ? 'MP3' : 'AAC-LC');
  }

  // =========================================================================
  // COMBINED VIDEO + AUDIO PIPELINE (strict rescue + AAC-LC + no silent trap!)
  // =========================================================================
  if (opts.mode === 'combined' && ffmpeg) {
    let probe = await probeMediaStreams(ffmpeg, winner.full);

    // Multi-stage audio rescue if downloaded file has NO audio track
    if (probe.probed && !probe.hasAudio) {
      const rescueDir = path.join(job.dir, 'audio-rescue');
      job.status = 'merging';
      job.stageLabel = 'Fetching missing audio track…';
      job.percent = Math.max(job.percent, 92);
      job.speed = null;
      job.eta = 'Checking sources…';
      job.updatedAt = Date.now();
      broadcast(job);

      const rescued = await rescueAudioTrack(job, engine, opts, winningClient, rescueDir);
      if (job.cancelled) {
        cleanupJobDir(job);
        return;
      }

      if (rescued) {
        const muxOut = path.join(job.dir, 'tmp-out-rescued.mp4');
        try {
          job.status = 'merging';
          job.stageLabel = 'Merging video with rescued audio…';
          job.percent = 96;
          job.eta = 'Almost done';
          job.updatedAt = Date.now();
          broadcast(job);

          await runFfmpeg(
            ffmpeg,
            [
              '-y',
              '-hide_banner',
              '-loglevel',
              'error',
              '-fflags',
              '+genpts',
              '-i',
              winner.full,
              '-i',
              rescued.file.full,
              '-map',
              '0:v:0',
              '-map',
              '1:a:0',
              '-c:v',
              'copy',
              '-c:a',
              'aac',
              '-profile:a',
              'aac_low',
              '-b:a',
              '192k',
              '-ar',
              '44100',
              '-ac',
              '2',
              '-shortest',
              '-avoid_negative_ts',
              'make_zero',
              '-disposition:v:0',
              'default',
              '-disposition:a:0',
              'default',
              '-metadata:s:a:0',
              'language=und',
              '-movflags',
              '+faststart',
              muxOut,
            ],
            { onSpawn: (c) => { job.child = c; } }
          );
          job.child = null;
          if (existsSync(muxOut) && statSync(muxOut).size > 0) {
            const finalPath = path.join(job.dir, 'media-final.mp4');
            renameSync(muxOut, finalPath);
            safeUnlink(winner.full);
            winner = { name: 'media-final.mp4', full: finalPath, size: statSync(finalPath).size };
            probe = await probeMediaStreams(ffmpeg, winner.full);
          }
        } catch {
          job.child = null;
          safeUnlink(muxOut);
          // Fallback directly to rescued progressive file if it carries both video & audio
          if (rescued.probe.hasVideo) {
            const rescueExt = path.extname(rescued.file.name) || '.mp4';
            const finalPath = path.join(job.dir, `media-final${rescueExt}`);
            renameSync(rescued.file.full, finalPath);
            safeUnlink(winner.full);
            winner = {
              name: path.basename(finalPath),
              full: finalPath,
              size: statSync(finalPath).size,
            };
            probe = rescued.probe;
          }
        }
      }

      rmSync(rescueDir, { recursive: true, force: true });
    }

    if (job.cancelled) {
      cleanupJobDir(job);
      return;
    }

    const currentExt = path.extname(winner.name).replace(/^\./, '').toLowerCase();

    // STRICT "WITH SOUND" GUARD: never silently auto-save a muted video!
    if (probe.probed && !probe.hasAudio && !opts.allowSilent) {
      const actualExt = currentExt || job.ext;
      const stemWithoutExt = job.filename.replace(/\.[^.]+$/, '');
      job.filename = `${stemWithoutExt}.${actualExt}`;
      job.ext = actualExt;
      job.mimeType = getMimeType(actualExt);
      job.filePath = winner.full;
      job.fileSize = winner.size;
      job.hasAudio = false;
      job.audioCodec = null;
      job.videoCodec = formatVideoLabel(probe);
      job.percent = 100;
      job.status = 'no_audio';
      job.stageLabel = 'Blocked silent download — no audio track found';
      job.error = `${platformName} did not serve an audio track for this video (we tried all alternate streams).`;
      job.hint =
        opts.platform === 'instagram' || opts.platform === 'facebook'
          ? 'The Reel may be muted or use licensed music that requires logged-in cookies.txt on the server. You can add cookies.txt (/etc/secrets/cookies.txt) or download the muted video manually below.'
          : 'The source video appears to be silent. You can download the muted video manually below if needed.';
      job.eta = null;
      job.updatedAt = Date.now();
      broadcast(job);
      return;
    }

    if (probe.probed && probe.hasVideo && probe.hasAudio) {
      // Guarantee universal AAC-LC stereo audio + clean PTS + default dispositions + faststart!
      // Re-encodes HE-AAC (mp4a.40.5 from IG Reels), Opus, Vorbis, AC3, EAC3, FLAC -> AAC-LC.
      // Video stream stays `-c:v copy` (zero quality loss, sub-second speed).
      const needsAudioTranscode = currentExt === 'mp4' && !probe.isAacLc;
      const needsFaststartRemux =
        currentExt === 'mp4' &&
        probe.isAacLc &&
        (opts.requiresMerge || opts.formatId.includes('+'));

      if (needsAudioTranscode || needsFaststartRemux) {
        job.status = 'merging';
        job.stageLabel = needsAudioTranscode
          ? 'Optimizing audio (AAC-LC) for all devices…'
          : 'Finalizing MP4 container…';
        job.percent = Math.max(job.percent, 96);
        job.speed = null;
        job.eta = 'Almost done';
        job.updatedAt = Date.now();
        broadcast(job);

        const outPath = path.join(job.dir, 'tmp-out-compat.mp4');
        const audioArgs = needsAudioTranscode
          ? ['-c:a', 'aac', '-profile:a', 'aac_low', '-b:a', '192k', '-ar', '44100', '-ac', '2']
          : ['-c:a', 'copy'];

        try {
          await runFfmpeg(
            ffmpeg,
            [
              '-y',
              '-hide_banner',
              '-loglevel',
              'error',
              '-fflags',
              '+genpts',
              '-i',
              winner.full,
              '-map',
              '0:v:0',
              '-map',
              '0:a:0',
              '-c:v',
              'copy',
              ...audioArgs,
              '-avoid_negative_ts',
              'make_zero',
              '-disposition:v:0',
              'default',
              '-disposition:a:0',
              'default',
              '-metadata:s:a:0',
              'language=und',
              '-movflags',
              '+faststart',
              outPath,
            ],
            { onSpawn: (c) => { job.child = c; } }
          );
          job.child = null;
          if (job.cancelled) {
            cleanupJobDir(job);
            return;
          }
          if (existsSync(outPath) && statSync(outPath).size > 0) {
            const finalPath = path.join(job.dir, 'media-final.mp4');
            renameSync(outPath, finalPath);
            safeUnlink(winner.full);
            winner = { name: 'media-final.mp4', full: finalPath, size: statSync(finalPath).size };
            probe = await probeMediaStreams(ffmpeg, finalPath);
          }
        } catch (firstErr) {
          job.child = null;
          safeUnlink(outPath);
          // Secondary minimal fallback so older system FFmpeg versions still upgrade HE-AAC/Opus -> AAC-LC
          if (needsAudioTranscode && !job.cancelled) {
            try {
              await runFfmpeg(
                ffmpeg,
                [
                  '-y',
                  '-hide_banner',
                  '-loglevel',
                  'error',
                  '-i',
                  winner.full,
                  '-map',
                  '0:v:0',
                  '-map',
                  '0:a:0',
                  '-c:v',
                  'copy',
                  '-c:a',
                  'aac',
                  '-b:a',
                  '192k',
                  '-ar',
                  '44100',
                  '-ac',
                  '2',
                  '-movflags',
                  '+faststart',
                  outPath,
                ],
                { onSpawn: (c) => { job.child = c; } }
              );
              job.child = null;
              if (!job.cancelled && existsSync(outPath) && statSync(outPath).size > 0) {
                const finalPath = path.join(job.dir, 'media-final.mp4');
                renameSync(outPath, finalPath);
                safeUnlink(winner.full);
                winner = { name: 'media-final.mp4', full: finalPath, size: statSync(finalPath).size };
                probe = await probeMediaStreams(ffmpeg, finalPath);
              }
            } catch (secondErr) {
              job.child = null;
              safeUnlink(outPath);
              console.warn(
                `[jobs] MP4 audio compat pass failed (${firstErr?.message || secondErr?.message || 'unknown'})`
              );
            }
          } else {
            console.warn(`[jobs] MP4 faststart remux skipped (${firstErr?.message || 'unknown'})`);
          }
        }
      }

      job.hasAudio = probe.hasAudio;
      job.audioCodec = formatAudioLabel(probe);
      job.videoCodec = formatVideoLabel(probe);
    } else if (probe.probed && !probe.hasAudio && opts.allowSilent) {
      job.hasAudio = false;
      job.audioCodec = null;
      job.videoCodec = formatVideoLabel(probe);
      job.warning = `${platformName} did not provide an audio track for this video.`;
    }
  }

  if (job.cancelled) {
    cleanupJobDir(job);
    return;
  }

  const actualExt = path.extname(winner.name).replace(/^\./, '').toLowerCase() || job.ext;
  const stemWithoutExt = job.filename.replace(/\.[^.]+$/, '');
  job.filename = `${stemWithoutExt}.${actualExt}`;
  job.ext = actualExt;
  job.mimeType = getMimeType(actualExt);
  job.filePath = winner.full;
  job.fileSize = winner.size;
  job.percent = 100;
  job.status = 'ready';
  job.stageLabel = job.warning
    ? 'Ready (video only — no audio track)'
    : job.hasAudio && job.audioCodec
      ? `Ready with sound (${job.audioCodec}) — saving file…`
      : 'Ready — saving file…';
  job.eta = '0s';
  job.updatedAt = Date.now();
  broadcast(job);
}
