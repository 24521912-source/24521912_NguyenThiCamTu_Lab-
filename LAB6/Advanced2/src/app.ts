import express from 'express';

import { authenticate } from './auth/authenticate.ts';
import type { TokenVerifier } from './auth/tokenVerifier.ts';
import type { PrismaClient } from './generated/prisma/client.ts';
import { errorHandler, HttpError } from './http/errors.ts';
import { createAdminRouter } from './routes/admin.ts';
import { createContentRouter } from './routes/content.ts';
import { createMeRouter } from './routes/me.ts';
import { createModerationRouter } from './routes/moderation.ts';

export interface AppDeps {
  prisma: PrismaClient;
  /** server.ts always passes the Firebase verifier. No setting can replace it. */
  verifyToken: TokenVerifier;
}

export function createApp({ prisma, verifyToken }: AppDeps) {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Every API route below needs a verified identity.
  app.use('/api', authenticate(verifyToken, prisma));
  app.use('/api/me', createMeRouter());
  app.use('/api/admin', createAdminRouter(prisma));
  app.use('/api/content', createContentRouter());
  app.use('/api/moderation', createModerationRouter(prisma));

  app.use(() => {
    throw new HttpError(404, 'not_found', 'Not found.');
  });
  app.use(errorHandler);

  return app;
}
