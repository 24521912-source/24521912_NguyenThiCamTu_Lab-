import { meSchema } from '@s3t/contracts';
import compression from 'compression';
import cors from 'cors';
import express from 'express';

import { createGuards, getUser } from './auth.ts';
import type { TokenVerifier } from './auth.ts';
import { errorHandler, HttpError } from './errors.ts';
import type { MediaService } from './media.ts';
import { createMediaRouter } from './routes/media.ts';
import { createPetitionRouter } from './routes/petition.ts';
import { createPostsRouter } from './routes/posts.ts';
import { createReactionsRouter } from './routes/reactions.ts';
import { createReelsRouter } from './routes/reels.ts';
import { createSnapshotRouter } from './routes/snapshot.ts';
import { securityHeaders, serveWeb } from './web.ts';

export interface AppDeps {
  clientOrigin: string;
  verifyToken: TokenVerifier;
  moderatorUids: ReadonlySet<string>;
  /** null when the storage provider is not configured. */
  media: MediaService | null;
  /** Folder of the built web app, or null when another server delivers it. */
  webRoot?: string | null;
}

export function createApp({ clientOrigin, verifyToken, moderatorUids, media, webRoot }: AppDeps) {
  const app = express();
  const guards = createGuards(verifyToken, moderatorUids);

  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use(compression());
  app.use(cors({ origin: clientOrigin }));
  // JSON metadata only; there is no route that accepts media bytes.
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => void res.json({ status: 'ok' }));
  app.get('/api/v2/me', guards.requireUser, (_req, res) => void res.json(meSchema.parse(getUser(res))));
  app.use('/api/v2', createSnapshotRouter());
  app.use('/api/v2/media', createMediaRouter(guards, media));
  app.use('/api/v2/petition', createPetitionRouter(guards));
  app.use('/api/v2/posts', createPostsRouter(guards, media));
  app.use('/api/v2/reactions', createReactionsRouter(guards));
  app.use('/api/v2/reels', createReelsRouter(guards, media));

  if (webRoot) app.use(serveWeb(webRoot));

  app.use(() => {
    throw new HttpError(404, 'Not found');
  });
  app.use(errorHandler);

  return app;
}
