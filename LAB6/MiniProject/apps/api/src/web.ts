import path from 'node:path';

import express from 'express';
import type { RequestHandler } from 'express';

/** Applies to every response. Framing is refused because a hidden frame could trick a user into approving a tool. */
export const securityHeaders: RequestHandler = (_req, res, next) => {
  res.set({
    'Content-Security-Policy': "frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Content-Type-Options': 'nosniff',
  });
  next();
};

/** Serves the built web app and answers every page address with its index file, so a reload of a route works. */
export function serveWeb(root: string): RequestHandler[] {
  const index: RequestHandler = (req, res, next) => {
    // A missing file must stay a 404. Page addresses have no extension.
    if (!['GET', 'HEAD'].includes(req.method) || req.path.startsWith('/api/') || path.extname(req.path)) return next();
    res.set('Cache-Control', 'no-cache').sendFile(path.join(root, 'index.html'));
  };
  // Vite puts a content hash into the file names of this folder.
  const assets = path.join(root, 'assets') + path.sep;
  const files = express.static(root, {
    index: false,
    setHeaders: (res, file) => void (file.startsWith(assets) && res.set('Cache-Control', 'public, max-age=31536000, immutable')),
  });
  return [files, index];
}
