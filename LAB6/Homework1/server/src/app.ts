import cors from 'cors';
import express from 'express';

import { errorHandler, HttpError } from './middleware/errors.js';
import { createPostsRouter } from './routes/posts.js';

export interface AppDeps {
  clientOrigin: string;
}

export function createApp({ clientOrigin }: AppDeps) {
  const app = express();

  app.disable('x-powered-by');
  app.use(cors({ origin: clientOrigin }));
  // JSON metadata only; there is no route that accepts image bytes.
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/v2/posts', createPostsRouter());

  app.use(() => {
    throw new HttpError(404, 'Not found');
  });
  app.use(errorHandler);

  return app;
}
