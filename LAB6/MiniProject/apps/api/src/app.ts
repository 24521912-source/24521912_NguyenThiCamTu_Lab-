import cors from 'cors';
import express from 'express';

export interface AppDeps {
  clientOrigin: string;
}

export function createApp({ clientOrigin }: AppDeps) {
  const app = express();

  app.disable('x-powered-by');
  app.use(cors({ origin: clientOrigin }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  return app;
}
