/**
 * yt-dlp & FFmpeg engine resolver, media stream prober, metadata extractor,
 * and cross-platform format normalizer (YouTube, Instagram, Facebook, TikTok).
 */
import { spawn, execFile } from 'node:child_process';
import { createWriteStream, existsSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';
import { isAllowedMetaCdnUrl, PLATFORMS } from './platforms.js';
import {
  YOUTUBEI_VERSION,
  extractYoutubeiRawInfo,
  getYoutubeEngineMode,
  isYoutubeiEnabled,
  supportsProxyInYoutubei,
} from './youtubei.js';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER_ROOT = path.resolve(__dirname, '..');

const AUDIO_ONLY_EXTS = new Set(['m4a', 'mp3', 'opus', 'ogg', 'oga', 'wav', 'aac', 'flac', 'weba']);
const VIDEO_CONTAINER_EXTS = new Set(['mp4', 'webm', 'mkv', 'mov', 'flv', '3gp', 'm4v', 'ts']);
const NON_MEDIA_EXTS = new Set(['mhtml', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'vtt', 'srt', 'json']);

let cachedEngine = null;
let cachedRuntimeCookiesPath = null;
let cachedPotPing = { checkedAt: 0, ready: false, baseUrl: null };

/**
 * Redact operator secrets (PO tokens, proxy credentials) from logs and error snippets.
 */
export function redactSensitive(text) {
  let out = String(text || '');
  const poToken = process.env.YOUTUBE_PO_TOKEN?.trim();
  if (poToken && poToken.length >= 6) {
    out = out.split(poToken).join('[REDACTED_TOKEN]');
  }
  const proxy = process.env.YTDLP_PROXY?.trim();
  if (proxy) {
    out = out.split(proxy).join('[REDACTED_PROXY]');
  }
  const ytProxy = process.env.YOUTUBE_PROXY?.trim();
  if (ytProxy) {
    out = out.split(ytProxy).join('[REDACTED_YT_PROXY]');
  }
  const potUrl = process.env.YOUTUBE_POT_PROVIDER_URL?.trim();
  if (potUrl && /:\/\/[^/\s:@]+:[^/\s@]+@/.test(potUrl)) {
    out = out.split(potUrl).join('[REDACTED_POT_URL]');
  }
  // Mask any inline URL basic-auth credentials user:pass@host
  out = out.replace(/(https?|socks5h?|socks4a?):\/\/[^/\s:@]+:[^/\s@]+@/gi, '$1://***@');
  return out;
}

/**
 * Locate ffmpeg executable (env override -> ffmpeg-static -> system PATH).
 */
export async function resolveFfmpeg() {
  const candidates = [
    process.env.FFMPEG_PATH,
    typeof ffmpegStatic === 'string' ? ffmpegStatic : null,
    'ffmpeg',
  ].filter(Boolean);

  for (const bin of candidates) {
    try {
      if (bin !== 'ffmpeg' && !existsSync(bin)) continue;
      await execFileAsync(bin, ['-version'], { timeout: 5000 });
      return bin;
    } catch {
      // try next
    }
  }
  return null;
}

/**
 * Locate yt-dlp executable (env -> server/bin/yt-dlp -> PATH -> python3 -m yt_dlp).
 */
export async function resolveYtdlp() {
  const localBin = path.join(SERVER_ROOT, 'bin', process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');
  const candidates = [
    process.env.YTDLP_PATH ? { cmd: process.env.YTDLP_PATH, prefixArgs: [] } : null,
    existsSync(localBin) ? { cmd: localBin, prefixArgs: [] } : null,
    { cmd: 'yt-dlp', prefixArgs: [] },
    { cmd: 'python3', prefixArgs: ['-m', 'yt_dlp'] },
    { cmd: 'python', prefixArgs: ['-m', 'yt_dlp'] },
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      const { stdout } = await execFileAsync(candidate.cmd, [...candidate.prefixArgs, '--version'], {
        timeout: 6000,
      });
      const version = stdout.trim().split('\n')[0];
      if (version) {
        return { ...candidate, version };
      }
    } catch {
      // try next
    }
  }
  return null;
}

/**
 * Detect a JavaScript runtime supported by modern yt-dlp EJS challenge solving.
 * yt-dlp 2026 requires Deno >= 2.0, Bun >= 1.0, or Node.js >= 22.0.0.
 */
async function resolveJsRuntime() {
  // 1. Prefer Deno (default Tier-1 runtime in yt-dlp)
  for (const bin of [process.env.DENO_PATH, 'deno'].filter(Boolean)) {
    try {
      const { stdout } = await execFileAsync(bin, ['--version'], { timeout: 3000 });
      const m = stdout.match(/deno\s+(\d+)\.(\d+)/i);
      if (m && Number(m[1]) >= 2) {
        return { name: 'deno', path: bin, version: `${m[1]}.${m[2]}` };
      }
    } catch {
      // try next
    }
  }

  // 2. Try Bun
  for (const bin of [process.env.BUN_PATH, 'bun'].filter(Boolean)) {
    try {
      const { stdout } = await execFileAsync(bin, ['--version'], { timeout: 3000 });
      const v = stdout.trim().split('\n')[0];
      if (/^\d+\.\d+/.test(v)) {
        return { name: 'bun', path: bin, version: v };
      }
    } catch {
      // try next
    }
  }

  // 3. Try Node.js >= 22.0.0 (yt-dlp rejects Node 20.x as unsupported)
  const nodeMajor = Number(String(process.versions.node || '0').split('.')[0]);
  if (nodeMajor >= 22) {
    return { name: 'node', path: process.execPath, version: process.versions.node };
  }
  try {
    const { stdout } = await execFileAsync('node', ['--version'], { timeout: 3000 });
    const m = stdout.trim().match(/^v(\d+)\.(\d+\.\d+)/);
    if (m && Number(m[1]) >= 22) {
      return { name: 'node', path: 'node', version: `${m[1]}.${m[2]}` };
    }
  } catch {
    // ignore
  }

  return null;
}

/**
 * Probe optional yt-dlp enhancements (curl_cffi TLS impersonation, yt-dlp-ejs,
 * and bgutil-ytdlp-pot-provider plugin).
 */
async function detectYtdlpExtras(ytdlpRunner) {
  let impersonationReady = false;
  let ejsAvailable = false;
  let potPluginAvailable = false;
  if (!ytdlpRunner) return { impersonationReady, ejsAvailable, potPluginAvailable };

  try {
    const { stdout } = await execFileAsync(
      ytdlpRunner.cmd,
      [...ytdlpRunner.prefixArgs, '--list-impersonate-targets'],
      { timeout: 6000 }
    );
    const lines = stdout.split(/\r?\n/);
    impersonationReady = lines.some(
      (l) => /chrome|safari|edge|firefox/i.test(l) && !/unavailable/i.test(l)
    );
  } catch {
    impersonationReady = false;
  }

  // Check if yt_dlp_ejs & bgutil PO token plugin are installed in yt-dlp's Python runtime
  const pyCandidates = ['/opt/ytdlp-venv/bin/python3', 'python3'];
  for (const py of pyCandidates) {
    if (py.startsWith('/') && !existsSync(py)) continue;
    if (!ejsAvailable) {
      try {
        await execFileAsync(py, ['-c', 'import yt_dlp_ejs'], { timeout: 3000 });
        ejsAvailable = true;
      } catch {
        // try next
      }
    }
    if (!potPluginAvailable) {
      try {
        await execFileAsync(
          py,
          ['-c', 'import yt_dlp_plugins.extractor.getpot_bgutil_http'],
          { timeout: 3000 }
        );
        potPluginAvailable = true;
      } catch {
        // try next
      }
    }
    if (ejsAvailable && potPluginAvailable) break;
  }

  return { impersonationReady, ejsAvailable, potPluginAvailable };
}

/**
 * Resolve configured or default loopback bgutil PO token HTTP server base URL.
 */
function resolvePotProviderUrl() {
  const custom = process.env.YOUTUBE_POT_PROVIDER_URL?.trim();
  if (custom && /^https?:\/\//i.test(custom)) {
    return custom.replace(/\/+$/, '');
  }
  return 'http://127.0.0.1:4416';
}

/**
 * Quick 15s-cached liveness probe against the bgutil PO token HTTP provider (`/ping`).
 */
export async function getPotServerStatus(forceRefresh = false) {
  const baseUrl = resolvePotProviderUrl();
  const now = Date.now();
  if (!forceRefresh && cachedPotPing.baseUrl === baseUrl && now - cachedPotPing.checkedAt < 15_000) {
    return cachedPotPing.ready;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1200);
  try {
    const res = await fetch(`${baseUrl}/ping`, { method: 'GET', signal: controller.signal });
    clearTimeout(timer);
    res.body?.cancel?.().catch?.(() => {});
    cachedPotPing = { checkedAt: now, ready: res.ok, baseUrl };
    return res.ok;
  } catch {
    clearTimeout(timer);
    cachedPotPing = { checkedAt: now, ready: false, baseUrl };
    return false;
  }
}

const VALID_PROXY_RE = /^(https?|socks5h?|socks4a?):\/\//i;

/**
 * Resolve optional proxy URL for a given platform.
 * For YouTube, `YOUTUBE_PROXY` takes precedence over `YTDLP_PROXY` so operators on
 * Railway/Render can route ONLY YouTube through a residential proxy while keeping
 * Instagram, Facebook, and TikTok direct (saving per-GB proxy bandwidth).
 */
export function resolveProxyForPlatform(platform) {
  if (platform === 'youtube') {
    const ytProxy = process.env.YOUTUBE_PROXY?.trim();
    if (ytProxy && VALID_PROXY_RE.test(ytProxy)) return ytProxy;
  }
  const globalProxy = process.env.YTDLP_PROXY?.trim();
  if (globalProxy && VALID_PROXY_RE.test(globalProxy)) return globalProxy;
  return null;
}

let cachedCookiesSource = 'none';
let cachedCookiesMeta = {
  loaded: false,
  source: 'none',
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

const YT_AUTH_COOKIE_NAMES = new Set([
  'LOGIN_INFO',
  'SID',
  'HSID',
  'SSID',
  'APISID',
  'SAPISID',
  '__Secure-1PSID',
  '__Secure-3PSID',
  '__Secure-1PAPISID',
  '__Secure-3PAPISID',
  '__Secure-1PSIDTS',
  '__Secure-3PSIDTS',
]);

function stripCookieField(v) {
  return String(v ?? '').replace(/[\r\n\t]/g, '');
}

/**
 * Normalize raw cookie text (Netscape `cookies.txt` OR Cookie-Editor / EditThisCookie JSON)
 * into strict Netscape HTTP Cookie File format required by yt-dlp's YoutubeDLCookieJar.
 * Also collects non-sensitive boolean diagnostics (never exposes cookie names/values!).
 */
export function normalizeCookiesPayload(rawInput) {
  let text = String(rawInput || '').replace(/^\uFEFF/, '');
  if (!text.includes('\n') && (text.includes('\\n') || text.includes('\\t'))) {
    text = text.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\\t/g, '\t');
  } else {
    text = text.replace(/\r\n?/g, '\n');
  }
  text = text.trim();

  const emptyMeta = {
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
  if (!text) return { text: '', meta: emptyMeta };

  let convertedFromJson = false;
  let rows = [];

  // Auto-convert JSON array (Cookie-Editor / EditThisCookie / Chrome extensions)
  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.cookies)
          ? parsed.cookies
          : null;
      if (list && list.length > 0 && list.some((c) => c && typeof c.domain === 'string' && c.name)) {
        convertedFromJson = true;
        for (const c of list) {
          if (!c || typeof c.domain !== 'string' || typeof c.name !== 'string') continue;
          let domain = stripCookieField(c.domain).trim();
          if (!domain) continue;
          const hostOnly = c.hostOnly === true;
          if (!hostOnly && !domain.startsWith('.')) {
            domain = `.${domain}`;
          }
          const includeSub = domain.startsWith('.') ? 'TRUE' : 'FALSE';
          const cookiePath = stripCookieField(c.path || '/') || '/';
          const secure = c.secure ? 'TRUE' : 'FALSE';
          const expRaw = c.session ? 0 : (c.expirationDate ?? c.expires ?? c.expiry ?? 0);
          const expiry = Number.isFinite(Number(expRaw)) && Number(expRaw) > 0
            ? Math.floor(Number(expRaw))
            : 0;
          const name = stripCookieField(c.name);
          const value = stripCookieField(c.value ?? '');
          if (!name) continue;
          rows.push({ domain, includeSub, path: cookiePath, secure, expiry, name, value });
        }
      }
    } catch {
      // Not valid JSON — fall through to Netscape parser
    }
  }

  // Parse Netscape tab-separated lines (handles missing header & #HttpOnly_ prefix)
  const netscapeLines = [];
  if (!convertedFromJson) {
    for (const rawLine of text.split('\n')) {
      const line = rawLine.trimEnd();
      if (!line.trim()) continue;
      const isHttpOnly = line.startsWith('#HttpOnly_');
      if (line.startsWith('#') && !isHttpOnly) continue;

      const body = isHttpOnly ? line.slice('#HttpOnly_'.length) : line;
      const cols = body.split('\t');
      if (cols.length >= 7) {
        const domain = cols[0].trim();
        const includeSub = cols[1].trim().toUpperCase() === 'TRUE' ? 'TRUE' : 'FALSE';
        const cookiePath = cols[2].trim() || '/';
        const secure = cols[3].trim().toUpperCase() === 'TRUE' ? 'TRUE' : 'FALSE';
        const expiryNum = Number(cols[4].trim());
        const expiry = Number.isFinite(expiryNum) && expiryNum > 0 ? Math.floor(expiryNum) : 0;
        const name = cols[5];
        const value = cols.slice(6).join('\t');
        if (domain && name) {
          rows.push({ domain, includeSub, path: cookiePath, secure, expiry, name, value });
          netscapeLines.push(
            `${isHttpOnly ? '#HttpOnly_' : ''}${domain}\t${includeSub}\t${cookiePath}\t${secure}\t${expiry}\t${name}\t${value}`
          );
        }
      }
    }
  } else {
    for (const r of rows) {
      netscapeLines.push(
        `${r.domain}\t${r.includeSub}\t${r.path}\t${r.secure}\t${r.expiry}\t${r.name}\t${r.value}`
      );
    }
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const meta = {
    validFormat: rows.length > 0,
    convertedFromJson,
    cookieCount: rows.length,
    youtube: false,
    youtubeAuth: false,
    instagram: false,
    instagramAuth: false,
    facebook: false,
    facebookAuth: false,
  };

  for (const r of rows) {
    const d = r.domain.toLowerCase().replace(/^\./, '');
    const notExpired = r.expiry === 0 || r.expiry > nowSec;
    if (d === 'youtube.com' || d.endsWith('.youtube.com')) {
      meta.youtube = true;
      if (notExpired && YT_AUTH_COOKIE_NAMES.has(r.name) && r.value.length > 2) {
        meta.youtubeAuth = true;
      }
    } else if (d === 'google.com' || d.endsWith('.google.com')) {
      if (notExpired && YT_AUTH_COOKIE_NAMES.has(r.name) && r.value.length > 2) {
        meta.youtubeAuth = true;
      }
    } else if (d === 'instagram.com' || d.endsWith('.instagram.com')) {
      meta.instagram = true;
      if (notExpired && r.name === 'sessionid' && r.value.length > 5) {
        meta.instagramAuth = true;
      }
    } else if (d === 'facebook.com' || d.endsWith('.facebook.com')) {
      meta.facebook = true;
      if (notExpired && (r.name === 'c_user' || r.name === 'xs') && r.value.length > 2) {
        meta.facebookAuth = true;
      }
    }
  }

  if (!meta.validFormat) {
    return { text: '', meta };
  }

  const out = `# Netscape HTTP Cookie File\n# Normalized automatically by AllVideoSaver\n${netscapeLines.join('\n')}\n`;
  return { text: out, meta };
}

function writeNormalizedRuntimeCookies(rawText, source) {
  const { text, meta } = normalizeCookiesPayload(rawText);
  if (!meta.validFormat || !text) {
    cachedCookiesSource = source;
    cachedCookiesMeta = { loaded: false, source, ...meta };
    return null;
  }
  const writable = path.join(os.tmpdir(), 'allvideosaver-cookies.txt');
  writeFileSync(writable, text, { mode: 0o600, encoding: 'utf8' });
  cachedRuntimeCookiesPath = writable;
  cachedCookiesSource = source;
  cachedCookiesMeta = { loaded: true, source, ...meta };
  return writable;
}

/**
 * Locate and normalize optional cookies for login-gated / anti-bot content (YT / IG / FB).
 * Accepts BOTH Netscape `cookies.txt` AND Cookie-Editor JSON exports automatically!
 * Priority:
 *   1. COOKIES_FILE path
 *   2. local server/cookies.txt
 *   3. Mounted secret/volume files: /etc/secrets/cookies.txt (Render), /app/secrets/cookies.txt (Volume)
 *   4. COOKIES_TEXT env var (raw cookies.txt or JSON pasted straight into Environment Variables)
 *   5. COOKIES_BASE64 env var (base64-encoded cookies.txt or JSON)
 * Always writes a writable 0600 temp copy so yt-dlp can read/write refreshed cookies safely.
 */
export function resolveCookiesFile() {
  if (cachedRuntimeCookiesPath && existsSync(cachedRuntimeCookiesPath) && cachedCookiesMeta.loaded) {
    return cachedRuntimeCookiesPath;
  }

  const fileCandidates = [
    { path: process.env.COOKIES_FILE?.trim(), source: 'file' },
    { path: path.join(SERVER_ROOT, 'cookies.txt'), source: 'file' },
    { path: '/etc/secrets/cookies.txt', source: 'secret' },
    { path: '/app/secrets/cookies.txt', source: 'secret' },
  ];

  for (const cand of fileCandidates) {
    if (cand.path && existsSync(cand.path)) {
      try {
        const raw = readFileSync(cand.path, 'utf8');
        const written = writeNormalizedRuntimeCookies(raw, cand.source);
        if (written) return written;
        // File exists but invalid format: do NOT pass broken file to yt-dlp (would crash every request)
        return null;
      } catch {
        // try next
      }
    }
  }

  const rawText = process.env.COOKIES_TEXT;
  if (rawText && rawText.trim().length > 0) {
    try {
      return writeNormalizedRuntimeCookies(rawText, 'env');
    } catch {
      // ignore
    }
  }

  const b64 = process.env.COOKIES_BASE64;
  if (b64 && b64.trim().length > 0) {
    try {
      const decoded = Buffer.from(b64.trim(), 'base64').toString('utf8');
      return writeNormalizedRuntimeCookies(decoded, 'env');
    } catch {
      // ignore
    }
  }

  cachedCookiesSource = 'none';
  cachedCookiesMeta = {
    loaded: false,
    source: 'none',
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
  return null;
}

export function getCookiesSource() {
  resolveCookiesFile();
  return cachedCookiesMeta.loaded ? cachedCookiesSource : 'none';
}

export function getCookiesMeta() {
  resolveCookiesFile();
  return { ...cachedCookiesMeta };
}

export function resetCookiesCacheForTest() {
  cachedRuntimeCookiesPath = null;
  cachedCookiesSource = 'none';
  cachedCookiesMeta = {
    loaded: false,
    source: 'none',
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
}

/**
 * Inspect and cache the runtime extraction stack.
 */
export async function getEngineStatus(forceRefresh = false) {
  const cookiesLoaded = Boolean(resolveCookiesFile());
  const cookies = { ...cachedCookiesMeta };
  const cookiesSource = cookiesLoaded ? cachedCookiesSource : 'none';
  const youtubeProxySet = VALID_PROXY_RE.test(process.env.YOUTUBE_PROXY?.trim() || '');
  const globalProxySet = VALID_PROXY_RE.test(process.env.YTDLP_PROXY?.trim() || '');

  if (cachedEngine && !forceRefresh) {
    const potServerReady = cachedEngine.potPluginAvailable
      ? await getPotServerStatus(false)
      : false;
    return {
      ...cachedEngine,
      potServerReady,
      cookiesLoaded,
      cookiesSource,
      cookies,
      youtubeProxySet,
      globalProxySet,
      youtubeNodeEngine: isYoutubeiEnabled() ? `youtubei.js@${YOUTUBEI_VERSION}` : null,
      youtubeEngineMode: getYoutubeEngineMode(),
    };
  }
  const [ytdlp, ffmpegPath, jsRuntime] = await Promise.all([
    resolveYtdlp(),
    resolveFfmpeg(),
    resolveJsRuntime(),
  ]);
  const extras = await detectYtdlpExtras(ytdlp);
  const potServerReady = extras.potPluginAvailable ? await getPotServerStatus(true) : false;
  cachedEngine = {
    ytdlpAvailable: Boolean(ytdlp),
    ytdlpVersion: ytdlp?.version || null,
    ytdlpRunner: ytdlp,
    ffmpegAvailable: Boolean(ffmpegPath),
    ffmpegPath,
    nodePath: process.execPath,
    jsRuntime,
    impersonationReady: extras.impersonationReady,
    ejsAvailable: extras.ejsAvailable,
    potPluginAvailable: extras.potPluginAvailable,
    potServerReady,
    cookiesLoaded,
    cookiesSource,
    cookies,
    youtubeProxySet,
    globalProxySet,
    youtubeNodeEngine: isYoutubeiEnabled() ? `youtubei.js@${YOUTUBEI_VERSION}` : null,
    youtubeEngineMode: getYoutubeEngineMode(),
  };
  return cachedEngine;
}

/**
 * Parse a validated YouTube attempt token into `{ client, skipWebpage, skipCookies }`.
 * Examples:
 *   null -> { client: null, skipWebpage: false, skipCookies: false }
 *   'ios_producer@noweb' -> { client: 'ios_producer', skipWebpage: true, skipCookies: false }
 *   'visionos,ios_producer@nocookies' -> { client: 'visionos,ios_producer', skipWebpage: false, skipCookies: true }
 */
export function parseClientProfile(spec) {
  if (!spec || typeof spec !== 'string') {
    return { client: null, skipWebpage: false, skipCookies: false };
  }
  const parts = spec.trim().split('@');
  const client = parts[0] && parts[0] !== 'default' ? parts[0] : null;
  const flags = new Set(parts.slice(1).map((f) => f.toLowerCase()));
  return {
    client,
    skipWebpage: flags.has('noweb'),
    skipCookies: flags.has('nocookies'),
  };
}

/**
 * Return ordered YouTube InnerTube player_client fallback profiles tuned for yt-dlp 2026.12+.
 * - When cookies ARE loaded, try `tv_downgraded,tv_samsung` FIRST: both support cookies
 *   (`SUPPORTS_COOKIES=True`) and require ZERO GVS PO token (`bgutil`), avoiding the 20s
 *   cold BotGuard mint on low-CPU servers like Render Free Tier (0.1 vCPU)!
 * - `null` lets yt-dlp use its built-in default client set (tv_samsung,visionos logged out;
 *   tv_downgraded,web logged in, which triggers bgutil PO token).
 * - `@noweb` adds `player_skip=webpage` (avoids webpage bot-gate on ios_producer).
 * - `@nocookies` retries a public video without cookies in case cookies.txt was rotated/expired.
 */
export function getYouTubeClientLadder(hasCookies = false) {
  const custom = process.env.YOUTUBE_PLAYER_CLIENT?.trim();
  if (custom) {
    if (custom.toLowerCase() === 'none') return [null];
    return [custom, null];
  }
  if (hasCookies) {
    return [
      'tv_downgraded,tv_samsung',
      null,
      'mweb,web_safari',
      'visionos,ios_producer@nocookies',
    ];
  }
  return [
    null,
    'ios_producer@noweb',
    'android_vr,mweb,web_safari',
    'tv_downgraded,web_embedded,ios',
  ];
}

const NO_POT_CLIENTS = new Set(['tv_downgraded', 'tv_samsung', 'tv', 'visionos', 'ios_producer']);

function profileNeedsPoToken(profile) {
  if (!profile?.client) return true; // default may include `web`
  const list = profile.client
    .split(',')
    .map((s) => s.trim().toLowerCase().replace(/^-/, ''))
    .filter(Boolean);
  if (list.length === 0) return true;
  return list.some((c) => !NO_POT_CLIENTS.has(c));
}

/**
 * Compose `--extractor-args` values for YouTube (and optional bgutil PO token HTTP plugin)
 * without duplicating keys.
 */
function buildYouTubeExtractorArgList(profile, engine) {
  const result = [];
  const parts = [];
  const rawExtra = process.env.YOUTUBE_EXTRACTOR_ARGS?.trim();
  if (rawExtra) {
    for (const seg of rawExtra.split(';')) {
      const s = seg.trim();
      if (s) parts.push(s);
    }
  }

  const hasKey = (prefix) => parts.some((p) => p.toLowerCase().startsWith(prefix.toLowerCase()));

  if (profile?.client) {
    const filtered = parts.filter((p) => !p.toLowerCase().startsWith('player_client='));
    parts.length = 0;
    parts.push(`player_client=${profile.client}`, ...filtered);
  }

  if (profile?.skipWebpage && !hasKey('player_skip=')) {
    parts.push('player_skip=webpage');
  }

  // Skip unused translated subtitle lists to reduce HTTP round-trips & JSON size
  if (!hasKey('skip=')) {
    parts.push('skip=translated_subs');
  }

  const poToken = process.env.YOUTUBE_PO_TOKEN?.trim();
  if (poToken && !hasKey('po_token=')) {
    parts.push(`po_token=${poToken}`);
  }

  if (parts.length > 0) {
    result.push(`youtube:${parts.join(';')}`);
  }

  // Correct official plugin syntax for bgutil-ytdlp-pot-provider v1.x / v2.x:
  //   --extractor-args "youtubepot-bgutilhttp:base_url=http://127.0.0.1:4416"
  // Only wire when the selected client profile can actually use a PO token.
  if (profileNeedsPoToken(profile)) {
    const customPotUrl = process.env.YOUTUBE_POT_PROVIDER_URL?.trim();
    if (customPotUrl && /^https?:\/\//i.test(customPotUrl)) {
      result.push(`youtubepot-bgutilhttp:base_url=${customPotUrl.replace(/\/+$/, '')}`);
    } else if (engine?.potPluginAvailable && engine?.potServerReady) {
      result.push('youtubepot-bgutilhttp:base_url=http://127.0.0.1:4416');
    }
  }

  return result;
}

const YTDLP_CACHE_DIR = path.join(os.tmpdir(), 'allvideosaver-ytdlp-cache');

/**
 * Common safe flags for yt-dlp invocations (no shell execution!).
 * Intentionally avoids forcing a global --user-agent on IG/FB/TikTok so yt-dlp's
 * per-endpoint mobile/web UAs and curl_cffi TLS impersonation work cleanly.
 */
export function buildBaseArgs(engine, platform, extraOpts = {}) {
  const args = [
    '--no-playlist',
    '--no-warnings',
    '--cache-dir',
    YTDLP_CACHE_DIR,
    '--socket-timeout',
    '20',
    '--retries',
    '2',
    '--fragment-retries',
    '2',
  ];

  if (process.env.YTDLP_FORCE_IPV4 === '1') {
    args.push('--force-ipv4');
  }

  const proxy = resolveProxyForPlatform(platform);
  if (proxy) {
    args.push('--proxy', proxy);
  }

  let skipCookies = Boolean(extraOpts.skipCookies);

  if (platform === 'youtube') {
    if (engine.jsRuntime) {
      args.push('--js-runtimes', `${engine.jsRuntime.name}:${engine.jsRuntime.path}`);
      if (!engine.ejsAvailable && process.env.YTDLP_DISABLE_REMOTE_EJS !== '1') {
        args.push('--remote-components', 'ejs:github');
      }
    }
    const profile = parseClientProfile(extraOpts.youtubeClient || null);
    if (profile.skipCookies) skipCookies = true;
    const ytArgList = buildYouTubeExtractorArgList(profile, engine);
    for (const ea of ytArgList) {
      args.push('--extractor-args', ea);
    }
  }

  if (engine.ffmpegPath) {
    args.push('--ffmpeg-location', engine.ffmpegPath);
  }

  const cookiesFile = skipCookies ? null : resolveCookiesFile();
  if (cookiesFile) {
    args.push('--cookies', cookiesFile);
  }

  return args;
}

/**
 * Run ffmpeg cleanly without a shell. Supports timeout and cancellation via onSpawn.
 */
export function runFfmpeg(ffmpegPath, args, { timeoutMs = 120_000, onSpawn } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, args, {
      shell: false,
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    if (typeof onSpawn === 'function') onSpawn(child);

    let stderr = '';
    let finished = false;
    const timer = setTimeout(() => {
      if (finished) return;
      finished = true;
      try {
        child.kill('SIGTERM');
        setTimeout(() => child.kill('SIGKILL'), 2000).unref?.();
      } catch {
        // ignore
      }
      reject(new Error('FFmpeg processing timed out.'));
    }, timeoutMs);

    child.stderr.on('data', (chunk) => {
      if (stderr.length < 16_000) stderr += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      if (finished) return;
      finished = true;
      reject(err);
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (finished) return;
      finished = true;
      if (code === 0) {
        resolve({ stderr });
      } else {
        reject(new Error(stderr.trim().slice(-400) || `FFmpeg exited with code ${code}`));
      }
    });
  });
}

/**
 * Inspect actual video & audio streams inside a local media file using `ffmpeg -i`.
 * Works without `ffprobe` (fully compatible with `ffmpeg-static` and system FFmpeg).
 */
export function probeMediaStreams(ffmpegPath, filePath) {
  if (!ffmpegPath || !filePath || !existsSync(filePath)) {
    return Promise.resolve({
      probed: false,
      hasVideo: false,
      hasAudio: false,
      videoCodec: null,
      audioCodec: null,
      audioProfile: null,
      isAacLc: false,
      isH264: false,
    });
  }

  return new Promise((resolve) => {
    const child = spawn(ffmpegPath, ['-hide_banner', '-i', filePath], {
      shell: false,
      stdio: ['ignore', 'ignore', 'pipe'],
    });

    let stderr = '';
    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      resolve({
        probed: false,
        hasVideo: false,
        hasAudio: false,
        videoCodec: null,
        audioCodec: null,
        audioProfile: null,
        isAacLc: false,
        isH264: false,
      });
    }, 10_000);

    child.stderr.on('data', (chunk) => {
      if (stderr.length < 24_000) stderr += chunk.toString('utf8');
    });

    child.on('error', () => {
      clearTimeout(timer);
      resolve({
        probed: false,
        hasVideo: false,
        hasAudio: false,
        videoCodec: null,
        audioCodec: null,
        audioProfile: null,
        isAacLc: false,
        isH264: false,
      });
    });

    child.on('close', () => {
      clearTimeout(timer);
      let hasVideo = false;
      let hasAudio = false;
      let videoCodec = null;
      let audioCodec = null;
      let audioProfile = null;

      for (const line of stderr.split(/\r?\n/)) {
        const vm = line.match(/Stream #\d+:\d+.*?:\s*Video:\s*([a-z0-9_]+)/i);
        if (vm && !/attached pic|mjpeg|png/i.test(line)) {
          hasVideo = true;
          if (!videoCodec) videoCodec = vm[1].toLowerCase();
          continue;
        }
        const am = line.match(/Stream #\d+:\d+.*?:\s*Audio:\s*([a-z0-9_]+)(?:\s*\(([^)]+)\))?/i);
        if (am) {
          hasAudio = true;
          if (!audioCodec) {
            audioCodec = am[1].toLowerCase();
            // e.g. "aac (LC) (mp4a / ...)" vs "aac (HE-AAC) (mp4a / ...)"
            const prof = (am[2] || '').trim();
            if (prof && !prof.includes('/')) {
              audioProfile = prof;
            }
          }
        }
      }

      const isAacLc =
        audioCodec === 'aac' &&
        typeof audioProfile === 'string' &&
        audioProfile.toUpperCase() === 'LC';
      const isH264 = videoCodec === 'h264';

      resolve({
        probed: true,
        hasVideo,
        hasAudio,
        videoCodec,
        audioCodec,
        audioProfile,
        isAacLc,
        isH264,
      });
    });
  });
}

/**
 * Canonicalize YouTube share links (`youtu.be/<id>?si=...`, `/embed/<id>`, `m.youtube.com`,
 * and radio/mix `list=RD...` query params) to clean canonical video URLs without dropping
 * `music.youtube.com`, `/shorts/`, or `/live/` semantics.
 */
export function canonicalizeYouTubeUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }

  const host = parsed.hostname.toLowerCase();
  const isMusic = host === 'music.youtube.com';
  const baseHost = isMusic ? 'music.youtube.com' : 'www.youtube.com';
  const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

  // Short link: https://youtu.be/uPEW0H0J-YQ?si=...
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
    if (YT_ID_RE.test(seg)) {
      return `https://www.youtube.com/watch?v=${seg}`;
    }
    return url;
  }

  // Standard watch URL (strip si, feature, pp, list, index, start_radio tracking clutter)
  if (parsed.pathname === '/watch') {
    const v = parsed.searchParams.get('v') || '';
    if (YT_ID_RE.test(v)) {
      return `https://${baseHost}/watch?v=${v}`;
    }
    return url;
  }

  // Embed / v / e URLs -> watch?v=
  const embedMatch = parsed.pathname.match(/^\/(?:embed|v|e)\/([A-Za-z0-9_-]{11})(?:\/|$)/);
  if (embedMatch?.[1]) {
    return `https://www.youtube.com/watch?v=${embedMatch[1]}`;
  }

  // Shorts / Live URLs -> keep clean canonical path, strip tracking params
  const shortsOrLive = parsed.pathname.match(/^\/(shorts|live)\/([A-Za-z0-9_-]{11})(?:\/|$)/i);
  if (shortsOrLive?.[2]) {
    return `https://www.youtube.com/${shortsOrLive[1].toLowerCase()}/${shortsOrLive[2]}`;
  }

  return url;
}

/**
 * Safely canonicalize YouTube share links and resolve Instagram mobile share links
 * (/share/reel/..., /share/p/..., /share/v/...) while strictly enforcing domain whitelists.
 */
export async function resolveShareUrl(url, platform) {
  if (platform === 'youtube') return canonicalizeYouTubeUrl(url);
  if (platform !== 'instagram') return url;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }

  if (!/^\/share\/(reel|reels|p|v)\//i.test(parsed.pathname)) {
    return url;
  }

  const allowedHosts = new Set(PLATFORMS.instagram.domains);
  let current = parsed.toString();

  for (let hop = 0; hop < 3; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml',
        },
      });
      clearTimeout(timer);
      const loc = res.headers.get('location');
      res.body?.cancel?.().catch?.(() => {});
      if (res.status >= 300 && res.status < 400 && loc) {
        const nextUrl = new URL(loc, current);
        if (
          (nextUrl.protocol === 'https:' || nextUrl.protocol === 'http:') &&
          allowedHosts.has(nextUrl.hostname.toLowerCase()) &&
          !nextUrl.pathname.startsWith('/accounts/login')
        ) {
          current = nextUrl.toString();
          if (/^\/(reel|reels|p|tv)\/[A-Za-z0-9_-]+/i.test(nextUrl.pathname)) {
            return `https://www.instagram.com${nextUrl.pathname.replace(/\/?$/, '/')}`;
          }
          continue;
        }
      }
      break;
    } catch {
      clearTimeout(timer);
      break;
    }
  }

  // Fallback: direct /share/reel/<shortcode>/ -> /reel/<shortcode>/ if shortcode looks standard
  const m = parsed.pathname.match(/^\/share\/(reel|reels|p|v)\/([A-Za-z0-9_-]{8,16})\/?$/i);
  if (m) {
    const kind = m[1].toLowerCase() === 'p' ? 'p' : 'reel';
    return `https://www.instagram.com/${kind}/${m[2]}/`;
  }
  return url;
}

/**
 * Return safe canonical alternate URLs for Instagram/Facebook audio-rescue probes.
 */
export function getAlternateMediaUrls(url, platform) {
  const candidates = [];
  const add = (u) => {
    if (u && u !== url && !candidates.includes(u)) candidates.push(u);
  };

  if (platform === 'instagram') {
    const m = String(url || '').match(
      /instagram\.com\/(?:[^/]+\/)?(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i
    );
    if (m) {
      const code = m[2];
      add(`https://www.instagram.com/reel/${code}/`);
      add(`https://www.instagram.com/p/${code}/`);
      add(`https://www.instagram.com/reel/${code}/embed/captioned/`);
    }
  } else if (platform === 'facebook') {
    const mReel = String(url || '').match(/facebook\.com\/(?:reel|videos)\/(\d{6,25})/i);
    const mWatch = String(url || '').match(/[?&]v=(\d{6,25})/i);
    const id = mReel?.[1] || mWatch?.[1];
    if (id) {
      add(`https://www.facebook.com/watch/?v=${id}`);
      add(`https://www.facebook.com/reel/${id}/`);
      add(`https://m.facebook.com/watch/?v=${id}`);
    }
  }

  return candidates;
}

function unescapeJsonUrl(raw) {
  return String(raw || '')
    .replace(/\\\//g, '/')
    .replace(/\\u0026/gi, '&')
    .replace(/\\u003d/gi, '=')
    .replace(/&amp;/gi, '&')
    .trim();
}

/**
 * Last-resort SSRF-safe Instagram HTML/embed scanner for separate music audio URLs
 * (music_asset_info / original_sound_info progressive_download_url or audio/mp4 DASH BaseURL).
 * Only returns URLs strictly matching allowed Meta CDN hosts over HTTPS.
 */
export async function extractInstagramFallbackAudioUrl(url) {
  const m = String(url || '').match(
    /instagram\.com\/(?:[^/]+\/)?(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i
  );
  if (!m) return null;
  const code = m[2];
  const pages = [
    `https://www.instagram.com/reel/${code}/`,
    `https://www.instagram.com/reel/${code}/embed/captioned/`,
  ];

  const patterns = [
    /"fast_start_progressive_download_url"\s*:\s*"(https?:\\?\/\\?\/[^"]+)"/gi,
    /"progressive_download_url"\s*:\s*"(https?:\\?\/\\?\/[^"]+)"/gi,
    /"audio_src"\s*:\s*"(https?:\\?\/\\?\/[^"]+)"/gi,
    /"audio_url"\s*:\s*"(https?:\\?\/\\?\/[^"]+)"/gi,
    /contentType=\\?"audio\\?"[\s\S]{0,600}?<BaseURL[^>]*>(https?:[^<]+)<\/BaseURL>/gi,
    /mimeType=\\?"audio\/mp4\\?"[\s\S]{0,600}?<BaseURL[^>]*>(https?:[^<]+)<\/BaseURL>/gi,
  ];

  for (const pageUrl of pages) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(pageUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const html = (await res.text()).slice(0, 2_000_000);
      for (const re of patterns) {
        re.lastIndex = 0;
        const hit = re.exec(html);
        if (hit?.[1]) {
          const candidate = unescapeJsonUrl(hit[1]);
          if (isAllowedMetaCdnUrl(candidate)) {
            return candidate;
          }
        }
      }
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
}

/**
 * Safely download a Meta-CDN-verified audio URL with strict size cap (25 MB) and timeout.
 */
export async function downloadVerifiedAudioUrl(cdnUrl, destPath, timeoutMs = 12_000) {
  if (!isAllowedMetaCdnUrl(cdnUrl)) return false;
  const MAX_BYTES = 25 * 1024 * 1024;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(cdnUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Referer: 'https://www.instagram.com/',
      },
    });
    clearTimeout(timer);
    if (!res.ok || !res.body) return false;
    const cl = Number(res.headers.get('content-length') || 0);
    if (cl > MAX_BYTES) {
      res.body.cancel?.().catch?.(() => {});
      return false;
    }

    let seen = 0;
    const nodeStream = Readable.fromWeb(res.body);
    nodeStream.on('data', (chunk) => {
      seen += chunk.length;
      if (seen > MAX_BYTES) {
        nodeStream.destroy(new Error('Audio file exceeded 25 MB cap'));
      }
    });
    await pipeline(nodeStream, createWriteStream(destPath));
    return seen > 1024;
  } catch {
    clearTimeout(timer);
    return false;
  }
}

/**
 * Map raw yt-dlp stderr into clear, honest, actionable diagnostics.
 */
export function parseYtdlpError(stderr, platform, { cookiesLoaded = false } = {}) {
  const raw = redactSensitive(String(stderr || '').trim());
  const lower = raw.toLowerCase();
  const platformName =
    { youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok' }[
      platform
    ] || 'the platform';

  if (
    lower.includes('unable to obtain file audio codec') ||
    lower.includes('does not contain any audio') ||
    lower.includes('output file does not contain any stream') ||
    lower.includes('no audio track')
  ) {
    return {
      code: 'NO_AUDIO_TRACK',
      message: `This ${platformName} video does not contain a downloadable audio track.`,
      hint:
        platform === 'instagram'
          ? 'The Reel may be muted, or its licensed audio track may require adding cookies.txt on the server.'
          : 'Try choosing a Video Only stream instead, or check that the original post has sound.',
      details: raw.slice(0, 400),
    };
  }

  if (
    lower.includes('login') ||
    lower.includes('login_required') ||
    lower.includes('sign in') ||
    lower.includes('confirm you’re not a bot') ||
    lower.includes("confirm you're not a bot") ||
    lower.includes('not a bot') ||
    lower.includes('botguard') ||
    lower.includes('failed to extract any player response') ||
    lower.includes('cookies') ||
    lower.includes('po token') ||
    lower.includes('age-restricted') ||
    lower.includes('checkpoint') ||
    lower.includes('empty media response') ||
    lower.includes('api is not granting access')
  ) {
    let hint;
    if (platform === 'youtube') {
      const meta = cachedCookiesMeta;
      if (meta.source !== 'none' && !meta.validFormat) {
        hint =
          'Your Render cookies file/variable could not be parsed as valid Netscape cookies.txt or JSON. Re-export using "Get cookies.txt LOCALLY" (Netscape) or "Cookie-Editor" (JSON) and re-save Render Secret File "cookies.txt" (or COOKIES_TEXT).';
      } else if (cookiesLoaded && !meta.youtubeAuth) {
        hint =
          'Your cookies.txt is loaded on the server, but it has NO active signed-in YouTube session cookies (it may have been exported while logged out or has already expired). Open an Incognito window, sign in to YouTube, open youtube.com/robots.txt, export cookies.txt, close without signing out, and update Render Secret File "cookies.txt".';
      } else if (cookiesLoaded) {
        hint =
          'Your YouTube cookies appear rotated/expired or Render’s cloud IP is hard-blocked. Re-export fresh cookies from a new Incognito window (youtube.com/robots.txt → export → close without signing out), or add a rotating residential proxy in YOUTUBE_PROXY on Render.';
      } else {
        hint =
          'Render’s shared cloud IP is blocked by YouTube anti-bot verification. Fix: open an Incognito window, sign in to a secondary YouTube account, visit youtube.com/robots.txt, export cookies.txt (Netscape or JSON), close the window without signing out, and add it on Render as Secret File "cookies.txt" or env var COOKIES_TEXT — or set YOUTUBE_PROXY (see DEPLOY_RENDER.md).';
      }
    } else {
      hint = cookiesLoaded
        ? `Your cookies.txt for ${platformName} may have expired. Re-export fresh cookies (Netscape or JSON) from a logged-in session and update Render Secret File "cookies.txt" or COOKIES_TEXT.`
        : `Cloud server IPs are sometimes gated by ${platformName}. Add exported cookies via Render Secret File "cookies.txt" (/etc/secrets/cookies.txt) or COOKIES_TEXT to unlock restricted posts.`;
    }
    return {
      code: 'AUTH_REQUIRED',
      message: `${platformName} requested sign-in or bot verification for this link.`,
      hint,
      details: raw.slice(0, 400),
    };
  }

  if (
    lower.includes('private video') ||
    lower.includes('this video is private') ||
    lower.includes('only visible to')
  ) {
    return {
      code: 'PRIVATE_VIDEO',
      message: `This ${platformName} video is private or restricted.`,
      hint: 'Only public videos can be fetched directly unless authorized cookies are configured.',
      details: raw.slice(0, 400),
    };
  }

  if (
    lower.includes('unavailable') ||
    lower.includes('removed') ||
    lower.includes('deleted') ||
    lower.includes('does not exist') ||
    lower.includes('not found') ||
    lower.includes('http error 404')
  ) {
    return {
      code: 'NOT_FOUND',
      message: `We couldn't find that ${platformName} video. It may have been removed or the link is incomplete.`,
      hint: 'Open the video in your browser, copy the full share link, and try again.',
      details: raw.slice(0, 400),
    };
  }

  if (
    lower.includes('geo') ||
    lower.includes('not available in your country') ||
    lower.includes('blocked it in your country')
  ) {
    return {
      code: 'GEO_BLOCKED',
      message: `This ${platformName} video is region-locked in the server's location.`,
      hint: 'Try another public video or configure a proxy / run AllVideoSaver locally.',
      details: raw.slice(0, 400),
    };
  }

  if (
    lower.includes('rate-limit') ||
    lower.includes('http error 429') ||
    lower.includes('too many requests')
  ) {
    return {
      code: 'PLATFORM_RATE_LIMIT',
      message: `${platformName} temporarily rate-limited this server IP.`,
      hint: 'Wait a minute and try again, or add cookies.txt / YTDLP_PROXY on Render.',
      details: raw.slice(0, 400),
    };
  }

  if (
    lower.includes('http error 403') ||
    lower.includes('403 forbidden') ||
    lower.includes('page needs to be reloaded') ||
    lower.includes('sabr')
  ) {
    return {
      code: 'FORBIDDEN_403',
      message: `${platformName} temporarily blocked the stream request (HTTP 403).`,
      hint:
        platform === 'youtube'
          ? 'Re-fetch the video and try again. On Render cloud IPs, adding cookies.txt (/etc/secrets/cookies.txt) fixes most YouTube 403 blocks.'
          : 'Re-fetch the link so fresh stream URLs are generated, then try downloading again.',
      details: raw.slice(0, 400),
    };
  }

  if (
    lower.includes('requested format is not available') ||
    lower.includes('no video formats found')
  ) {
    return {
      code: 'FORMAT_UNAVAILABLE',
      message: `That ${platformName} stream format expired or is no longer available.`,
      hint: 'Click Fetch again to refresh available qualities and retry.',
      details: raw.slice(0, 400),
    };
  }

  if (
    lower.includes('timed out') ||
    lower.includes('connection reset') ||
    lower.includes('unreachable')
  ) {
    return {
      code: 'NETWORK_TIMEOUT',
      message: `Connection to ${platformName} timed out while reading video metadata.`,
      hint: 'Check the URL and try fetching again.',
      details: raw.slice(0, 400),
    };
  }

  if (
    lower.includes('unsupported url') ||
    lower.includes('no video could be found') ||
    lower.includes('no video found') ||
    lower.includes('there is no video')
  ) {
    return {
      code: 'NO_VIDEO_FOUND',
      message: `No downloadable video stream was found at that ${platformName} link.`,
      hint: 'Make sure the link points directly to a public video, Reel, or Short (not a photo-only post or login-gated page).',
      details: raw.slice(0, 400),
    };
  }

  return {
    code: 'EXTRACTION_FAILED',
    message: `Could not extract video data from ${platformName}.`,
    hint: 'Double-check that the URL points to a public video link and try again.',
    details: raw.slice(0, 400),
  };
}

function estimateSize(fmt, durationSec) {
  if (Number.isFinite(fmt.filesize) && fmt.filesize > 0) return Math.round(fmt.filesize);
  if (Number.isFinite(fmt.filesize_approx) && fmt.filesize_approx > 0) {
    return Math.round(fmt.filesize_approx);
  }
  const bitrateKbps = fmt.tbr || fmt.vbr || fmt.abr;
  if (
    Number.isFinite(bitrateKbps) &&
    bitrateKbps > 0 &&
    Number.isFinite(durationSec) &&
    durationSec > 0
  ) {
    return Math.round((bitrateKbps * 1000 * durationSec) / 8);
  }
  return null;
}

function isNoneCodec(val) {
  return typeof val === 'string' && val.trim().toLowerCase() === 'none';
}

function isKnownCodec(val) {
  if (typeof val !== 'string') return false;
  const c = val.trim().toLowerCase();
  return c !== '' && c !== 'none' && c !== 'unknown';
}

function friendlyCodec(codec) {
  if (!isKnownCodec(codec)) return '';
  const c = codec.toLowerCase();
  if (c.startsWith('avc1') || c.includes('h264')) return 'H.264';
  if (c.startsWith('av01') || c.includes('av1')) return 'AV1';
  if (c.startsWith('vp09') || c.includes('vp9')) return 'VP9';
  if (c.startsWith('vp8')) return 'VP8';
  if (
    c.startsWith('hev1') ||
    c.startsWith('hvc1') ||
    c.includes('hevc') ||
    c.includes('h265') ||
    c.includes('bytevc')
  ) {
    return 'HEVC';
  }
  if (c.startsWith('mp4a') || c.includes('aac')) return 'AAC';
  if (c.includes('opus')) return 'Opus';
  if (c.includes('vorbis')) return 'Vorbis';
  if (c.includes('mp3')) return 'MP3';
  if (c.includes('ec-3') || c.includes('eac3')) return 'EAC3';
  if (c.includes('ac-3') || c.includes('ac3')) return 'AC3';
  if (c.includes('flac')) return 'FLAC';
  return codec.split('.')[0].toUpperCase();
}

/**
 * Classify a yt-dlp format entry using yt-dlp's real codec semantics:
 *   - Explicit 'none' means the track is absent.
 *   - null / undefined / 'unknown' on a video container (Instagram video_versions 1/2/3,
 *     Facebook hd/sd, legacy TikTok progressive MP4s) means progressive Video + Audio.
 */
export function classifyFormat(f) {
  if (!f || !f.format_id) return 'skip';
  const ext = String(f.ext || '').toLowerCase();
  const note = String(f.format_note || '').toLowerCase();
  const res = String(f.resolution || '').toLowerCase();

  if (NON_MEDIA_EXTS.has(ext) || note.includes('storyboard') || res === 'images') {
    return 'skip';
  }

  const vNone = isNoneCodec(f.vcodec);
  const aNone = isNoneCodec(f.acodec);

  if (vNone && aNone) return 'skip';

  // Explicit audio-only
  if (vNone && !aNone) return 'audioOnly';
  if (res === 'audio only' && !aNone) return 'audioOnly';
  if (!isKnownCodec(f.vcodec) && !f.height && !f.width && AUDIO_ONLY_EXTS.has(ext) && !aNone) {
    return 'audioOnly';
  }

  // Explicit video-only
  if (!vNone && aNone) return 'videoOnly';

  // Both present or implicit container codecs (e.g. Instagram 1/2/3, Facebook hd/sd)
  if (isKnownCodec(f.vcodec) && isKnownCodec(f.acodec)) return 'progressive';
  if (VIDEO_CONTAINER_EXTS.has(ext) || f.height || f.width || f.protocol === 'https' || f.protocol === 'http') {
    return 'progressive';
  }

  return 'skip';
}

function parseDims(f) {
  let w = Number.isFinite(f.width) && f.width > 0 ? Math.round(f.width) : 0;
  let h = Number.isFinite(f.height) && f.height > 0 ? Math.round(f.height) : 0;
  if ((!w || !h) && typeof f.resolution === 'string' && f.resolution.includes('x')) {
    const [rw, rh] = f.resolution.split('x').map((n) => parseInt(n, 10));
    if (!w && Number.isFinite(rw) && rw > 0) w = rw;
    if (!h && Number.isFinite(rh) && rh > 0) h = rh;
  }
  // Standard quality dimension: short edge so vertical 1080x1920 Reels display as "1080p",
  // and landscape 1920x1080 YouTube videos also display as "1080p".
  const displayHeight = w && h ? Math.min(w, h) : h;
  return { width: w || null, rawHeight: h, displayHeight };
}

function qualityTier(dim) {
  if (!dim) return 'HD';
  if (dim >= 2160) return '4K';
  if (dim >= 1440) return '2K';
  if (dim >= 1080) return 'FHD';
  if (dim >= 720) return 'HD';
  return 'SD';
}

function isDirectProtocol(proto) {
  if (!proto) return true;
  return proto === 'https' || proto === 'http' || proto === 'http_dash_segments';
}

function scoreAudioCandidate(f) {
  const codec = String(f.acodec || '').toLowerCase();
  const ext = String(f.ext || '').toLowerCase();
  const id = String(f.format_id || '').toLowerCase();
  let score = 0;
  if (isDirectProtocol(f.protocol)) score += 500;
  if (!id.includes('-drc')) score += 100;
  // Prefer universal AAC-LC (mp4a.40.2) > other AAC/mp4a > Opus > others
  if (codec === 'mp4a.40.2' || codec === 'aac') score += 220;
  else if (codec.startsWith('mp4a')) score += 150;
  else if (codec.includes('opus')) score += 90;
  else if (isKnownCodec(codec)) score += 50;
  if (ext === 'm4a') score += 80;
  score += Math.min(400, f.abr || f.tbr || 0);
  return score;
}

function pickBestThumbnail(info) {
  if (Array.isArray(info.thumbnails) && info.thumbnails.length > 0) {
    const sorted = [...info.thumbnails]
      .filter((t) => t?.url && /^https?:\/\//i.test(t.url))
      .sort((a, b) => (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0));
    const preferred = sorted.find((t) => (t.width || 0) <= 1920 && !t.url.includes('.heic'));
    if (preferred) return preferred.url;
    if (sorted[0]) return sorted[0].url;
  }
  return info.thumbnail || null;
}

/**
 * Normalize raw yt-dlp JSON info into crisp Video+Audio, Audio-Only, and Video-Only lists
 * with resilient fallback format selectors across YouTube, Instagram, Facebook, and TikTok.
 */
export function normalizeInfo(raw, platform, originalUrl, ffmpegAvailable, extraMeta = {}) {
  const info =
    raw._type === 'playlist' && Array.isArray(raw.entries) && raw.entries[0] ? raw.entries[0] : raw;

  const duration = Number.isFinite(info.duration) ? Math.round(info.duration) : null;
  const formats = Array.isArray(info.formats) ? info.formats : [];

  const progressive = [];
  const videoOnlyRaw = [];
  const audioOnlyRaw = [];

  for (const f of formats) {
    const kind = classifyFormat(f);
    if (kind === 'progressive') progressive.push(f);
    else if (kind === 'videoOnly') videoOnlyRaw.push(f);
    else if (kind === 'audioOnly') audioOnlyRaw.push(f);
  }

  // Fallback when extractor returns only a top-level `url` with empty `formats` array
  if (formats.length === 0 && info.url && !isNoneCodec(info.vcodec)) {
    const synthetic = {
      format_id: info.format_id || 'best',
      ext: info.ext || 'mp4',
      width: info.width,
      height: info.height,
      vcodec: info.vcodec,
      acodec: info.acodec,
      fps: info.fps,
      tbr: info.tbr,
      filesize: info.filesize,
      protocol: info.protocol || 'https',
    };
    if (isNoneCodec(info.acodec)) videoOnlyRaw.push(synthetic);
    else progressive.push(synthetic);
  }

  // Pick best reference audio stream for DASH merges (prefers direct non-DRC AAC-LC)
  const sortedAudioCandidates = [...audioOnlyRaw].sort(
    (a, b) => scoreAudioCandidate(b) - scoreAudioCandidate(a)
  );
  const bestAudio = sortedAudioCandidates[0] || null;
  const bestAudioSize = bestAudio ? estimateSize(bestAudio, duration) : null;

  const hasAnyAudio = audioOnlyRaw.length > 0 || progressive.length > 0;
  const hasH264Dash = videoOnlyRaw.some((f) => friendlyCodec(f.vcodec) === 'H.264');
  const dashOnlyNonH264 = videoOnlyRaw.length > 0 && !hasH264Dash;

  // --- 1. COMBINED (Video + Audio) ---
  const combinedMap = new Map();

  for (const f of progressive) {
    const { width, rawHeight, displayHeight } = parseDims(f);
    const ext = (f.ext || 'mp4').toLowerCase();
    const vc = friendlyCodec(f.vcodec);
    const ac = friendlyCodec(f.acodec);

    const isWatermarked =
      platform === 'tiktok' &&
      (/watermark/i.test(f.format_note || '') ||
        f.format_id === 'download' ||
        f.format_id === 'download_addr' ||
        /wm$/i.test(f.format_id));

    // Group unknown-resolution progressive variants (e.g. Instagram 1/2/3) into one crisp option,
    // while keeping Facebook's distinct 'hd' and 'sd' direct formats separate.
    const dimKey = displayHeight
      ? String(displayHeight)
      : f.format_id === 'hd' || f.format_id === 'sd'
        ? f.format_id
        : 'orig';
    const key = `${dimKey}-${ext}-${isWatermarked ? 'wm' : 'clean'}`;
    // Prefer direct, MP4, H.264 (over HEVC/bytevc1 for universal playback), higher fps & bitrate
    const codecPref = vc === 'H.264' ? 80 : vc === 'HEVC' ? 20 : 40;
    const idPref = f.format_id === '1' || f.format_id === 'hd' ? 15 : 0;
    const score =
      (isDirectProtocol(f.protocol) ? 200 : 0) +
      (ext === 'mp4' ? 60 : 0) +
      codecPref +
      idPref +
      (f.fps || 0) +
      (f.tbr || 0) / 1000;

    const existing = combinedMap.get(key);
    if (!existing || score > existing._score) {
      const isIgCompatPrimary =
        platform === 'instagram' && displayHeight === 0 && dashOnlyNonH264 && !isWatermarked;

      const badges = [];
      if (displayHeight) badges.push(qualityTier(displayHeight));
      else if (f.format_id === 'hd') badges.push('HD');
      else if (f.format_id === 'sd') badges.push('SD');
      else if (isIgCompatPrimary) badges.push('HD');
      if (f.fps && f.fps >= 50) badges.push(`${Math.round(f.fps)}fps`);
      if (platform === 'tiktok' && !isWatermarked) badges.push('No Watermark');
      if (isWatermarked) badges.push('Watermark');
      if (isIgCompatPrimary) badges.push('Universal');
      badges.push('Direct');

      // Use !=?none (yt-dlp optional-field operator!) so formats with acodec=None/unknown
      // (Instagram 1/2/3, Facebook hd/sd) match instead of being rejected by !=none.
      const selector = `${f.format_id}/best[acodec!=?none][vcodec!=?none]/best[acodec!=?none]`;
      const qualityLabel = displayHeight
        ? `${displayHeight}p`
        : f.format_id === 'hd'
          ? 'HD Original'
          : f.format_id === 'sd'
            ? 'SD Original'
            : isIgCompatPrimary
              ? 'HD Compatible'
              : f.format_note && !/untested|watermarked/i.test(f.format_note)
                ? f.format_note
                : 'Original';

      combinedMap.set(key, {
        id: `prog-${f.format_id}`,
        formatId: selector,
        mode: 'combined',
        requiresMerge: false,
        height: displayHeight || 0,
        rawHeight: rawHeight || 0,
        width,
        qualityLabel,
        ext,
        vcodec: vc || 'H.264',
        acodec: ac || 'AAC',
        fps: f.fps ? Math.round(f.fps) : null,
        filesize: estimateSize(f, duration),
        filesizeEstimated: !(f.filesize > 0),
        hasAudio: true,
        isWatermarked,
        isUniversalPrimary: isIgCompatPrimary,
        badges: [...new Set(badges)],
        note: isWatermarked
          ? 'Standard MP4 with watermark'
          : isIgCompatPrimary
            ? 'Universal H.264 + AAC MP4 — plays with sound on all phones & PCs'
            : 'Single-stream MP4 with audio',
        _score: score,
      });
    }
  }

  // Synthesize merged HD/2K/4K MP4 presets when ffmpeg, adaptive video, AND audio exist
  if (ffmpegAvailable && videoOnlyRaw.length > 0 && bestAudio) {
    const byDisplayHeight = new Map();
    for (const f of videoOnlyRaw) {
      const { width, rawHeight, displayHeight } = parseDims(f);
      if (displayHeight < 144) continue;
      const vc = friendlyCodec(f.vcodec);
      const isDirect = isDirectProtocol(f.protocol);
      // Prefer H.264 for <=1080p (fastest universal playback), VP9/AV1 allowed for >1080p or fallback
      const codecScore =
        displayHeight <= 1080
          ? vc === 'H.264'
            ? 240
            : vc === 'VP9'
              ? 130
              : 90
          : vc === 'VP9'
            ? 190
            : vc === 'AV1'
              ? 160
              : 140;
      const score =
        (isDirect ? 500 : 0) +
        codecScore +
        (f.ext === 'mp4' ? 40 : 0) +
        (f.fps || 0) * 0.5 +
        Math.min(60, (f.tbr || f.vbr || 0) / 100);
      const existing = byDisplayHeight.get(displayHeight);
      if (!existing || score > existing._score) {
        byDisplayHeight.set(displayHeight, {
          ...f,
          _score: score,
          _vc: vc,
          _width: width,
          _rawHeight: rawHeight,
          _displayHeight: displayHeight,
        });
      }
    }

    for (const [dh, vf] of byDisplayHeight.entries()) {
      // Keep clean native progressive MP4 when same resolution & fps already exists
      const existingNative = combinedMap.get(`${dh}-mp4-clean`);
      if (existingNative && !existingNative.requiresMerge && (vf.fps || 30) <= (existingNative.fps || 30)) {
        continue;
      }

      const rawH = vf._rawHeight || dh;
      // Resilient WITH-SOUND selector using !=?none (never falls back silently to video-only!)
      const selector = `${vf.format_id}+${bestAudio.format_id}/bestvideo[height<=${rawH}]+bestaudio[acodec!=?none]/bestvideo+bestaudio[acodec!=?none]/best[acodec!=?none][vcodec!=?none]/best[acodec!=?none]`;
      const vSize = estimateSize(vf, duration);
      const mergedSize = vSize && bestAudioSize ? vSize + bestAudioSize : vSize || null;
      const badges = [qualityTier(dh)];
      if (vf.fps && vf.fps >= 50) badges.push(`${Math.round(vf.fps)}fps`);
      if (vf._vc === 'VP9' || vf._vc === 'AV1') badges.push(vf._vc);
      else if (dh >= 1080) badges.push('High Quality');

      combinedMap.set(`merged-${dh}`, {
        id: `merged-${vf.format_id}-${bestAudio.format_id}`,
        formatId: selector,
        mode: 'combined',
        requiresMerge: true,
        mergeExt: 'mp4',
        height: dh,
        rawHeight: rawH,
        width: vf._width,
        qualityLabel: `${dh}p`,
        ext: 'mp4',
        vcodec: vf._vc || 'Video',
        // Jobs pipeline ensures universal AAC-LC audio inside merged MP4s
        acodec: 'AAC',
        fps: vf.fps ? Math.round(vf.fps) : null,
        filesize: mergedSize,
        filesizeEstimated: true,
        hasAudio: true,
        isWatermarked: false,
        badges: [...new Set(badges)],
        note: 'Video + AAC-LC audio merged via FFmpeg',
        _score: 1000 + dh,
      });
    }
  }

  const combined = [...combinedMap.values()]
    .sort((a, b) => {
      if (a.isWatermarked !== b.isWatermarked) return a.isWatermarked ? 1 : -1;
      // Put universal H.264 Direct first when all Instagram DASH video streams are VP9/AV1 only
      if (Boolean(a.isUniversalPrimary) !== Boolean(b.isUniversalPrimary)) {
        return a.isUniversalPrimary ? -1 : 1;
      }
      if (b.height !== a.height) return b.height - a.height;
      if ((b.fps || 0) !== (a.fps || 0)) return (b.fps || 0) - (a.fps || 0);
      return (b._score || 0) - (a._score || 0);
    })
    .map(({ _score, isUniversalPrimary, ...rest }) => ({
      ...rest,
      ...(isUniversalPrimary ? { _universal: true } : {}),
    }));

  // Recommend the ideal combined format (prefer universal H.264 + AAC so sound & video play on every device!)
  if (combined.length > 0) {
    const ideal =
      combined.find((c) => !c.isWatermarked && c.height === 1080 && c.vcodec === 'H.264') ||
      combined.find((c) => !c.isWatermarked && c.height === 720 && c.vcodec === 'H.264') ||
      combined.find((c) => !c.isWatermarked && c._universal) ||
      combined.find((c) => !c.isWatermarked && c.height === 1080) ||
      combined.find((c) => !c.isWatermarked && c.height === 720) ||
      combined.find((c) => !c.isWatermarked) ||
      combined[0];
    if (ideal) ideal.recommended = true;
    for (const c of combined) delete c._universal;
  }

  // --- 2. AUDIO ONLY (only offered when the media actually contains audio!) ---
  const audio = [];
  if (hasAnyAudio) {
    const bestAudioFallbackSelector =
      'bestaudio[acodec!=?none]/best[acodec!=?none][vcodec!=?none]/best[acodec!=?none]';

    if (ffmpegAvailable) {
      const mp3Presets = [
        { kbps: 320, label: '320 kbps', tag: 'Studio', quality: '320K', recommended: true },
        { kbps: 192, label: '192 kbps', tag: 'High', quality: '192K' },
        { kbps: 128, label: '128 kbps', tag: 'Compact', quality: '128K' },
      ];
      for (const p of mp3Presets) {
        const est = duration ? Math.round((p.kbps * 1000 * duration) / 8) : null;
        audio.push({
          id: `mp3-${p.kbps}`,
          formatId: bestAudioFallbackSelector,
          mode: 'audio',
          audioExtract: 'mp3',
          audioQuality: p.quality,
          qualityLabel: p.label,
          ext: 'mp3',
          acodec: 'MP3',
          bitrate: p.kbps,
          filesize: est,
          filesizeEstimated: true,
          hasAudio: true,
          recommended: Boolean(p.recommended),
          badges: ['MP3', p.kbps >= 320 ? 'Best' : p.tag],
          note: `Converted to universal MP3 (${p.label})`,
        });
      }
    }

    // Native audio-only streams (with resilient fallback selectors)
    const seenAudio = new Set();
    const nativeAudioList = sortedAudioCandidates.filter(
      (f) => isDirectProtocol(f.protocol) && !(f.format_id || '').toLowerCase().includes('-drc')
    );

    for (const f of nativeAudioList) {
      const abr = Math.round(f.abr || f.tbr || 0);
      const ext = (f.ext || 'm4a').toLowerCase();
      const key = `${ext}-${Math.round(abr / 20) * 20}`;
      if (seenAudio.has(key)) continue;
      seenAudio.add(key);

      audio.push({
        id: `aud-${f.format_id}`,
        formatId: `${f.format_id}/bestaudio[ext=${ext}][acodec!=?none]/${bestAudioFallbackSelector}`,
        mode: 'audio',
        audioExtract: null,
        qualityLabel: abr ? `${abr} kbps` : 'Original',
        ext,
        acodec: friendlyCodec(f.acodec) || ext.toUpperCase(),
        bitrate: abr || null,
        filesize: estimateSize(f, duration),
        filesizeEstimated: !(f.filesize > 0),
        hasAudio: true,
        recommended: !ffmpegAvailable && audio.length === 0,
        badges: ['Original', 'Direct'],
        note: 'Native audio stream',
      });
      if (seenAudio.size >= 4) break;
    }

    // If platform only exposed progressive video+audio MP4s (no separate audio-only DASH track),
    // offer an extracted M4A AAC track so users aren't restricted to MP3 alone.
    if (seenAudio.size === 0 && ffmpegAvailable && progressive.length > 0) {
      const est = duration ? Math.round((192 * 1000 * duration) / 8) : null;
      audio.push({
        id: 'm4a-extract',
        formatId: bestAudioFallbackSelector,
        mode: 'audio',
        audioExtract: 'm4a',
        qualityLabel: '192 kbps',
        ext: 'm4a',
        acodec: 'AAC',
        bitrate: 192,
        filesize: est,
        filesizeEstimated: true,
        hasAudio: true,
        recommended: false,
        badges: ['M4A', 'AAC'],
        note: 'Extracted AAC audio track',
      });
    }
  }

  // --- 3. VIDEO ONLY (raw adaptive HD streams) ---
  const videoOnlyMap = new Map();
  for (const f of videoOnlyRaw) {
    const { width, rawHeight, displayHeight } = parseDims(f);
    if (displayHeight < 144) continue;
    const ext = (f.ext || 'mp4').toLowerCase();
    const vc = friendlyCodec(f.vcodec) || 'VIDEO';
    const key = `${displayHeight}-${ext}-${vc}`;
    const score = (isDirectProtocol(f.protocol) ? 200 : 0) + (f.fps || 0) + (f.tbr || 0) / 1000;
    const prev = videoOnlyMap.get(key);
    if (!prev || score > prev._score) {
      const badges = [qualityTier(displayHeight)];
      if (f.fps && f.fps >= 50) badges.push(`${Math.round(f.fps)}fps`);
      badges.push('Muted');

      videoOnlyMap.set(key, {
        id: `vid-${f.format_id}`,
        formatId: `${f.format_id}/bestvideo[height<=${rawHeight || displayHeight}]/bestvideo/best`,
        mode: 'videoOnly',
        height: displayHeight,
        rawHeight: rawHeight || displayHeight,
        width,
        qualityLabel: `${displayHeight}p`,
        ext,
        vcodec: vc,
        acodec: '',
        fps: f.fps ? Math.round(f.fps) : null,
        filesize: estimateSize(f, duration),
        filesizeEstimated: !(f.filesize > 0),
        hasAudio: false,
        badges: [...new Set(badges)],
        note: 'Video stream only (no audio track)',
        _score: score,
      });
    }
  }

  const videoOnly = [...videoOnlyMap.values()]
    .sort((a, b) => b.height - a.height || (b.fps || 0) - (a.fps || 0))
    .slice(0, 12)
    .map(({ _score, ...rest }) => rest);

  // Absolute fallback if a platform returned a completely unclassed video entry with zero rows anywhere
  if (combined.length === 0 && videoOnly.length === 0 && audio.length === 0) {
    const { width, rawHeight, displayHeight } = parseDims(info);
    combined.push({
      id: 'best-default',
      formatId: ffmpegAvailable
        ? 'bestvideo+bestaudio[acodec!=?none]/best[acodec!=?none][vcodec!=?none]/best[acodec!=?none]/best'
        : 'best[acodec!=?none][vcodec!=?none]/best[acodec!=?none]/best',
      mode: 'combined',
      requiresMerge: ffmpegAvailable,
      mergeExt: 'mp4',
      height: displayHeight || 0,
      rawHeight: rawHeight || 0,
      width,
      qualityLabel: displayHeight ? `${displayHeight}p` : 'Best Available',
      ext: 'mp4',
      vcodec: friendlyCodec(info.vcodec) || 'Auto',
      acodec: friendlyCodec(info.acodec) || 'Auto',
      fps: info.fps ? Math.round(info.fps) : null,
      filesize: estimateSize(info, duration),
      filesizeEstimated: true,
      hasAudio: true,
      recommended: true,
      isWatermarked: false,
      badges: ['Auto Best'],
      note: 'Automatically picks best available video and audio',
    });
  }

  // If the post genuinely has zero audio tracks, mark top video-only entry recommended
  if (!hasAnyAudio && videoOnly.length > 0) {
    videoOnly[0].recommended = true;
  }

  let uploadDate = null;
  if (typeof info.upload_date === 'string' && /^\d{8}$/.test(info.upload_date)) {
    uploadDate = `${info.upload_date.slice(0, 4)}-${info.upload_date.slice(4, 6)}-${info.upload_date.slice(6, 8)}`;
  }

  const rawThumb = pickBestThumbnail(info);
  const proxiedThumb = rawThumb ? `/api/thumbnail?url=${encodeURIComponent(rawThumb)}` : null;

  const aspectRatio =
    info.width && info.height
      ? info.height > info.width
        ? 'vertical'
        : info.width === info.height
          ? 'square'
          : 'landscape'
      : platform === 'tiktok' || (platform === 'instagram' && /\/reel/i.test(originalUrl))
        ? 'vertical'
        : 'landscape';

  const platformName =
    { youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok' }[
      platform
    ] || 'This platform';

  const audioUnavailableReason = hasAnyAudio
    ? null
    : platform === 'instagram'
      ? 'Instagram did not return an audio track for this Reel (the clip may be muted or use login-restricted audio).'
      : `${platformName} did not return an audio track for this video (it appears to be silent/video-only).`;

  return {
    id: info.id || String(Date.now()),
    isSample: false,
    platform,
    webpageUrl: info.webpage_url || originalUrl,
    originalUrl: extraMeta.resolvedUrl || originalUrl,
    extractorClient: extraMeta.extractorClient || null,
    extractorEngine: extraMeta.extractorEngine || 'yt-dlp',
    title: info.title || info.fulltitle || 'Untitled Video',
    description: typeof info.description === 'string' ? info.description.slice(0, 600) : '',
    uploader: info.uploader || info.channel || info.creator || 'Unknown creator',
    uploaderHandle: info.uploader_id || null,
    duration,
    viewCount: Number.isFinite(info.view_count) ? info.view_count : null,
    likeCount: Number.isFinite(info.like_count) ? info.like_count : null,
    uploadDate,
    aspectRatio,
    resolution: info.width && info.height ? `${info.width}×${info.height}` : null,
    thumbnail: proxiedThumb,
    rawThumbnail: rawThumb,
    previewUrl: null,
    ffmpegAvailable,
    hasAudio: hasAnyAudio,
    audioUnavailableReason,
    formats: {
      combined,
      audio,
      videoOnly,
    },
  };
}

function killProcessTree(child, signal = 'SIGTERM') {
  if (!child || !child.pid) return;
  try {
    if (process.platform !== 'win32') {
      process.kill(-child.pid, signal);
      return;
    }
  } catch {
    // Fallback to direct kill if process group already exited
  }
  try {
    child.kill(signal);
  } catch {
    // ignore
  }
}

/**
 * Single yt-dlp JSON extraction attempt.
 * Spawns in its own POSIX process group so timeouts terminate both yt-dlp and any
 * nested Node.js EJS challenge-solver subprocess (prevents orphaned CPU burn on 0.1 vCPU).
 */
function runSingleInfoAttempt(engine, url, platform, { youtubeClient = null, timeoutMs = 42_000 } = {}) {
  const args = [
    ...engine.ytdlpRunner.prefixArgs,
    ...buildBaseArgs(engine, platform, { youtubeClient }),
    '--dump-single-json',
    '--skip-download',
    '--',
    url,
  ];
  const startedAt = Date.now();
  const clientLabel = youtubeClient || 'default';

  return new Promise((resolve, reject) => {
    const child = spawn(engine.ytdlpRunner.cmd, args, {
      shell: false,
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    const MAX_STDOUT = 25 * 1024 * 1024;
    let aborted = false;

    const timer = setTimeout(() => {
      aborted = true;
      killProcessTree(child, 'SIGTERM');
      setTimeout(() => killProcessTree(child, 'SIGKILL'), 1500).unref?.();
      const elapsedSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      const lastLine = redactSensitive(stderr)
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(-2)
        .join(' | ');
      const err = new Error('Metadata extraction timed out.');
      err.code = 'TIMEOUT';
      err.hint =
        platform === 'youtube'
          ? 'YouTube JS/PO-token verification took too long (common on the first cold request on Render Free Tier 0.1 vCPU). Click Try Again once — or set DISABLE_POT_SERVER=1 in Render Environment to reduce CPU/RAM load.'
          : 'The source platform took too long to respond. Please click Try Again.';
      err.details = lastLine
        ? `client=${clientLabel} timed out after ${elapsedSec}s: ${lastLine}`
        : `client=${clientLabel} timed out after ${elapsedSec}s (no stderr output; likely cold JS challenge / PO token minting or slow upstream connection)`;
      reject(err);
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      if (stdout.length + chunk.length > MAX_STDOUT) {
        aborted = true;
        clearTimeout(timer);
        killProcessTree(child, 'SIGKILL');
        const err = new Error('Metadata payload exceeded safety limit.');
        err.code = 'PAYLOAD_TOO_LARGE';
        reject(err);
        return;
      }
      stdout += chunk.toString('utf8');
    });

    child.stderr.on('data', (chunk) => {
      if (stderr.length < 16_000) stderr += chunk.toString('utf8');
    });

    child.on('error', (spawnErr) => {
      clearTimeout(timer);
      if (aborted) return;
      const err = new Error(`Failed to launch yt-dlp: ${spawnErr.message}`);
      err.code = 'SPAWN_ERROR';
      reject(err);
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (aborted) return;
      if (code !== 0 || !stdout.trim()) {
        const parsed = parseYtdlpError(stderr, platform, {
          cookiesLoaded: Boolean(resolveCookiesFile()),
        });
        const err = new Error(parsed.message);
        Object.assign(err, parsed);
        reject(err);
        return;
      }
      try {
        const jsonLine = stdout.trim().split('\n').pop();
        const rawInfo = JSON.parse(jsonLine);
        if (!rawInfo || typeof rawInfo !== 'object') {
          const parsed = parseYtdlpError(stderr || 'Empty metadata response', platform, {
            cookiesLoaded: Boolean(resolveCookiesFile()),
          });
          const err = new Error(parsed.message);
          Object.assign(err, parsed);
          reject(err);
          return;
        }
        resolve(rawInfo);
      } catch (parseErr) {
        const err = new Error('Failed to parse video metadata returned by extractor.');
        err.code = 'PARSE_ERROR';
        err.details = parseErr.message;
        reject(err);
      }
    });
  });
}

const NON_RETRYABLE_CODES = new Set([
  'PRIVATE_VIDEO',
  'NOT_FOUND',
  'GEO_BLOCKED',
  'NO_VIDEO_FOUND',
  'PAYLOAD_TOO_LARGE',
  'SPAWN_ERROR',
]);

const ERROR_PRIORITY = {
  PRIVATE_VIDEO: 10,
  NOT_FOUND: 10,
  GEO_BLOCKED: 10,
  NO_VIDEO_FOUND: 9,
  AUTH_REQUIRED: 8,
  PLATFORM_RATE_LIMIT: 7,
  FORBIDDEN_403: 5,
  FORMAT_UNAVAILABLE: 3,
  EXTRACTION_FAILED: 2,
  PARSE_ERROR: 2,
  NETWORK_TIMEOUT: 1,
  TIMEOUT: 1,
};

/**
 * Choose the most informative error across multi-client retries so e.g. a real
 * YouTube `AUTH_REQUIRED` bot check is never overwritten by a later fallback
 * client's `FORMAT_UNAVAILABLE` or `TIMEOUT`.
 */
export function pickHigherPriorityError(currentBest, candidate) {
  if (!candidate) return currentBest;
  if (!currentBest) return candidate;
  const pCur = ERROR_PRIORITY[currentBest.code] ?? 0;
  const pNew = ERROR_PRIORITY[candidate.code] ?? 0;
  return pNew > pCur ? candidate : currentBest;
}

/**
 * Extract normalized media metadata using yt-dlp with automatic fallback handling
 * (YouTube multi-client ladder + canonical YouTube/Instagram share URL normalization).
 */
export async function extractMediaInfo(url, platform) {
  const engine = await getEngineStatus();
  const canUseYoutubei = platform === 'youtube' && isYoutubeiEnabled();
  if ((!engine.ytdlpAvailable || !engine.ytdlpRunner) && !canUseYoutubei) {
    const err = new Error('yt-dlp is not installed on the server.');
    err.code = 'ENGINE_MISSING';
    err.hint = 'Install yt-dlp (pip install "yt-dlp[default,curl-cffi]") and restart the server.';
    throw err;
  }

  const resolvedUrl = await resolveShareUrl(url, platform);
  const cookiesPath = resolveCookiesFile();
  const cookiesLoaded = Boolean(cookiesPath);

  if (platform === 'youtube') {
    let bestError = null;
    const tried = [];
    const proxyUrl = resolveProxyForPlatform('youtube');

    // --- Fast Stage 0: Pure Node.js `youtubei.js` (in-process, zero Python/EJS spawn!) ---
    if (canUseYoutubei && supportsProxyInYoutubei(proxyUrl)) {
      try {
        const ytjsRes = await Promise.race([
          extractYoutubeiRawInfo(resolvedUrl, { cookiesPath, proxyUrl }),
          new Promise((_, reject) =>
            setTimeout(() => {
              const tErr = new Error('youtubei.js metadata fetch timed out.');
              tErr.code = 'TIMEOUT';
              tErr.details = 'youtubei.js exceeded 18s budget';
              reject(tErr);
            }, 18_000)
          ),
        ]);
        const fmts = Array.isArray(ytjsRes?.rawInfo?.formats) ? ytjsRes.rawInfo.formats : [];
        if (fmts.some((f) => classifyFormat(f) !== 'skip')) {
          return normalizeInfo(ytjsRes.rawInfo, platform, url, engine.ffmpegAvailable, {
            resolvedUrl,
            extractorClient: ytjsRes.extractorClient,
            extractorEngine: 'youtubei.js',
          });
        }
        tried.push(...(ytjsRes?.tried || ['ytjs']));
      } catch (ytErr) {
        if (Array.isArray(ytErr.triedClients)) tried.push(...ytErr.triedClients);
        else tried.push('ytjs');

        // Re-enrich AUTH_REQUIRED with our 4-branch cookie hints if yt-dlp is skipped
        if (ytErr.code === 'PRIVATE_VIDEO' || ytErr.code === 'NOT_FOUND' || ytErr.code === 'GEO_BLOCKED') {
          ytErr.cookiesLoaded = cookiesLoaded;
          ytErr.triedClients = tried;
          throw ytErr;
        }
        bestError = pickHigherPriorityError(bestError, ytErr);
      }

      if (getYoutubeEngineMode() === 'youtubei' || !engine.ytdlpAvailable || !engine.ytdlpRunner) {
        const finalErr = bestError || new Error('Could not fetch YouTube video via youtubei.js.');
        if (finalErr.code === 'AUTH_REQUIRED') {
          const parsed = parseYtdlpError(finalErr.message, 'youtube', { cookiesLoaded });
          Object.assign(finalErr, parsed);
        }
        finalErr.cookiesLoaded = cookiesLoaded;
        finalErr.triedClients = tried;
        throw finalErr;
      }
    }

    // --- Stage 1+: Automatic fallback to hardened yt-dlp multi-client ladder ---
    const ladder = getYouTubeClientLadder(cookiesLoaded);
    const envDeadline = Number(process.env.YTDLP_INFO_DEADLINE_MS);
    const totalBudget =
      Number.isFinite(envDeadline) && envDeadline >= 15_000 && envDeadline <= 120_000
        ? envDeadline
        : 88_000;
    const envPrimary = Number(process.env.YTDLP_INFO_TIMEOUT_MS);
    const primaryTimeout =
      Number.isFinite(envPrimary) && envPrimary >= 10_000 && envPrimary <= 90_000
        ? envPrimary
        : 42_000;

    const deadline = Date.now() + totalBudget;
    const timeoutNotes = [];

    for (let i = 0; i < ladder.length; i += 1) {
      const remaining = deadline - Date.now();
      if (remaining < 6_000) break;
      const clientSpec = ladder[i];
      tried.push(clientSpec || 'default');

      // Give cold attempt #1 (and PO-token fallback #2) generous room (> bgutil 20s timeout)
      const desiredTimeout =
        i === 0
          ? primaryTimeout
          : clientSpec && clientSpec.includes('@nocookies')
            ? 14_000
            : i === 1
              ? 36_000
              : 22_000;

      try {
        const rawInfo = await runSingleInfoAttempt(engine, resolvedUrl, platform, {
          youtubeClient: clientSpec,
          timeoutMs: Math.min(desiredTimeout, remaining),
        });
        const formats = Array.isArray(rawInfo?.formats) ? rawInfo.formats : [];
        const usable = formats.some((f) => classifyFormat(f) !== 'skip') || Boolean(rawInfo?.url);
        if (!usable && i < ladder.length - 1) {
          const fmtErr = Object.assign(
            new Error('No playable streams returned by this YouTube client.'),
            { code: 'FORMAT_UNAVAILABLE' }
          );
          bestError = pickHigherPriorityError(bestError, fmtErr);
          continue;
        }
        return normalizeInfo(rawInfo, platform, url, engine.ffmpegAvailable, {
          resolvedUrl,
          extractorClient: clientSpec || null,
        });
      } catch (err) {
        if (NON_RETRYABLE_CODES.has(err.code)) {
          err.cookiesLoaded = cookiesLoaded;
          throw err;
        }
        if (err.code === 'TIMEOUT' && err.details) {
          timeoutNotes.push(err.details);
        }
        bestError = pickHigherPriorityError(bestError, err);
      }
    }

    const finalErr = bestError || new Error('Could not fetch YouTube video metadata.');
    if (finalErr.code === 'AUTH_REQUIRED' && !finalErr.details) {
      const parsed = parseYtdlpError(finalErr.message, 'youtube', { cookiesLoaded });
      Object.assign(finalErr, parsed);
    }
    if (finalErr.code === 'TIMEOUT' && timeoutNotes.length > 0) {
      finalErr.details = timeoutNotes.join(' || ').slice(0, 360);
    }
    finalErr.cookiesLoaded = cookiesLoaded;
    finalErr.triedClients = tried;
    throw finalErr;
  }

  // Instagram, Facebook, TikTok
  try {
    const rawInfo = await runSingleInfoAttempt(engine, resolvedUrl, platform, { timeoutMs: 42_000 });
    return normalizeInfo(rawInfo, platform, url, engine.ffmpegAvailable, { resolvedUrl });
  } catch (err) {
    // One clean canonical-URL retry for Instagram links carrying tracking params or /reels/ prefix
    if (platform === 'instagram' && !NON_RETRYABLE_CODES.has(err.code)) {
      const m = resolvedUrl.match(/instagram\.com\/(?:[^/]+\/)?(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
      if (m) {
        const kind = m[1].toLowerCase() === 'reels' ? 'reel' : m[1].toLowerCase();
        const canonical = `https://www.instagram.com/${kind}/${m[2]}/`;
        if (canonical !== resolvedUrl) {
          try {
            const retryInfo = await runSingleInfoAttempt(engine, canonical, platform, {
              timeoutMs: 28_000,
            });
            return normalizeInfo(retryInfo, platform, url, engine.ffmpegAvailable, {
              resolvedUrl: canonical,
            });
          } catch {
            // Fall through to original error
          }
        }
      }
    }
    throw err;
  }
}
