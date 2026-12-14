import express from 'express';

import { errorHandler, HttpError } from './middleware/errors.js';
import { createAvatarRouter } from './routes/avatar.js';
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
  // Multer is mounted on this single route only, never globally.
  app.use('/api/v2/users/me/avatar', createAvatarRouter(deps));

  app.use('/api', () => {
    throw new HttpError(404, 'Not found');
  });

  // Four-argument error middleware must be registered after every route.
  app.use(errorHandler);

  return app;
}
