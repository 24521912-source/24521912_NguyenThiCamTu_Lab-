import { moderatePostRequestSchema, postSchema } from '@s3t/contracts';
import { Router } from 'express';
import { isValidObjectId } from 'mongoose';

import type { Guards } from '../auth.ts';
import { HttpError, parseInput } from '../errors.ts';
import { PostModel, toDto } from '../models.ts';

export function createPostsRouter({ requireModerator }: Guards): Router {
  const router = Router();

  router.patch('/:id', ...requireModerator, async (req, res) => {
    const { verification } = parseInput(moderatePostRequestSchema, req.body);
    const id = String(req.params.id);
    const post =
      isValidObjectId(id) &&
      (await PostModel.findByIdAndUpdate(id, { $set: { verification }, $inc: { version: 1 } }, { returnDocument: 'after' }).lean());
    if (!post) throw new HttpError(404, 'This post does not exist');
    res.json(toDto(postSchema, post));
  });

  return router;
}
