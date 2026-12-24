import { Router } from 'express';

import { createPost, listPosts } from '../controllers/posts.js';
import { requireAuth } from '../middleware/requireAuth.js';
import type { TokenVerifier } from '../middleware/requireAuth.js';
import type { MediaService } from '../services/media.js';
import type { PublishPost } from '../services/realtime.js';

export function createPostsRouter(
  verifyToken: TokenVerifier,
  media: MediaService | null,
  publishPost: PublishPost | null,
): Router {
  const router = Router();
  router.get('/', listPosts);
  router.post('/', requireAuth(verifyToken), createPost(media, publishPost));
  return router;
}
