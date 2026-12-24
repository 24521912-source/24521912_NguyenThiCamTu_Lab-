import { Router } from 'express';

import { listPosts } from '../controllers/posts.js';

export function createPostsRouter(): Router {
  const router = Router();
  router.get('/', listPosts);
  return router;
}
