import express from 'express';

import { authenticate } from './auth/authenticate.ts';
import type { TokenVerifier } from './auth/tokenVerifier.ts';
import type { PrismaClient } from './generated/prisma/client.ts';
import { errorHandler, HttpError } from './http/errors.ts';
import type { FeedPublisher } from './realtime/publisher.ts';
import { createAdminRouter } from './routes/admin.ts';
import { createContentRouter } from './routes/content.ts';
import { createFeedRouter } from './routes/feed.ts';
import type { ClientConfig } from './routes/feed.ts';
import { createMeRouter } from './routes/me.ts';
import { createModerationRouter } from './routes/moderation.ts';
import { createRealtimeRouter } from './routes/realtime.ts';

export interface AppDeps {
  prisma: PrismaClient;
  /** server.ts always passes the Firebase verifier. No setting can replace it. */
  verifyToken: TokenVerifier;
  /** null when no realtime provider is configured. */
  publisher: FeedPublisher | null;
  clientConfig: ClientConfig;
}

export function createApp({ prisma, verifyToken, publisher, clientConfig }: AppDeps) {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/config', (_req, res) => {
    res.json(clientConfig);
  });

  // The page and its only library, from the same origin as the API.
  app.use(express.static('public'));
  app.use('/vendor/pusher.min.js', express.static('node_modules/pusher-js/dist/web/pusher.min.js'));

  // Every API route below needs a verified identity.
  app.use('/api', authenticate(verifyToken, prisma));
  app.use('/api/me', createMeRouter());
  app.use('/api/feed', createFeedRouter());
  app.use('/api/admin', createAdminRouter(prisma));
  app.use('/api/content', createContentRouter());
  app.use('/api/moderation', createModerationRouter(prisma));
  app.use('/api/realtime', createRealtimeRouter(publisher));

  app.use(() => {
    throw new HttpError(404, 'not_found', 'Not found.');
  });
  app.use(errorHandler);

  return app;
}
