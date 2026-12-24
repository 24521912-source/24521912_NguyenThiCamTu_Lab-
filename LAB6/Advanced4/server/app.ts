import { fileURLToPath } from 'node:url';
import express from 'express';
import { authenticate, currentUser } from './auth.ts';
import type { Config } from './config.ts';
import { errorHandler, notFound } from './errors.ts';
import { mediaRoutes } from './media/routes.ts';
import { MediaStore } from './media/store.ts';
import { corsPolicy, securityHeaders } from './security.ts';
import { streamHandler } from './stream.ts';

/** Created by `npm run build`. */
const WEB_DIR = fileURLToPath(new URL('../dist', import.meta.url));

export function createApp(config: Config) {
  const app = express();
  app.use(securityHeaders(config.hstsMode));

  const api = express.Router();
  // Preflight requests carry no token, so CORS comes before authentication.
  api.use(...corsPolicy(config));
  api.use(authenticate(config.users));
  api.get('/me', (_req, res) => {
    res.json(currentUser(res));
  });
  api.use('/media', mediaRoutes(new MediaStore(config.mediaDir)));
  api.get('/stream', streamHandler);
  app.use('/api', api);

  app.use(express.static(WEB_DIR));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
