import express from 'express';
import type { ErrorRequestHandler } from 'express';

import { createMediaRouter } from './routes/media.js';
import { createPostsRouter } from './routes/posts.js';
import type { MediaRouterDeps } from './routes/media.js';

export type AppDeps = MediaRouterDeps;

export function createApp(deps: AppDeps) {
  const app = express();

  app.disable('x-powered-by');
  // Only small JSON metadata is accepted; media binaries go directly to object storage.
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/v2/media', createMediaRouter(deps));
  app.use('/api/v2/posts', createPostsRouter(deps));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, next) => {
    void next;
    const status = (err as { status?: unknown } | null)?.status;

    // body-parser errors (malformed JSON, oversized body) carry a 4xx status.
    if (typeof status === 'number' && status >= 400 && status < 500) {
      res.status(status).json({ error: 'Invalid request body' });
      return;
    }

    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  };
  app.use(errorHandler);

  return app;
}
