/**
 * Lightweight sliding-window in-memory IP rate limiter.
 */
export function createRateLimiter({ windowMs = 60_000, max = 30, message = 'Too many requests. Please try again shortly.' } = {}) {
  const buckets = new Map();

  // Periodic cleanup to avoid unbounded memory growth
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, timestamps] of buckets.entries()) {
      const fresh = timestamps.filter((t) => now - t < windowMs);
      if (fresh.length === 0) buckets.delete(key);
      else buckets.set(key, fresh);
    }
  }, Math.max(windowMs, 30_000));
  cleanupTimer.unref?.();

  return function rateLimitMiddleware(req, res, next) {
    const ip =
      (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() ||
      req.socket?.remoteAddress ||
      'unknown';

    const now = Date.now();
    const existing = buckets.get(ip) || [];
    const fresh = existing.filter((t) => now - t < windowMs);

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - fresh.length - 1)));

    if (fresh.length >= max) {
      const retryAfter = Math.ceil((windowMs - (now - fresh[0])) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retryAfter)));
      return res.status(429).json({
        error: message,
        code: 'RATE_LIMITED',
        retryAfter,
      });
    }

    fresh.push(now);
    buckets.set(ip, fresh);
    next();
  };
}
