import { Router } from 'express';

import { authorize } from '../auth/authorize.ts';
import { listFeed } from '../content/contentRepository.ts';

/** Everything the browser may know. All values are public identifiers, never secrets. */
export interface ClientConfig {
  signInUrl: string;
  pusher: { key: string; cluster: string } | null;
}

export function createFeedRouter(): Router {
  const router = Router();

  router.get('/', authorize('feed:read'), async (_req, res) => {
    res.json(await listFeed());
  });

  return router;
}
