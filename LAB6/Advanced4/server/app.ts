import express from 'express';
import { authenticate, currentUser, requireRole } from './auth.ts';
import type { Config } from './config.ts';
import { errorHandler, notFound } from './errors.ts';
import { MediaStore } from './media/store.ts';
import { uploadHandlers } from './media/upload.ts';

export function createApp(config: Config) {
  const app = express();
  app.disable('x-powered-by');
  const store = new MediaStore(config.mediaDir);

  const api = express.Router();
  api.use(authenticate(config.users));
  api.get('/me', (_req, res) => {
    res.json(currentUser(res));
  });
  api.post('/media', requireRole('editor'), ...uploadHandlers(store));
  app.use('/api', api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
