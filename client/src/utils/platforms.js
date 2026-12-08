export const PLATFORM_LIST = [
  {
    id: 'youtube',
    name: 'YouTube',
    placeholder: 'https://www.youtube.com/watch?v=... or /shorts/...',
    formatsHint: 'Videos · Shorts · 4K 60fps · MP3',
    accent: '#ff2b55',
    gradient: 'linear-gradient(135deg, #ff0033 0%, #ff4d6d 55%, #f97316 100%)',
    hosts: ['youtube.com', 'youtu.be', 'youtube-nocookie.com'],
  },
  {
    id: 'instagram',
    name: 'Instagram',
    placeholder: 'https://www.instagram.com/reel/... or /p/...',
    formatsHint: 'Reels · Posts · Carousels · IGTV',
    accent: '#dd2a7b',
    gradient: 'linear-gradient(135deg, #f58529 0%, #dd2a7b 48%, #8134af 82%, #515bd4 100%)',
    hosts: ['instagram.com', 'instagr.am'],
  },
  {
    id: 'facebook',
    name: 'Facebook',
    placeholder: 'https://www.facebook.com/watch?v=... or fb.watch/...',
    formatsHint: 'Watch · Reels · Public Videos · HD',
    accent: '#1877f2',
    gradient: 'linear-gradient(135deg, #1877f2 0%, #0ea5e9 55%, #00c6ff 100%)',
    hosts: ['facebook.com', 'fb.watch', 'fb.com'],
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    placeholder: 'https://www.tiktok.com/@user/video/... or vm.tiktok.com/...',
    formatsHint: 'No Watermark · HD · Short Links · MP3',
    accent: '#00f2ea',
    gradient: 'linear-gradient(135deg, #00f2ea 0%, #6366f1 50%, #ff0050 100%)',
    hosts: ['tiktok.com'],
  },
];

export const PLATFORM_MAP = Object.fromEntries(PLATFORM_LIST.map((p) => [p.id, p]));

const INVISIBLE_CHARS_RE = /[\u200B-\u200D\u2060\uFEFF\u200E\u200F]/g;
const LEADING_WRAP_RE = /^[<("'`[]+/;
const TRAILING_PUNCT_RE = /[.,;!?)\]"'>]+$/;

/**
 * Extract a clean standalone video URL from raw pasted input
 * (handles Markdown `[url](url)`, quotes/angle-brackets, zero-width chars,
 * and mobile share-sheet text like "Watch this https://youtu.be/...").
 */
export function extractCleanUrl(input) {
  if (!input || typeof input !== 'string') return '';
  const cleaned = input.replace(INVISIBLE_CHARS_RE, '').trim();
  if (!cleaned) return '';

  const md = cleaned.match(/\[[^\]]*\]\(\s*(https?:\/\/[^\s)]+)\s*\)/i);
  if (md?.[1]) return md[1].replace(TRAILING_PUNCT_RE, '');

  if (!/\s/.test(cleaned)) {
    return cleaned.replace(LEADING_WRAP_RE, '').replace(TRAILING_PUNCT_RE, '');
  }

  for (const tok of cleaned.split(/\s+/)) {
    const stripped = tok.replace(LEADING_WRAP_RE, '').replace(TRAILING_PUNCT_RE, '');
    if (/^https?:\/\//i.test(stripped)) return stripped;
  }

  for (const tok of cleaned.split(/\s+/)) {
    const stripped = tok.replace(LEADING_WRAP_RE, '').replace(TRAILING_PUNCT_RE, '');
    const lower = stripped.toLowerCase();
    if (
      PLATFORM_LIST.some((p) =>
        p.hosts.some(
          (h) =>
            lower.startsWith(`${h}/`) ||
            lower.startsWith(`www.${h}/`) ||
            lower.startsWith(`m.${h}/`)
        )
      )
    ) {
      return stripped;
    }
  }

  return cleaned;
}

/**
 * Auto-detect platform id from a pasted or typed URL (or share text containing a URL).
 */
export function detectPlatform(input) {
  const candidate = extractCleanUrl(input);
  if (!candidate) return null;
  const trimmed = candidate.toLowerCase();

  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const host = new URL(withProto).hostname.toLowerCase();
    for (const p of PLATFORM_LIST) {
      if (p.hosts.some((h) => host === h || host.endsWith(`.${h}`))) {
        return p.id;
      }
    }
  } catch {
    if (trimmed.includes('youtube.') || trimmed.includes('youtu.be')) return 'youtube';
    if (trimmed.includes('instagram.') || trimmed.includes('instagr.am')) return 'instagram';
    if (trimmed.includes('facebook.') || trimmed.includes('fb.watch')) return 'facebook';
    if (trimmed.includes('tiktok.')) return 'tiktok';
  }
  return null;
}
