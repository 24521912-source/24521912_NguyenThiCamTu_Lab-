import express from 'express';
import type { ErrorRequestHandler } from 'express';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  // Only small JSON metadata is accepted; media binaries go directly to object storage.
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
    void next;
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  };
  app.use(errorHandler);

  return app;
}
