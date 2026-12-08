/**
 * Server-side SEO metadata registry, dynamic <head> tag injector,
 * JSON-LD structured data generator, sitemap.xml, robots.txt, and 301 redirects.
 */

const LAST_MOD = '2026-12-06';

export const REDIRECT_MAP = {
  '/youtube': '/youtube-video-downloader',
  '/yt': '/youtube-video-downloader',
  '/youtube-downloader': '/youtube-video-downloader',
  '/youtube-shorts-downloader': '/youtube-video-downloader',
  '/instagram': '/instagram-video-downloader',
  '/insta': '/instagram-video-downloader',
  '/instagram-downloader': '/instagram-video-downloader',
  '/reels': '/instagram-video-downloader',
  '/instagram-reels-downloader': '/instagram-video-downloader',
  '/facebook': '/facebook-video-downloader',
  '/fb': '/facebook-video-downloader',
  '/facebook-downloader': '/facebook-video-downloader',
  '/tiktok': '/tiktok-video-downloader',
  '/tiktok-downloader': '/tiktok-video-downloader',
  '/mp3': '/mp3-audio-converter',
  '/audio': '/mp3-audio-converter',
  '/youtube-to-mp3': '/mp3-audio-converter',
  '/formats': '/supported-sites',
  '/supported': '/supported-sites',
  '/privacy': '/privacy-policy',
  '/terms': '/terms-of-service',
  '/tos': '/terms-of-service',
  '/copyright': '/dmca',
  '/about-us': '/about',
  '/contact-us': '/contact',
};

export const SEO_ROUTES = {
  '/': {
    title: 'AllVideoSaver — Free Video Downloader for YouTube, Instagram, Facebook & TikTok',
    description:
      'Download public videos in up to 4K 60fps MP4 or extract 320kbps MP3 audio from YouTube, Instagram Reels, Facebook Watch, and TikTok without watermark. Fast, clean, and ad-free.',
    keywords:
      'all video saver, video downloader, free online video downloader, save video hd, youtube video downloader, instagram reels downloader, facebook video downloader, tiktok video downloader no watermark, mp3 converter',
    breadcrumb: 'Home',
    priority: '1.0',
    changefreq: 'weekly',
    schemaType: 'home',
    platform: 'all',
    h1: 'AllVideoSaver — Social Media Video Downloader',
  },
  '/youtube-video-downloader': {
    title: 'YouTube Video Downloader — Save 4K, 1080p HD, Shorts & MP3 | AllVideoSaver',
    description:
      'Free online YouTube video downloader with FFmpeg audio-video merging. Download public YouTube videos, Shorts, and 4K 60fps clips as MP4 or convert to 320kbps MP3.',
    keywords:
      'youtube video downloader, download youtube video 4k, youtube 1080p mp4 download, youtube shorts downloader, save youtube video hd',
    breadcrumb: 'YouTube Downloader',
    priority: '0.9',
    changefreq: 'weekly',
    schemaType: 'tool',
    platform: 'youtube',
    h1: 'YouTube Video Downloader (4K, 1080p HD & Shorts)',
    howToSteps: [
      'Copy the URL of the YouTube video or Short from your browser or the Share button.',
      'Paste the YouTube link into the AllVideoSaver input bar and click Fetch Video.',
      'Select your preferred resolution (4K, 1440p, 1080p, 720p MP4) or MP3 audio and click Download.',
    ],
    faqs: [
      {
        q: 'Can I download YouTube videos in 1080p and 4K with audio?',
        a: 'Yes. AllVideoSaver merges separate high-resolution YouTube video streams (1080p, 1440p, 2160p 4K) with high-quality AAC audio into a single playable MP4 file using FFmpeg.',
      },
      {
        q: 'Does AllVideoSaver support YouTube Shorts and youtu.be links?',
        a: 'Yes. Paste standard watch URLs, youtube.com/shorts links, youtu.be short links, or YouTube Music URLs.',
      },
      {
        q: 'Can I save a YouTube video as MP3 audio?',
        a: 'Yes. After fetching your link, open the Audio Only tab to choose 320kbps, 192kbps, or 128kbps MP3 as well as native M4A or Opus streams.',
      },
    ],
  },
  '/instagram-video-downloader': {
    title: 'Instagram Video & Reels Downloader — Save HD MP4 | AllVideoSaver',
    description:
      'Download public Instagram Reels, feed videos, IGTV, and carousel clips in original HD MP4 quality. Fast, clean browser tool with no sign-up required.',
    keywords:
      'instagram video downloader, instagram reels downloader, download ig reels hd, save instagram video mp4, reels saver',
    breadcrumb: 'Instagram Downloader',
    priority: '0.9',
    changefreq: 'weekly',
    schemaType: 'tool',
    platform: 'instagram',
    h1: 'Instagram Video & Reels Downloader',
    howToSteps: [
      'Open the public Instagram Reel or video post and tap Share → Copy Link.',
      'Paste the Instagram link into AllVideoSaver and click Fetch Video.',
      'Pick the original HD MP4 quality or extract the Reel audio as MP3 and click Download.',
    ],
    faqs: [
      {
        q: 'Can I download Instagram Reels with original audio in HD?',
        a: 'Yes. AllVideoSaver retrieves the original vertical HD MP4 stream along with the Reel audio track intact.',
      },
      {
        q: 'Why can’t private Instagram accounts be downloaded?',
        a: 'AllVideoSaver respects user privacy and only fetches publicly accessible Instagram posts unless authorized browser cookies are configured on a self-hosted instance.',
      },
      {
        q: 'Can I extract just the music or voiceover from an Instagram Reel?',
        a: 'Yes. Switch to the Audio Only tab after fetching to download the track in MP3 (up to 320kbps) or M4A.',
      },
    ],
  },
  '/facebook-video-downloader': {
    title: 'Facebook Video Downloader — Download Watch & Reels in HD | AllVideoSaver',
    description:
      'Save public Facebook videos, Facebook Watch episodes, Reels, and fb.watch links in crisp HD 1080p or SD MP4 format directly in your browser.',
    keywords:
      'facebook video downloader, fb video download hd, facebook watch downloader, fb reels download, fb.watch downloader',
    breadcrumb: 'Facebook Downloader',
    priority: '0.9',
    changefreq: 'weekly',
    schemaType: 'tool',
    platform: 'facebook',
    h1: 'Facebook Video & Reels Downloader',
    howToSteps: [
      'Click the three-dot menu or Share button on a public Facebook video or Reel and copy the link.',
      'Paste the facebook.com or fb.watch URL into AllVideoSaver and click Fetch Video.',
      'Choose HD (1080p/720p) or SD MP4 — or MP3 audio — and click Download.',
    ],
    faqs: [
      {
        q: 'Does AllVideoSaver work with fb.watch and mobile Facebook links?',
        a: 'Yes. Both short fb.watch URLs, m.facebook.com links, Facebook Reels, and desktop Watch URLs are supported automatically.',
      },
      {
        q: 'How do I save Facebook videos in Full HD 1080p?',
        a: 'When Facebook provides adaptive HD streams, AllVideoSaver automatically merges the 1080p/720p video with its audio track into a ready-to-play MP4.',
      },
      {
        q: 'Are private group videos supported?',
        a: 'Only publicly visible Facebook videos can be fetched directly. Private or friends-only posts require account authorization.',
      },
    ],
  },
  '/tiktok-video-downloader': {
    title: 'TikTok Video Downloader Without Watermark (HD MP4 & MP3) | AllVideoSaver',
    description:
      'Download public TikTok videos without watermark in crisp HD MP4 or save TikTok sounds as 320kbps MP3. Supports tiktok.com, vm.tiktok.com, and vt.tiktok.com links.',
    keywords:
      'tiktok video downloader, tiktok downloader no watermark, save tiktok video hd, download tiktok mp3, vm.tiktok downloader',
    breadcrumb: 'TikTok Downloader',
    priority: '0.9',
    changefreq: 'weekly',
    schemaType: 'tool',
    platform: 'tiktok',
    h1: 'TikTok Video Downloader (No Watermark)',
    howToSteps: [
      'Open a public TikTok video, tap Share, and select Copy Link.',
      'Paste the link (including vm.tiktok.com or vt.tiktok.com short links) into AllVideoSaver and click Fetch Video.',
      'Choose the No Watermark HD MP4 option or switch to Audio Only to save the sound as MP3.',
    ],
    faqs: [
      {
        q: 'Are TikTok videos downloaded without a watermark?',
        a: 'Whenever TikTok serves a clean direct stream, AllVideoSaver automatically prioritizes it at the top of the list and marks it with a No Watermark badge.',
      },
      {
        q: 'Can I paste shortened vm.tiktok.com or vt.tiktok.com links?',
        a: 'Yes. Mobile share links from TikTok are resolved automatically on the server.',
      },
      {
        q: 'Can I download TikTok audio sounds as MP3?',
        a: 'Yes. Select the Audio Only tab after fetching to convert the audio track to MP3 at 320kbps, 192kbps, or 128kbps.',
      },
    ],
  },
  '/mp3-audio-converter': {
    title: 'Video to MP3 Audio Converter — Extract 320kbps MP3 & M4A | AllVideoSaver',
    description:
      'Convert public YouTube, Instagram Reels, Facebook, and TikTok videos to high-quality 320kbps, 192kbps, or 128kbps MP3 and original M4A/Opus audio.',
    keywords:
      'video to mp3 converter, youtube to mp3 320kbps, reels to mp3, tiktok sound downloader, extract audio from video online',
    breadcrumb: 'MP3 Converter',
    priority: '0.85',
    changefreq: 'weekly',
    schemaType: 'tool',
    platform: 'all',
    h1: 'Video to MP3 Audio Converter',
    howToSteps: [
      'Copy a public video link from YouTube, Instagram, Facebook, or TikTok.',
      'Paste the link into AllVideoSaver and click Fetch Video — the Audio Only tab opens automatically.',
      'Pick 320kbps, 192kbps, or 128kbps MP3 (or lossless-copy M4A/Opus) and click Download.',
    ],
    faqs: [
      {
        q: 'What is the difference between MP3 and M4A/Opus?',
        a: 'MP3 works universally on every phone, car stereo, and media player. M4A (AAC) and WEBM (Opus) are the untouched native streams with zero re-encoding and smaller file sizes.',
      },
      {
        q: 'Which MP3 bitrate should I choose?',
        a: '320kbps offers maximum compatibility and fidelity for music, 192kbps balances crisp sound with smaller file size, and 128kbps is ideal for podcasts and speech.',
      },
      {
        q: 'Can I rename the MP3 file before downloading?',
        a: 'Yes. Click the Filename bar inside the preview card to set a custom song or track name before saving.',
      },
    ],
  },
  '/supported-sites': {
    title: 'Supported Platforms, URL Formats & Video Qualities | AllVideoSaver',
    description:
      'Complete guide to platforms, link patterns, video resolutions (4K, 1080p, 720p), codecs (H.264, VP9, AV1), and audio formats (MP3, M4A, Opus) supported by AllVideoSaver.',
    keywords:
      'supported video sites, supported url formats, video codecs h264 vp9 av1, mp4 mp3 m4a opus formats',
    breadcrumb: 'Supported Sites',
    priority: '0.7',
    changefreq: 'monthly',
    schemaType: 'webpage',
    platform: 'all',
    h1: 'Supported Platforms & Formats',
  },
  '/faq': {
    title: 'Frequently Asked Questions (FAQ) — AllVideoSaver Video Downloader',
    description:
      'Answers to common questions about downloading 4K videos, audio merging, watermark-free TikTok clips, custom filenames, privacy, cookies.txt, and copyright compliance.',
    keywords:
      'allvideosaver faq, video downloader help, how to download 4k youtube with audio, tiktok no watermark help',
    breadcrumb: 'FAQ',
    priority: '0.75',
    changefreq: 'monthly',
    schemaType: 'faq',
    platform: 'all',
    h1: 'Frequently Asked Questions',
    faqs: [
      {
        q: 'Which social media platforms work on AllVideoSaver?',
        a: 'AllVideoSaver supports YouTube (Videos, Shorts, Music), Instagram (Reels, Posts, IGTV, public carousels), Facebook (Watch, Reels, fb.watch links), and TikTok (standard and vm/vt short links).',
      },
      {
        q: 'How does AllVideoSaver merge 1080p, 1440p, and 4K videos with audio?',
        a: 'Many platforms serve high-resolution video separately from audio tracks. AllVideoSaver uses yt-dlp and FFmpeg on the backend to fetch both streams and mux them into a single playable MP4 without degrading video quality.',
      },
      {
        q: 'Is AllVideoSaver free and does it store my downloaded videos?',
        a: 'Yes, AllVideoSaver is free with no account required. Temporary files created during download or merging are automatically purged from the server right after your download completes.',
      },
      {
        q: 'Are TikTok downloads watermark-free?',
        a: 'Whenever TikTok provides a clean stream, AllVideoSaver puts the watermark-free HD stream at the top with a No Watermark badge.',
      },
      {
        q: 'Why does a link sometimes ask for sign-in or say rate-limited?',
        a: 'Some platforms restrict age-gated content, private posts, or datacenter IP addresses. Self-hosting locally or supplying a Netscape-format cookies.txt file in the backend unlocks authorized links.',
      },
      {
        q: 'Can I download cover thumbnails separately?',
        a: 'Yes. After fetching any video, click the Cover button underneath the preview thumbnail to save the highest-resolution cover image.',
      },
      {
        q: 'Is downloading online videos legal?',
        a: 'You should only download content you created yourself, media licensed under Creative Commons / public domain, or videos for which you have explicit permission from the rights holder.',
      },
    ],
  },
  '/about': {
    title: 'About AllVideoSaver — Fast, Ad-Free Social Video Utility',
    description:
      'Learn about AllVideoSaver: our mission to build a clean, privacy-respecting, ad-free video and audio downloader powered by modern open web technologies.',
    keywords: 'about allvideosaver, safe video downloader, ad-free media tool, open source video utility',
    breadcrumb: 'About',
    priority: '0.6',
    changefreq: 'monthly',
    schemaType: 'about',
    platform: 'all',
    h1: 'About AllVideoSaver',
  },
  '/contact': {
    title: 'Contact Us — Support, Bug Reports & Inquiries | AllVideoSaver',
    description:
      'Get in touch with the AllVideoSaver team for technical support, broken link reports, feature requests, privacy inquiries, or copyright questions.',
    keywords: 'contact allvideosaver, video downloader support, report issue, dmca contact',
    breadcrumb: 'Contact',
    priority: '0.6',
    changefreq: 'monthly',
    schemaType: 'contact',
    platform: 'all',
    h1: 'Contact Us',
  },
  '/privacy-policy': {
    title: 'Privacy Policy | AllVideoSaver',
    description:
      'Read the AllVideoSaver Privacy Policy covering temporary server-side media processing, zero user accounts, browser localStorage history, security logs, and your privacy rights.',
    keywords: 'allvideosaver privacy policy, data protection, gdpr, zero tracking downloader',
    breadcrumb: 'Privacy Policy',
    priority: '0.4',
    changefreq: 'yearly',
    schemaType: 'webpage',
    platform: 'all',
    h1: 'Privacy Policy',
  },
  '/terms-of-service': {
    title: 'Terms of Service | AllVideoSaver',
    description:
      'Terms of Service governing acceptable use of AllVideoSaver, user responsibility for copyright compliance, intellectual property rights, and limitation of liability.',
    keywords: 'allvideosaver terms of service, terms of use, acceptable use policy',
    breadcrumb: 'Terms of Service',
    priority: '0.4',
    changefreq: 'yearly',
    schemaType: 'webpage',
    platform: 'all',
    h1: 'Terms of Service',
  },
  '/dmca': {
    title: 'DMCA & Copyright Policy | AllVideoSaver',
    description:
      'AllVideoSaver respects intellectual property rights and does not host user-uploaded videos. Review our DMCA & copyright compliance procedure.',
    keywords: 'allvideosaver dmca, copyright policy, takedown notice, intellectual property',
    breadcrumb: 'DMCA Policy',
    priority: '0.4',
    changefreq: 'yearly',
    schemaType: 'webpage',
    platform: 'all',
    h1: 'DMCA & Copyright Policy',
  },
};

export function normalizePathname(rawPath) {
  let clean = String(rawPath || '/').split('?')[0].split('#')[0];
  if (!clean.startsWith('/')) clean = `/${clean}`;
  clean = clean.replace(/\/{2,}/g, '/');
  if (clean.length > 1 && clean.endsWith('/')) clean = clean.slice(0, -1);
  return clean.toLowerCase();
}

export function getSiteOrigin(req) {
  if (process.env.SITE_URL) {
    return process.env.SITE_URL.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'https')
    .toString()
    .split(',')[0]
    .trim();
  const host = (req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000')
    .toString()
    .split(',')[0]
    .trim();
  return `${proto}://${host}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLd(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function buildJsonLd(pathname, route, origin) {
  const url = `${origin}${pathname === '/' ? '/' : pathname}`;
  const blocks = [];

  if (route.schemaType === 'home') {
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'AllVideoSaver',
      url: `${origin}/`,
      description: route.description,
    });
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'AllVideoSaver',
      url: `${origin}/`,
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Any',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: route.description,
      featureList: [
        'YouTube 4K, 1080p HD & Shorts downloader',
        'Instagram Reels & Video downloader',
        'Facebook Watch & Reels downloader',
        'TikTok No Watermark HD downloader',
        'Video to 320kbps MP3 audio extraction',
      ],
    });
  }

  if (pathname !== '/') {
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
        { '@type': 'ListItem', position: 2, name: route.breadcrumb, item: url },
      ],
    });
  }

  if (route.schemaType === 'tool') {
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: `AllVideoSaver ${route.breadcrumb}`,
      url,
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Any',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: route.description,
    });
    if (Array.isArray(route.howToSteps)) {
      blocks.push({
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: `How to use ${route.breadcrumb}`,
        description: route.description,
        step: route.howToSteps.map((text, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name: `Step ${idx + 1}`,
          text,
        })),
      });
    }
  }

  if (Array.isArray(route.faqs) && route.faqs.length > 0) {
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: route.faqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    });
  }

  if (route.schemaType === 'about') {
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: route.title,
      url,
      description: route.description,
    });
  }

  if (route.schemaType === 'contact') {
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'ContactPage',
      name: route.title,
      url,
      description: route.description,
    });
  }

  return blocks
    .map((b) => `<script type="application/ld+json">${safeJsonLd(b)}</script>`)
    .join('\n    ');
}

/**
 * Inject unique per-route SEO meta tags, Open Graph, canonical link,
 * and JSON-LD structured data into index.html for search crawlers.
 */
export function renderSeoHtml(templateHtml, rawPath, origin) {
  const pathname = normalizePathname(rawPath);
  const route = SEO_ROUTES[pathname];
  const isNotFound = !route;

  const title = isNotFound ? '404 — Page Not Found | AllVideoSaver' : route.title;
  const description = isNotFound
    ? 'The page you requested could not be found. Return to AllVideoSaver to download videos from YouTube, Instagram, Facebook, or TikTok.'
    : route.description;
  const canonical = `${origin}${pathname === '/' ? '/' : pathname}`;
  const ogImage = `${origin}/og-image.png`;
  const robots = isNotFound
    ? 'noindex, follow'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  const headBlock = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    route?.keywords ? `<meta name="keywords" content="${escapeHtml(route.keywords)}" />` : '',
    `<meta name="robots" content="${robots}" />`,
    !isNotFound ? `<link rel="canonical" href="${escapeHtml(canonical)}" />` : '',
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="AllVideoSaver" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<meta property="og:image" content="${escapeHtml(ogImage)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="AllVideoSaver — Social Video Downloader" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`,
    !isNotFound ? buildJsonLd(pathname, route, origin) : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  // Lightweight semantic <noscript> summary so non-JS crawlers see headings & internal links
  const navLinksHtml = Object.entries(SEO_ROUTES)
    .map(([p, r]) => `<a href="${p}">${escapeHtml(r.breadcrumb)}</a>`)
    .join(' · ');

  const noscriptBlock = isNotFound
    ? `<noscript><main style="padding:2rem;font-family:sans-serif"><h1>Page Not Found</h1><p>${escapeHtml(description)}</p><nav>${navLinksHtml}</nav></main></noscript>`
    : `<noscript><main style="padding:2rem;font-family:sans-serif"><h1>${escapeHtml(route.h1)}</h1><p>${escapeHtml(description)}</p><p>Enable JavaScript to use the interactive video downloader.</p><nav>${navLinksHtml}</nav></main></noscript>`;

  const html = templateHtml
    .replace(/<!--SEO_HEAD_START-->[\s\S]*?<!--SEO_HEAD_END-->/, headBlock)
    .replace('<!--SEO_NOSCRIPT-->', noscriptBlock);

  return { html, statusCode: isNotFound ? 404 : 200 };
}

export function generateRobotsTxt(origin) {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

export function generateSitemapXml(origin) {
  const urls = Object.entries(SEO_ROUTES)
    .map(([pathname, r]) => {
      const loc = `${origin}${pathname === '/' ? '/' : pathname}`;
      return [
        '  <url>',
        `    <loc>${escapeHtml(loc)}</loc>`,
        `    <lastmod>${LAST_MOD}</lastmod>`,
        `    <changefreq>${r.changefreq}</changefreq>`,
        `    <priority>${r.priority}</priority>`,
        '  </url>',
      ].join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls,
    '</urlset>',
    '',
  ].join('\n');
}
