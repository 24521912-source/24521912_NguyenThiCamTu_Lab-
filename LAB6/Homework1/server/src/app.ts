import cors from 'cors';
import express from 'express';

import { errorHandler, HttpError } from './middleware/errors.js';
import type { TokenVerifier } from './middleware/requireAuth.js';
import { createMediaRouter } from './routes/media.js';
import { createPostsRouter } from './routes/posts.js';
import type { MediaService } from './services/media.js';
import type { PublishPost } from './services/realtime.js';

export interface AppDeps {
  clientOrigin: string;
  verifyToken: TokenVerifier;
  /** null when the storage provider is not configured. */
  media: MediaService | null;
  /** null when Pusher is not configured. */
  publishPost: PublishPost | null;
}

export function createApp({ clientOrigin, verifyToken, media, publishPost }: AppDeps) {
  const app = express();

  app.disable('x-powered-by');
  app.use(cors({ origin: clientOrigin }));
  // JSON metadata only; there is no route that accepts image bytes.
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/v2/media', createMediaRouter(verifyToken, media));
  app.use('/api/v2/posts', createPostsRouter(verifyToken, media, publishPost));

  app.use(() => {
    throw new HttpError(404, 'Not found');
  });
  app.use(errorHandler);

  return app;
}
