import express from 'express';

import type { TokenVerifier } from './auth/auth.types.ts';
import { requireAuth } from './auth/requireAuth.ts';
import { errorHandler, HttpError } from './errors.ts';
import { createPostsRouter } from './routes/posts.ts';
import { createRealtimeRouter } from './routes/realtime.ts';
import type { RealtimeGateway } from './services/realtime.publisher.ts';

export interface AppDeps {
  verifyToken: TokenVerifier;
  /** null when no realtime provider is configured. */
  realtime: RealtimeGateway | null;
}

export function createApp({ verifyToken, realtime }: AppDeps) {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/posts', requireAuth(verifyToken), createPostsRouter(realtime));
  app.use('/api/realtime', requireAuth(verifyToken), createRealtimeRouter(realtime));

  // The built client, served from the same origin as the API. Absent during development.
  app.use(express.static('dist/client'));
  app.use(() => {
    throw new HttpError(404, 'not_found', 'Not found.');
  });
  app.use(errorHandler);

  return app;
}
