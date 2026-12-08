/**
 * Safe CDN-whitelisted thumbnail proxy so CORS-restricted Instagram/TikTok/Facebook
 * cover images display crisply and can be saved as HD files.
 */
import { buildContentDisposition, isAllowedThumbnailUrl, sanitizeFilename } from './platforms.js';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export async function handleThumbnailProxy(req, res) {
  const targetUrl = String(req.query.url || '').trim();
  const isDownload = req.query.download === '1';
  const customName = sanitizeFilename(String(req.query.name || 'thumbnail'), 'thumbnail');

  if (!isAllowedThumbnailUrl(targetUrl)) {
    return res.status(400).json({ error: 'Invalid or disallowed thumbnail URL.' });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(targetUrl, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
    });

    clearTimeout(timeout);

    // Re-validate final URL after redirects against SSRF
    if (response.url && !isAllowedThumbnailUrl(response.url)) {
      return res.status(403).json({ error: 'Redirect to disallowed host blocked.' });
    }

    if (!response.ok) {
      return res.status(502).json({ error: 'Failed to fetch remote thumbnail.' });
    }

    const contentType = response.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return res.status(415).json({ error: 'Remote resource is not an image.' });
    }

    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > MAX_BYTES) {
      return res.status(413).json({ error: 'Thumbnail exceeds maximum allowed size.' });
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_BYTES) {
      return res.status(413).json({ error: 'Thumbnail exceeds maximum allowed size.' });
    }

    const ext = contentType.includes('webp')
      ? 'webp'
      : contentType.includes('png')
        ? 'png'
        : 'jpg';

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', String(arrayBuffer.byteLength));
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (isDownload) {
      res.setHeader('Content-Disposition', buildContentDisposition(`${customName}.${ext}`));
    }

    return res.send(Buffer.from(arrayBuffer));
  } catch (err) {
    clearTimeout(timeout);
    if (err?.name === 'AbortError') {
      return res.status(504).json({ error: 'Thumbnail request timed out.' });
    }
    return res.status(502).json({ error: 'Unable to load thumbnail.' });
  }
}
