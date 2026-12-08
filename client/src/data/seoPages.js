export const LAST_UPDATED = 'December 6, 2026';

export const TOOL_NAV_ITEMS = [
  { path: '/youtube-video-downloader', label: 'YouTube Downloader', short: 'YouTube', platform: 'youtube' },
  { path: '/instagram-video-downloader', label: 'Instagram Reels & Video', short: 'Instagram', platform: 'instagram' },
  { path: '/facebook-video-downloader', label: 'Facebook Video & Watch', short: 'Facebook', platform: 'facebook' },
  { path: '/tiktok-video-downloader', label: 'TikTok No Watermark', short: 'TikTok', platform: 'tiktok' },
  { path: '/mp3-audio-converter', label: 'MP3 Audio Converter', short: 'MP3 Converter', platform: 'audio' },
];

export const PAGE_META = {
  '/': {
    title: 'AllVideoSaver — Free Video Downloader for YouTube, Instagram, Facebook & TikTok',
    description:
      'Download public videos in up to 4K 60fps MP4 or extract 320kbps MP3 audio from YouTube, Instagram Reels, Facebook Watch, and TikTok without watermark.',
    breadcrumb: 'Home',
    kind: 'home',
  },
  '/youtube-video-downloader': {
    title: 'YouTube Video Downloader — Save 4K, 1080p HD, Shorts & MP3 | AllVideoSaver',
    description:
      'Free online YouTube video downloader with FFmpeg audio-video merging. Download public YouTube videos, Shorts, and 4K 60fps clips as MP4 or convert to 320kbps MP3.',
    breadcrumb: 'YouTube Downloader',
    kind: 'tool',
    platform: 'youtube',
    defaultTab: 'combined',
  },
  '/instagram-video-downloader': {
    title: 'Instagram Video & Reels Downloader — Save HD MP4 | AllVideoSaver',
    description:
      'Download public Instagram Reels, feed videos, IGTV, and carousel clips in original HD MP4 quality. Fast, clean browser tool with no sign-up required.',
    breadcrumb: 'Instagram Downloader',
    kind: 'tool',
    platform: 'instagram',
    defaultTab: 'combined',
  },
  '/facebook-video-downloader': {
    title: 'Facebook Video Downloader — Download Watch & Reels in HD | AllVideoSaver',
    description:
      'Save public Facebook videos, Facebook Watch episodes, Reels, and fb.watch links in crisp HD 1080p or SD MP4 format directly in your browser.',
    breadcrumb: 'Facebook Downloader',
    kind: 'tool',
    platform: 'facebook',
    defaultTab: 'combined',
  },
  '/tiktok-video-downloader': {
    title: 'TikTok Video Downloader Without Watermark (HD MP4 & MP3) | AllVideoSaver',
    description:
      'Download public TikTok videos without watermark in crisp HD MP4 or save TikTok sounds as 320kbps MP3. Supports tiktok.com, vm.tiktok.com, and vt.tiktok.com links.',
    breadcrumb: 'TikTok Downloader',
    kind: 'tool',
    platform: 'tiktok',
    defaultTab: 'combined',
  },
  '/mp3-audio-converter': {
    title: 'Video to MP3 Audio Converter — Extract 320kbps MP3 & M4A | AllVideoSaver',
    description:
      'Convert public YouTube, Instagram Reels, Facebook, and TikTok videos to high-quality 320kbps, 192kbps, or 128kbps MP3 and original M4A/Opus audio.',
    breadcrumb: 'MP3 Converter',
    kind: 'tool',
    platform: 'all',
    defaultTab: 'audio',
  },
  '/supported-sites': {
    title: 'Supported Platforms, URL Formats & Video Qualities | AllVideoSaver',
    description:
      'Complete guide to platforms, link patterns, video resolutions (4K, 1080p, 720p), codecs (H.264, VP9, AV1), and audio formats supported by AllVideoSaver.',
    breadcrumb: 'Supported Sites',
    kind: 'supported',
  },
  '/faq': {
    title: 'Frequently Asked Questions (FAQ) — AllVideoSaver Video Downloader',
    description:
      'Answers to common questions about downloading 4K videos, audio merging, watermark-free TikTok clips, custom filenames, privacy, and copyright compliance.',
    breadcrumb: 'FAQ',
    kind: 'faq',
  },
  '/about': {
    title: 'About AllVideoSaver — Fast, Ad-Free Social Video Utility',
    description:
      'Learn about AllVideoSaver: our mission to build a clean, privacy-respecting, ad-free video and audio downloader powered by modern open web technologies.',
    breadcrumb: 'About',
    kind: 'about',
  },
  '/contact': {
    title: 'Contact Us — Support, Bug Reports & Inquiries | AllVideoSaver',
    description:
      'Get in touch with the AllVideoSaver team for technical support, broken link reports, feature requests, privacy inquiries, or copyright questions.',
    breadcrumb: 'Contact',
    kind: 'contact',
  },
  '/privacy-policy': {
    title: 'Privacy Policy | AllVideoSaver',
    description:
      'Read the AllVideoSaver Privacy Policy covering temporary server-side media processing, zero user accounts, localStorage history, and your privacy rights.',
    breadcrumb: 'Privacy Policy',
    kind: 'legal',
    docId: 'privacy',
  },
  '/terms-of-service': {
    title: 'Terms of Service | AllVideoSaver',
    description:
      'Terms of Service governing acceptable use of AllVideoSaver, user responsibility for copyright compliance, intellectual property rights, and limitation of liability.',
    breadcrumb: 'Terms of Service',
    kind: 'legal',
    docId: 'terms',
  },
  '/dmca': {
    title: 'DMCA & Copyright Policy | AllVideoSaver',
    description:
      'AllVideoSaver respects intellectual property rights and does not host user-uploaded videos. Review our DMCA & copyright compliance procedure.',
    breadcrumb: 'DMCA Policy',
    kind: 'legal',
    docId: 'dmca',
  },
};

export const TOOL_LANDING_DATA = {
  '/youtube-video-downloader': {
    headingPrefix: 'YouTube',
    headingGradient: 'Video Downloader.',
    tagline: 'Save public YouTube videos, Shorts, and 4K 60fps clips as merged MP4 or 320kbps MP3.',
    placeholder: 'https://www.youtube.com/watch?v=... or youtube.com/shorts/...',
    highlights: [
      { label: 'Max Resolution', value: '4K 2160p · 60fps' },
      { label: 'Formats', value: 'MP4 · WEBM · MP3 · M4A' },
      { label: 'Audio Merge', value: 'Automatic FFmpeg mux' },
      { label: 'Supported Links', value: 'Watch · Shorts · youtu.be' },
    ],
    steps: [
      { title: 'Copy the YouTube URL', body: 'Open any public video or YouTube Short and copy the link from the address bar or Share menu.' },
      { title: 'Paste & inspect streams', body: 'Paste the URL above and click Fetch Video to list every resolution, frame rate, and audio track.' },
      { title: 'Choose quality & save', body: 'Rename the file if desired, pick MP4 (up to 4K) or MP3 audio, and watch live download & merge progress.' },
    ],
    urlExamples: [
      'youtube.com/watch?v=VIDEO_ID',
      'youtu.be/VIDEO_ID',
      'youtube.com/shorts/SHORT_ID',
      'music.youtube.com/watch?v=VIDEO_ID',
    ],
    faqs: [
      {
        q: 'Can I download YouTube videos in 1080p and 4K with audio?',
        a: 'Yes. YouTube separates high-resolution video streams (1080p, 1440p, 4K) from audio. AllVideoSaver automatically fetches both streams and remuxes them into a single playable MP4 via FFmpeg without losing video quality.',
      },
      {
        q: 'Does AllVideoSaver support YouTube Shorts and youtu.be links?',
        a: 'Yes. Standard watch URLs, youtube.com/shorts links, youtu.be short links, mobile m.youtube.com links, and YouTube Music URLs are all supported.',
      },
      {
        q: 'Can I extract MP3 audio from a YouTube video?',
        a: 'Yes. Open the Audio Only tab after fetching your video to pick 320kbps, 192kbps, or 128kbps MP3, or grab the untouched M4A/Opus track.',
      },
      {
        q: 'Can I download the YouTube HD thumbnail image?',
        a: 'Yes. Click the Cover button below the video thumbnail after fetching to save the high-resolution cover artwork directly.',
      },
    ],
  },
  '/instagram-video-downloader': {
    headingPrefix: 'Instagram',
    headingGradient: 'Reels & Video Downloader.',
    tagline: 'Download public Instagram Reels, feed videos, IGTV, and carousel clips in HD MP4.',
    placeholder: 'https://www.instagram.com/reel/... or instagram.com/p/...',
    highlights: [
      { label: 'Aspect Ratios', value: '9:16 Reels · 4:5 · 1:1 · 16:9' },
      { label: 'Output Formats', value: 'Original HD MP4 · MP3 · M4A' },
      { label: 'Cover Image', value: 'One-click HD cover save' },
      { label: 'Supported Links', value: 'Reels · Posts · IGTV · Share' },
    ],
    steps: [
      { title: 'Copy the Instagram link', body: 'Open a public Reel or video post, tap the Share (paper plane) or menu icon, and choose Copy Link.' },
      { title: 'Fetch available formats', body: 'Paste the link into the input bar above and click Fetch Video to preview the vertical cover and metadata.' },
      { title: 'Download MP4 or audio', body: 'Save the original HD MP4 with audio intact, or switch to Audio Only to keep the Reel audio as MP3.' },
    ],
    urlExamples: [
      'instagram.com/reel/CODE/',
      'instagram.com/reels/CODE/',
      'instagram.com/p/CODE/',
      'instagram.com/tv/CODE/',
    ],
    faqs: [
      {
        q: 'Are Instagram Reels saved with original audio and HD resolution?',
        a: 'Yes. AllVideoSaver pulls the highest-quality public MP4 stream available along with its original synced audio.',
      },
      {
        q: 'Why can’t private Instagram posts be fetched?',
        a: 'We respect account privacy — only public Instagram links work without authentication. For authorized private backups on a self-hosted instance, add a Netscape cookies.txt file on the backend.',
      },
      {
        q: 'Can Instagram temporarily ask for login on cloud servers?',
        a: 'Yes. Instagram occasionally rate-limits datacenter IPs. Running AllVideoSaver locally or providing cookies.txt resolves most sign-in prompts.',
      },
      {
        q: 'Can I save just the trending audio from a Reel?',
        a: 'Yes. Click the Audio Only tab after fetching to convert the audio stream into 320kbps MP3 or M4A.',
      },
    ],
  },
  '/facebook-video-downloader': {
    headingPrefix: 'Facebook',
    headingGradient: 'Video & Watch Downloader.',
    tagline: 'Save public Facebook Watch videos, Reels, and fb.watch share links in HD MP4 or MP3.',
    placeholder: 'https://www.facebook.com/watch?v=... or https://fb.watch/...',
    highlights: [
      { label: 'Video Quality', value: 'Full HD 1080p · 720p · SD' },
      { label: 'Formats', value: 'MP4 · MP3 · M4A' },
      { label: 'Short Links', value: 'fb.watch supported' },
      { label: 'Audio Sync', value: 'FFmpeg DASH stream merge' },
    ],
    steps: [
      { title: 'Copy Facebook video link', body: 'Tap Share → Copy Link on any public Facebook Watch episode, Reel, or feed video.' },
      { title: 'Paste into AllVideoSaver', body: 'Paste the facebook.com or fb.watch URL above and click Fetch Video to inspect HD and SD streams.' },
      { title: 'Download your format', body: 'Choose 1080p/720p HD MP4, compact SD MP4, or MP3 audio and save directly to your device.' },
    ],
    urlExamples: [
      'facebook.com/watch?v=VIDEO_ID',
      'fb.watch/SHORT_CODE/',
      'facebook.com/reel/REEL_ID',
      'facebook.com/share/v/SHARE_ID/',
    ],
    faqs: [
      {
        q: 'Does AllVideoSaver support short fb.watch and mobile m.facebook.com URLs?',
        a: 'Yes. Short fb.watch links, share URLs, Facebook Reels, and mobile/desktop Watch links are all automatically recognized.',
      },
      {
        q: 'How are 1080p Facebook videos handled when video and audio are split?',
        a: 'Facebook serves many 1080p videos as separate DASH video and audio streams. AllVideoSaver merges them into a single standard MP4 file via FFmpeg.',
      },
      {
        q: 'Can I download videos from private Facebook groups?',
        a: 'Only publicly visible Facebook videos can be extracted directly without credentials.',
      },
    ],
  },
  '/tiktok-video-downloader': {
    headingPrefix: 'TikTok',
    headingGradient: 'No-Watermark Downloader.',
    tagline: 'Download public TikTok videos without watermark in crisp HD MP4 or save sounds as MP3.',
    placeholder: 'https://www.tiktok.com/@user/video/... or vm.tiktok.com/...',
    highlights: [
      { label: 'Watermark', value: 'Clean stream prioritized' },
      { label: 'Quality', value: 'Original HD 1080p / 720p' },
      { label: 'Short Links', value: 'vm.tiktok & vt.tiktok' },
      { label: 'Sound Saver', value: '320kbps MP3 / M4A' },
    ],
    steps: [
      { title: 'Copy the TikTok share link', body: 'Open the TikTok video, tap the Share arrow, and tap Copy Link (works on mobile and desktop).' },
      { title: 'Paste & auto-detect', body: 'Paste the full or shortened TikTok link above and click Fetch Video.' },
      { title: 'Pick No Watermark HD', body: 'Select the top No Watermark MP4 option — or switch to Audio Only to save the sound as MP3.' },
    ],
    urlExamples: [
      'tiktok.com/@username/video/ID',
      'vm.tiktok.com/SHORT_CODE/',
      'vt.tiktok.com/SHORT_CODE/',
      'm.tiktok.com/v/ID.html',
    ],
    faqs: [
      {
        q: 'How does watermark-free TikTok downloading work?',
        a: 'Whenever TikTok exposes a direct watermark-free playback stream, AllVideoSaver automatically ranks it first and labels it with a green No Watermark badge.',
      },
      {
        q: 'Do shortened vm.tiktok.com and vt.tiktok.com links work?',
        a: 'Yes. Mobile short links are supported and resolved directly on the backend.',
      },
      {
        q: 'Can I download TikTok sounds as MP3 ringtones or clips?',
        a: 'Yes. Switch to the Audio Only tab after fetching and choose 320kbps, 192kbps, or 128kbps MP3.',
      },
    ],
  },
  '/mp3-audio-converter': {
    headingPrefix: 'Video to',
    headingGradient: 'MP3 Converter.',
    tagline: 'Extract 320kbps MP3, 192kbps MP3, or untouched M4A & Opus audio from 4 platforms.',
    placeholder: 'Paste a YouTube, Instagram, Facebook, or TikTok link…',
    highlights: [
      { label: 'MP3 Bitrates', value: '320 · 192 · 128 kbps' },
      { label: 'Lossless Copy', value: 'Native M4A (AAC) & Opus' },
      { label: 'Converter', value: 'Server-side FFmpeg LAME' },
      { label: 'Filename', value: 'Custom rename before save' },
    ],
    steps: [
      { title: 'Copy any supported video URL', body: 'Grab a link from YouTube, YouTube Music, Instagram Reels, Facebook, or TikTok.' },
      { title: 'Auto-open Audio tab', body: 'Click Fetch Video — AllVideoSaver opens the Audio Only tab directly with MP3 and native tracks listed.' },
      { title: 'Pick bitrate & rename', body: 'Edit the track filename if you like, choose 320/192/128 kbps MP3 or M4A, and click Download.' },
    ],
    urlExamples: [
      'youtube.com/watch?v=VIDEO_ID',
      'music.youtube.com/watch?v=ID',
      'instagram.com/reel/CODE/',
      'tiktok.com/@user/video/ID',
    ],
    faqs: [
      {
        q: 'Should I choose MP3 or native M4A / Opus?',
        a: 'Choose MP3 for universal playback across phones, car stereos, and older software. Choose native M4A (AAC) or Opus for instant download with zero re-encoding and smaller file sizes.',
      },
      {
        q: 'Which MP3 bitrate is best?',
        a: '320kbps preserves maximum audio detail for music, 192kbps offers an ideal quality-to-size balance, and 128kbps is compact and crisp for spoken podcasts or lectures.',
      },
      {
        q: 'Can I still download the video if I change my mind?',
        a: 'Yes! Just switch from the Audio Only tab to the Video + Audio tab without re-fetching the link.',
      },
    ],
  },
};

export const SUPPORTED_MATRIX = [
  {
    platform: 'youtube',
    name: 'YouTube',
    path: '/youtube-video-downloader',
    domains: 'youtube.com, youtu.be, m.youtube.com, music.youtube.com',
    types: 'Standard Videos, Shorts, Music, Live VODs',
    qualities: 'Up to 4K (2160p) 60fps, 1440p, 1080p, 720p, 480p, 360p',
    codecs: 'H.264, VP9, AV1 · AAC, Opus, MP3',
  },
  {
    platform: 'instagram',
    name: 'Instagram',
    path: '/instagram-video-downloader',
    domains: 'instagram.com, m.instagram.com, instagr.am',
    types: 'Public Reels, Feed Videos, IGTV, Video Carousels',
    qualities: 'Original HD 1080p / 720p (9:16, 4:5, 1:1, 16:9)',
    codecs: 'H.264 / MP4 · AAC, MP3',
  },
  {
    platform: 'facebook',
    name: 'Facebook',
    path: '/facebook-video-downloader',
    domains: 'facebook.com, fb.watch, m.facebook.com, web.facebook.com',
    types: 'Facebook Watch, Public Reels, Feed Videos, Live VODs',
    qualities: 'Full HD 1080p, 720p HD, 480p / 360p SD',
    codecs: 'H.264 / MP4 · AAC, MP3',
  },
  {
    platform: 'tiktok',
    name: 'TikTok',
    path: '/tiktok-video-downloader',
    domains: 'tiktok.com, vm.tiktok.com, vt.tiktok.com, m.tiktok.com',
    types: 'Public Videos (No Watermark prioritized), Sounds',
    qualities: 'Original HD 1080p / 720p (H.264 / HEVC)',
    codecs: 'H.264, HEVC / MP4 · AAC, MP3',
  },
];

export const ALL_FAQS = [
  {
    category: 'General',
    q: 'Which social media platforms work on AllVideoSaver?',
    a: 'AllVideoSaver supports YouTube (Videos, Shorts, Music), Instagram (public Reels, Posts, IGTV), Facebook (Watch, Reels, fb.watch links), and TikTok (standard and vm/vt short share links).',
  },
  {
    category: 'General',
    q: 'Is AllVideoSaver free? Do I need to create an account?',
    a: 'Yes, AllVideoSaver is completely free to use with no account, no registration, no pop-up ads, and no browser extension required.',
  },
  {
    category: 'Quality & Formats',
    q: 'How does AllVideoSaver download 1080p, 1440p, and 4K videos with audio?',
    a: 'Platforms like YouTube and Facebook deliver 1080p and 4K video as separate adaptive streams without audio. AllVideoSaver uses yt-dlp and bundled FFmpeg on the server to fetch both tracks and merge them cleanly into a single playable MP4 without re-encoding video quality.',
  },
  {
    category: 'Quality & Formats',
    q: 'Are TikTok downloads watermark-free?',
    a: 'Whenever TikTok supplies a clean playback stream, AllVideoSaver puts the watermark-free HD stream at the top of the format list with a No Watermark badge.',
  },
  {
    category: 'Quality & Formats',
    q: 'Can I extract MP3 audio or save the original M4A/Opus track?',
    a: 'Yes. Switch to the Audio Only tab (or visit our MP3 Converter page) to choose 320kbps, 192kbps, or 128kbps MP3, or download the native M4A/Opus track directly with zero re-encoding.',
  },
  {
    category: 'Quality & Formats',
    q: 'Can I rename the file or download just the thumbnail cover?',
    a: 'Yes. Click the Filename button in the preview card before downloading to choose any custom name. Click the Cover button below the thumbnail to save the highest-resolution cover image.',
  },
  {
    category: 'Troubleshooting',
    q: 'Why does a link ask for sign-in or return a rate-limit error?',
    a: 'Social platforms sometimes challenge datacenter IP addresses or gate age-restricted/private posts. Running AllVideoSaver on your own computer works most reliably, and self-hosted setups can place a Netscape-format cookies.txt file inside server/cookies.txt for authorized access.',
  },
  {
    category: 'Troubleshooting',
    q: 'My download did not start automatically after reaching 100%.',
    a: 'Some mobile browsers or strict pop-up blockers block automatic download triggers. Simply click the green Save Again button inside the progress bar before leaving the page.',
  },
  {
    category: 'Privacy & Legal',
    q: 'Does AllVideoSaver store the videos I download?',
    a: 'No. Temporary files created while downloading or merging streams with FFmpeg are deleted automatically right after delivery (or within 10 minutes if abandoned). Your recent download history is stored solely inside your own browser’s localStorage.',
  },
  {
    category: 'Privacy & Legal',
    q: 'Is downloading videos from social media legal?',
    a: 'You should only download content that you created yourself, media distributed under Creative Commons or open licenses, or videos for which you have explicit permission from the copyright owner. Always follow applicable copyright laws and each platform’s Terms of Service.',
  },
];

export const LEGAL_DOCS = {
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How AllVideoSaver handles data, temporary processing files, and your browser storage.',
    sections: [
      {
        id: 'overview',
        heading: '1. Overview',
        paragraphs: [
          'AllVideoSaver is designed as a privacy-first online media utility. You can inspect video metadata and download permitted media without creating an account, providing an email address, or installing tracking software.',
          'This Privacy Policy describes the minimal information processed when you use our website, backend API, or contact form.',
        ],
      },
      {
        id: 'data-we-process',
        heading: '2. Information We Process',
        paragraphs: [
          'Submitted Media URLs: When you paste a URL to fetch metadata or download a stream, that URL is sent to our backend strictly to retrieve publicly available metadata and stream the selected format back to you. We do not build user profiles or sell URL histories.',
          'Temporary Media Files: Merging high-resolution video and audio (such as 1080p/4K MP4) or transcoding MP3 audio requires creating a temporary file on the server’s temp directory. Files are automatically purged shortly after download completes (within 90 seconds) or after a maximum 10-minute expiration window.',
          'IP-Based Rate Limiting: To protect service availability and prevent abuse, our server keeps temporary, in-memory request timestamps per IP address. These counters expire automatically within minutes and are not written to persistent analytics databases.',
          'Contact Form Submissions: If you voluntarily submit a message via the Contact page, we collect the name, email address, topic, and message you provide solely to respond to your inquiry.',
        ],
      },
      {
        id: 'local-storage',
        heading: '3. Local Browser Storage & Cookies',
        paragraphs: [
          'AllVideoSaver uses your browser’s localStorage (not third-party advertising trackers) strictly for two user preferences: your Dark/Light theme choice (allvideosaver_theme_v1) and your optional local download history (allvideosaver_history_v1).',
          'You can erase your local history at any time with a single click using the Clear button inside the History panel, or via your browser settings.',
        ],
      },
      {
        id: 'third-party',
        heading: '4. Third-Party Platforms & Fonts',
        paragraphs: [
          'When fetching metadata or proxying thumbnails, our backend communicates with the third-party platform whose link you supplied (YouTube, Instagram, Facebook, or TikTok). Our interface also loads web typography (Plus Jakarta Sans and JetBrains Mono) from Google Fonts if available.',
          'We are not responsible for the privacy practices of external platforms you link to or visit.',
        ],
      },
      {
        id: 'security',
        heading: '5. Security Measures',
        paragraphs: [
          'We enforce strict domain allowlists, SSRF network guards, safe process spawning without shell interpolation, filename sanitization, request size caps, and automatic deletion of temporary job directories.',
        ],
      },
      {
        id: 'rights',
        heading: '6. Your Rights & Contact',
        paragraphs: [
          'Depending on your jurisdiction (including GDPR, CCPA/CPRA, and India’s DPDP Act), you may request access to or deletion of any contact form message you submitted to us. Reach out via our Contact page with your ticket ID or email address.',
        ],
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    subtitle: 'Rules and responsibilities governing use of the AllVideoSaver web application.',
    sections: [
      {
        id: 'acceptance',
        heading: '1. Acceptance of Terms',
        paragraphs: [
          'By accessing or using AllVideoSaver, you agree to be bound by these Terms of Service and our Privacy Policy. If you do not agree with these terms, please discontinue using the service.',
        ],
      },
      {
        id: 'permitted-use',
        heading: '2. Permitted & Authorized Use Only',
        paragraphs: [
          'AllVideoSaver is a general-purpose technical utility provided solely for personal, educational, archival, and non-commercial use with media you have the legal right to download — including your own uploaded videos, Creative Commons / open-license works, public domain material, or content used with explicit authorization from the copyright holder.',
          'You are solely responsible for ensuring that every download complies with applicable local and international copyright laws and the Terms of Service of the source platform.',
        ],
      },
      {
        id: 'prohibited',
        heading: '3. Prohibited Conduct',
        paragraphs: [
          'You agree not to use AllVideoSaver to infringe third-party intellectual property rights, distribute pirated content, bypass technological protection measures unlawfully, scrape platforms at automated scale, abuse rate limits, attempt SSRF/injection attacks, or disrupt server infrastructure.',
        ],
      },
      {
        id: 'trademarks',
        heading: '4. Independent Utility & Trademarks',
        paragraphs: [
          'AllVideoSaver is an independent web tool and is not affiliated with, endorsed by, sponsored by, or officially connected to YouTube (Google LLC), Instagram or Facebook (Meta Platforms, Inc.), or TikTok (ByteDance Ltd.). All trademarks, logos, and brand names belong to their respective owners and are used purely to identify supported input link formats.',
        ],
      },
      {
        id: 'warranty',
        heading: '5. Disclaimer of Warranties & Liability',
        paragraphs: [
          'AllVideoSaver is provided on an "AS IS" and "AS AVAILABLE" basis without warranties of any kind. Because external platforms frequently update their streaming formats and access restrictions, we do not guarantee uninterrupted compatibility with every link.',
          'To the maximum extent permitted by law, AllVideoSaver and its operators shall not be liable for any indirect, incidental, special, or consequential damages arising from your use or inability to use the service.',
        ],
      },
      {
        id: 'changes',
        heading: '6. Changes to Terms',
        paragraphs: [
          'We may update these Terms from time to time to reflect operational, legal, or technical changes. Continued use after an update constitutes acceptance of the revised Terms.',
        ],
      },
    ],
  },
  dmca: {
    title: 'DMCA & Copyright Policy',
    subtitle: 'Intellectual property compliance and notice procedures.',
    sections: [
      {
        id: 'no-hosting',
        heading: '1. Zero Content Hosting',
        paragraphs: [
          'AllVideoSaver does not host, index, catalog, search, or permanently store any copyrighted video or audio files on its servers. Our software operates solely as a transient, user-initiated technical conduit that fetches publicly reachable URLs supplied directly by the user.',
          'Any temporary file required during stream remuxing or audio conversion is immediately deleted after transfer or upon short-lived expiration. Because source files remain hosted by third-party platforms, removing infringing media permanently requires submitting a takedown notice directly to the hosting platform (YouTube, Instagram, Facebook, or TikTok).',
        ],
      },
      {
        id: 'respect',
        heading: '2. Respect for Creators & Rights Holders',
        paragraphs: [
          'We respect the rights of creators, artists, studios, and publishers under the Digital Millennium Copyright Act (17 U.S.C. § 512) and equivalent international copyright frameworks. Upon receiving a valid, good-faith notice regarding specific URLs, channels, or abuse patterns, we promptly review and can restrict specific URLs or domains from being processed through our hosted instance.',
        ],
      },
      {
        id: 'notice',
        heading: '3. Submitting a Copyright Notice',
        paragraphs: [
          'To submit a formal copyright or DMCA inquiry, please use our Contact page (select topic: "DMCA / Copyright") and include:',
          '• Identification of the copyrighted work claimed to be infringed (or representative list).',
          '• The specific URL(s) or channel identifier(s) at issue so we can evaluate blocking requests.',
          '• Your full legal name, organization (if applicable), email address, and telephone number.',
          '• A good-faith statement that the disputed use is not authorized by the copyright owner, its agent, or the law.',
          '• A statement made under penalty of perjury that the information in your notice is accurate and that you are the copyright owner or authorized to act on the owner’s behalf.',
        ],
      },
      {
        id: 'platform-links',
        heading: '4. Official Platform Takedown Portals',
        paragraphs: [
          'For permanent removal from the internet, please contact the original hosting provider directly: YouTube Copyright Removal Center, Meta Intellectual Property Reporting (Instagram & Facebook), or TikTok Intellectual Property Policy portal.',
        ],
      },
    ],
  },
};
