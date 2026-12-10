export const READ_RATE_LIMIT = 100;
export const READ_RATE_WINDOW_MS = 60_000;

export function createReadRateLimiter({
  limit = READ_RATE_LIMIT,
  windowMs = READ_RATE_WINDOW_MS,
  now = Date.now,
} = {}) {
  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw new TypeError(
      'Rate limit must be a positive integer.',
    );
  }

  if (!Number.isSafeInteger(windowMs) || windowMs < 1) {
    throw new TypeError(
      'Rate limit window must be a positive integer.',
    );
  }

  if (typeof now !== 'function') {
    throw new TypeError('Clock must be a function.');
  }

  const clients = new Map();

  return function readRateLimiter(
    request,
    response,
    next,
  ) {
    const currentTime = now();

    const clientId =
      request.ip ??
      request.socket.remoteAddress ??
      'unknown';

    for (const [key, value] of clients) {
      if (currentTime >= value.resetAt) {
        clients.delete(key);
      }
    }

    let bucket = clients.get(clientId);

    if (!bucket) {
      bucket = {
        count: 0,
        resetAt: currentTime + windowMs,
      };

      clients.set(clientId, bucket);
    }

    const retryAfterSeconds = Math.max(
      1,
      Math.ceil(
        (bucket.resetAt - currentTime) / 1000,
      ),
    );

    response.setHeader(
      'X-RateLimit-Limit',
      String(limit),
    );

    response.setHeader(
      'X-RateLimit-Reset',
      String(Math.ceil(bucket.resetAt / 1000)),
    );

    if (bucket.count >= limit) {
      response.setHeader(
        'X-RateLimit-Remaining',
        '0',
      );

      response.setHeader(
        'Retry-After',
        String(retryAfterSeconds),
      );

      return response.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Read request limit exceeded.',
          retryAfterSeconds,
        },
      });
    }

    bucket.count += 1;

    response.setHeader(
      'X-RateLimit-Remaining',
      String(limit - bucket.count),
    );

    return next();
  };
}