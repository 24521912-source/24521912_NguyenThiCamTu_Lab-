import { Router } from 'express';

import { CreatePostRequestSchema } from '../../shared/post.schema.ts';
import { getUser } from '../auth/requireAuth.ts';
import { parseInput } from '../errors.ts';
import { createPost, listPosts } from '../services/post.service.ts';
import { announceInserted } from '../services/realtime.publisher.ts';
import type { RealtimeGateway } from '../services/realtime.publisher.ts';

/** Mount behind requireAuth. */
export function createPostsRouter(realtime: RealtimeGateway | null): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    res.json(await listPosts(getUser(res).uid));
  });

  router.post('/', async (req, res) => {
    const request = parseInput(CreatePostRequestSchema, req.body);
    const { post, created } = await createPost(getUser(res), request);

    // Only the request that stored the post announces it. Not awaited: a slow provider
    // must not delay the response.
    if (created && realtime) void announceInserted(realtime, post);
    res.status(created ? 201 : 200).json(post);
  });

  return router;
}
