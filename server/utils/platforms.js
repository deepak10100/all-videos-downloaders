/**
 * Strict URL validation, platform detection, SSRF guards, and filename helpers.
 */

export const PLATFORMS = {
  youtube: {
    id: 'youtube',
    name: 'YouTube',
    domains: [
      'youtube.com',
      'www.youtube.com',
      'm.youtube.com',
      'music.youtube.com',
      'youtu.be',
      'www.youtu.be',
      'youtube-nocookie.com',
      'www.youtube-nocookie.com',
    ],
    supportedTypes: ['Videos', 'Shorts', '4K / 60fps', 'Music', 'Live VODs'],
  },
  instagram: {
    id: 'instagram',
    name: 'Instagram',
    domains: [
      'instagram.com',
      'www.instagram.com',
      'm.instagram.com',
      'instagr.am',
      'www.instagr.am',
    ],
    supportedTypes: ['Reels', 'Posts', 'IGTV', 'Carousels', 'Public Stories'],
  },
  facebook: {
    id: 'facebook',
    name: 'Facebook',
    domains: [
      'facebook.com',
      'www.facebook.com',
      'm.facebook.com',
      'web.facebook.com',
      'touch.facebook.com',
      'mbasic.facebook.com',
      'fb.watch',
      'www.fb.watch',
      'fb.com',
      'www.fb.com',
    ],
    supportedTypes: ['Watch', 'Reels', 'Public Posts', 'Share Links', 'Live VODs'],
  },
  tiktok: {
    id: 'tiktok',
    name: 'TikTok',
    domains: [
      'tiktok.com',
      'www.tiktok.com',
      'm.tiktok.com',
      'vm.tiktok.com',
      'vt.tiktok.com',
    ],
    supportedTypes: ['Videos', 'No Watermark', 'Short Links', 'Sounds / MP3'],
  },
};

const ALLOWED_THUMBNAIL_SUFFIXES = [
  'ytimg.com',
  'ggpht.com',
  'googleusercontent.com',
  'cdninstagram.com',
  'fbcdn.net',
  'fbsbx.com',
  'tiktokcdn.com',
  'tiktokcdn-us.com',
  'tiktokcdn-eu.com',
  'tiktokcdn-in.com',
  'muscdn.com',
  'ibytedtos.com',
  'byteimg.com',
  'pstatp.com',
  'akamaized.net',
];

const PRIVATE_IP_RE =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[?::1\]?|\[?fc|\[?fd|\[?fe80)/i;

const INVISIBLE_CHARS_RE = /[\u200B-\u200D\u2060\uFEFF\u200E\u200F]/g;
const HARD_CONTROL_CHARS_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;
const TRAILING_PUNCT_RE = /[.,;!?)\]"'>]+$/;
const LEADING_WRAP_RE = /^[<("'`[]+/;

/**
 * Cleanly extract a standalone video URL from raw user paste input:
 * handles Markdown links `[label](https://...)`, wrapped `<https://...>` / `"https://..."`,
 * zero-width characters, and mobile share-sheet text ("Watch this https://youtu.be/...").
 * Deliberately refuses to dig nested URLs out of query parameters (e.g. evil.com/?next=...).
 */
export function extractMediaUrlCandidate(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const cleaned = rawUrl.replace(INVISIBLE_CHARS_RE, '').trim();
  if (!cleaned) return '';

  // Markdown link: [text](https://...)
  const mdMatch = cleaned.match(/\[[^\]]*\]\(\s*(https?:\/\/[^\s)]+)\s*\)/i);
  if (mdMatch?.[1]) {
    return mdMatch[1].replace(TRAILING_PUNCT_RE, '');
  }

  // If the entire input has no whitespace, just unwrap matching quotes/brackets/angle brackets
  if (!/\s/.test(cleaned)) {
    return cleaned.replace(LEADING_WRAP_RE, '').replace(TRAILING_PUNCT_RE, '');
  }

  // Share text containing whitespace/newlines: look for a standalone http(s):// token
  const tokens = cleaned.split(/\s+/);
  for (const tok of tokens) {
    const stripped = tok.replace(LEADING_WRAP_RE, '').replace(TRAILING_PUNCT_RE, '');
    if (/^https?:\/\//i.test(stripped)) {
      return stripped;
    }
  }

  // Also check bare supported domain token inside share text (e.g. "Check youtu.be/uPEW0H0J-YQ")
  const allDomains = Object.values(PLATFORMS).flatMap((p) => p.domains);
  for (const tok of tokens) {
    const stripped = tok.replace(LEADING_WRAP_RE, '').replace(TRAILING_PUNCT_RE, '');
    const lower = stripped.toLowerCase();
    if (allDomains.some((d) => lower.startsWith(`${d}/`) || lower.startsWith(`${d}?`))) {
      return stripped;
    }
  }

  return cleaned;
}

/**
 * Validate and normalize an incoming media URL.
 * Rejects SSRF attempts, control characters, credentials, and unsupported hosts.
 */
export function validateMediaUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    return { valid: false, error: 'Please provide a video URL.' };
  }

  const rawCleaned = rawUrl.replace(INVISIBLE_CHARS_RE, '').trim();
  if (!rawCleaned) {
    return { valid: false, error: 'Please paste a video link first.' };
  }
  if (rawCleaned.length > 4096) {
    return { valid: false, error: 'Input is too long (maximum 4096 characters).' };
  }
  if (HARD_CONTROL_CHARS_RE.test(rawCleaned)) {
    return { valid: false, error: 'URL contains invalid control characters.' };
  }

  // Reject explicit non-http(s) standalone URL schemes immediately (file://, javascript:, ftp:, data:)
  if (
    !/\s/.test(rawCleaned) &&
    /^[a-z][a-z0-9+.-]*:/i.test(rawCleaned) &&
    !/^https?:\/\//i.test(rawCleaned)
  ) {
    return { valid: false, error: 'Only HTTP and HTTPS links are supported.' };
  }

  const trimmed = extractMediaUrlCandidate(rawCleaned);
  if (!trimmed) {
    return { valid: false, error: 'Please paste a video link first.' };
  }
  if (trimmed.length > 2048) {
    return { valid: false, error: 'URL is too long (maximum 2048 characters).' };
  }
  if (/[\x00-\x1f\x7f\s]/.test(trimmed)) {
    return {
      valid: false,
      error: 'Could not find a valid video URL in the pasted text. Please paste the full link.',
    };
  }

  // Reject explicit non-http(s) URL schemes (e.g. file://, javascript:, ftp://, data:)
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return { valid: false, error: 'Only HTTP and HTTPS links are supported.' };
  }

  // Allow user to omit https:// on pasted domain links
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed;
  try {
    parsed = new URL(withProtocol);
  } catch {
    return { valid: false, error: 'That does not look like a valid URL. Check the link and try again.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Only HTTP and HTTPS links are supported.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: 'URLs containing embedded credentials are not allowed.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (PRIVATE_IP_RE.test(hostname)) {
    return { valid: false, error: 'Private or local network addresses are not permitted.' };
  }

  // Match strictly against whitelisted platform domains
  for (const [id, info] of Object.entries(PLATFORMS)) {
    if (info.domains.includes(hostname)) {
      // Ensure there is actually a path beyond "/"
      if (parsed.pathname === '/' && !parsed.search) {
        return {
          valid: false,
          error: `Please paste a direct ${info.name} video link, not just the homepage.`,
        };
      }
      return {
        valid: true,
        platform: id,
        normalizedUrl: parsed.toString(),
      };
    }
  }

  return {
    valid: false,
    error: 'Unsupported platform. AllVideoSaver supports YouTube, Instagram, Facebook, and TikTok links.',
  };
}

/**
 * Validate a remote thumbnail URL against known platform CDNs (SSRF protection).
 */
export function isAllowedThumbnailUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length > 2048) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (PRIVATE_IP_RE.test(host)) return false;
    return ALLOWED_THUMBNAIL_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
}

/**
 * Validate a direct Meta CDN media URL for SSRF-safe Instagram/Facebook fallback audio rescue.
 */
const META_CDN_SUFFIXES = ['cdninstagram.com', 'fbcdn.net', 'fbsbx.com'];

export function isAllowedMetaCdnUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length > 4096) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (PRIVATE_IP_RE.test(host)) return false;
    return META_CDN_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`));
  } catch {
    return false;
  }
}

/**
 * Validate a yt-dlp format selector string strictly to prevent flag injection.
 * Allows fallback chains (/), optional-field operators (!=?), and safe filters ([height<=1080]).
 */
export function isValidFormatSelector(selector) {
  if (typeof selector !== 'string') return false;
  const s = selector.trim();
  if (!s || s.length > 280) return false;
  if (s.startsWith('-')) return false;
  return /^[a-zA-Z0-9_+.\-:/[\]=<>!,()*?]+$/.test(s);
}

/**
 * Validate an optional yt-dlp YouTube player_client profile token
 * (e.g. "ios_producer@noweb", "visionos,ios_producer@nocookies", "android_vr,mweb,web_safari").
 */
export function isValidClientSpec(spec) {
  if (spec == null || spec === '') return true;
  if (typeof spec !== 'string') return false;
  const s = spec.trim();
  if (s.length > 120) return false;
  return /^(?:ytjs:)?[a-z0-9_,-]+(?:@(?:noweb|nocookies)){0,2}$/i.test(s);
}

/**
 * Sanitize a user-facing filename (ASCII fallback + clean UTF-8 stem).
 */
export function sanitizeFilename(rawName, fallback = 'allvideosaver-video') {
  const base = (typeof rawName === 'string' ? rawName : '')
    .replace(/[\x00-\x1f\x7f]/g, '')
    .replace(/[<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .slice(0, 120)
    .trim();

  return base || fallback;
}

/**
 * Build RFC 5987 safe Content-Disposition header value.
 */
export function buildContentDisposition(filename) {
  const ascii = filename
    .normalize('NFKD')
    .replace(/[^\x20-\x7e]/g, '')
    .replace(/["\\;]/g, '')
    .trim() || 'download';
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

export const MIME_TYPES = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  mov: 'video/quicktime',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  opus: 'audio/opus',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export function getMimeType(ext) {
  const clean = String(ext || '').toLowerCase().replace(/^\./, '');
  return MIME_TYPES[clean] || 'application/octet-stream';
}
