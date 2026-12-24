import { Router } from 'express';

import { signMedia } from '../controllers/media.js';
import { requireAuth } from '../middleware/requireAuth.js';
import type { TokenVerifier } from '../middleware/requireAuth.js';
import type { MediaService } from '../services/media.js';

export function createMediaRouter(verifyToken: TokenVerifier, media: MediaService | null): Router {
  const router = Router();
  router.post('/sign', requireAuth(verifyToken), signMedia(media));
  return router;
}
