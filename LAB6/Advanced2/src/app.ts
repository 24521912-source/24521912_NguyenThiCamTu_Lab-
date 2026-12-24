import express from 'express';

import { errorHandler, HttpError } from './http/errors.ts';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(() => {
    throw new HttpError(404, 'not_found', 'Not found.');
  });
  app.use(errorHandler);

  return app;
}
