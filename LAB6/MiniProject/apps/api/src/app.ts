import { meSchema } from '@s3t/contracts';
import cors from 'cors';
import express from 'express';

import { createGuards, getUser } from './auth.ts';
import type { TokenVerifier } from './auth.ts';
import { errorHandler, HttpError } from './errors.ts';
import { createPostsRouter } from './routes/posts.ts';
import { createSnapshotRouter } from './routes/snapshot.ts';

export interface AppDeps {
  clientOrigin: string;
  verifyToken: TokenVerifier;
  moderatorUids: ReadonlySet<string>;
}

export function createApp({ clientOrigin, verifyToken, moderatorUids }: AppDeps) {
  const app = express();
  const guards = createGuards(verifyToken, moderatorUids);

  app.disable('x-powered-by');
  app.use(cors({ origin: clientOrigin }));
  // JSON metadata only; there is no route that accepts media bytes.
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => void res.json({ status: 'ok' }));
  app.get('/api/v2/me', guards.requireUser, (_req, res) => void res.json(meSchema.parse(getUser(res))));
  app.use('/api/v2', createSnapshotRouter());
  app.use('/api/v2/posts', createPostsRouter(guards));

  app.use(() => {
    throw new HttpError(404, 'Not found');
  });
  app.use(errorHandler);

  return app;
}
