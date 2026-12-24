import cors from 'cors';
import type { RequestHandler } from 'express';
import helmet from 'helmet';
import type { Config } from './config.ts';
import { HttpError } from './errors.ts';

const DAY = 24 * 60 * 60;

const HSTS = {
  off: false,
  basic: { maxAge: 365 * DAY, includeSubDomains: false },
  // Affects every subdomain and is slow to undo. See docs/SECURITY.md.
  preload: { maxAge: 2 * 365 * DAY, includeSubDomains: true, preload: true },
} as const;

export const securityHeaders = (hstsMode: Config['hstsMode']) =>
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        'default-src': ["'none'"],
        'script-src': ["'self'"],
        'style-src': ["'self'"],
        // blob: shows media that was fetched with the access token.
        'img-src': ["'self'", 'blob:'],
        'connect-src': ["'self'"],
        // Forms are handled by scripts, so a native submit could only leak a token into a URL.
        'form-action': ["'none'"],
        'base-uri': ["'none'"],
        'frame-ancestors': ["'none'"],
      },
    },
    strictTransportSecurity: HSTS[hstsMode],
    xFrameOptions: { action: 'deny' },
  });

/**
 * Requests without an Origin header (same-origin GET, curl) pass, because CORS is not
 * authentication. A listed origin gets CORS headers, and any other origin is refused.
 */
export function corsPolicy(config: Pick<Config, 'publicOrigin' | 'corsOrigins'>): RequestHandler[] {
  const allowed = [config.publicOrigin, ...config.corsOrigins];
  return [
    (req, _res, next) => {
      const origin = req.get('origin');
      if (origin !== undefined && !allowed.includes(origin)) throw new HttpError(403, 'This origin is not allowed');
      next();
    },
    cors({ origin: allowed, methods: ['GET', 'POST'], allowedHeaders: ['Authorization', 'Content-Type'], maxAge: 600 }),
  ];
}
