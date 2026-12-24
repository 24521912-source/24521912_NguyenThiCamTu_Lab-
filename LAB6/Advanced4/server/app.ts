import express from 'express';
import { authenticate, currentUser } from './auth.ts';
import type { Config } from './config.ts';
import { errorHandler, notFound } from './errors.ts';

export function createApp(config: Config) {
  const app = express();
  app.disable('x-powered-by');

  const api = express.Router();
  api.use(authenticate(config.users));
  api.get('/me', (_req, res) => {
    res.json(currentUser(res));
  });
  app.use('/api', api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
