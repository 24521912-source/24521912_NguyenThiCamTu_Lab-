import { createPostRequestSchema, moderatePostRequestSchema, postSchema } from '@s3t/contracts';
import { Router } from 'express';
import { isValidObjectId } from 'mongoose';

import { getUser } from '../auth.ts';
import type { Guards } from '../auth.ts';
import { createOnce } from '../createOnce.ts';
import { HttpError, parseInput } from '../errors.ts';
import { resolveOwnedMedia } from '../media.ts';
import type { MediaService } from '../media.ts';
import { DossierModel, PostModel, toDto } from '../models.ts';
import { requireMedia } from './media.ts';

function parsePostId(id: unknown): string {
  if (typeof id !== 'string' || !isValidObjectId(id)) throw new HttpError(404, 'This post does not exist');
  return id;
}

export function createPostsRouter({ requireUser, requireModerator }: Guards, media: MediaService | null): Router {
  const router = Router();

  /** The body carries text and an asset ID; author, URL and timestamps are decided here. */
  router.post('/', requireUser, async (req, res) => {
    const { clientRequestId, ...payload } = parseInput(createPostRequestSchema, req.body);
    const storage = requireMedia(media);
    const user = getUser(res);

    const { record, created } = await createOnce(PostModel, { authorUid: user.uid, clientRequestId }, payload, async () => {
      if (payload.dossierId && !(await DossierModel.exists({ _id: payload.dossierId }))) {
        throw new HttpError(400, 'The selected dossier does not exist');
      }
      return { authorName: user.name, imageUrl: await resolveOwnedMedia(storage, payload.publicId, user.uid, 'image') };
    });
    res.status(created ? 201 : 200).json(toDto(postSchema, record));
  });

  router.patch('/:id', ...requireModerator, async (req, res) => {
    const { verification } = parseInput(moderatePostRequestSchema, req.body);
    const post = await PostModel.findByIdAndUpdate(
      parsePostId(req.params.id),
      { $set: { verification }, $inc: { version: 1 } },
      { returnDocument: 'after' },
    ).lean();
    if (!post) throw new HttpError(404, 'This post does not exist');
    res.json(toDto(postSchema, post));
  });

  router.delete('/:id', requireUser, async (req, res) => {
    const user = getUser(res);
    const post = await PostModel.findById(parsePostId(req.params.id)).lean();
    if (!post) throw new HttpError(404, 'This post does not exist');
    if (post.authorUid !== user.uid && user.role !== 'moderator') throw new HttpError(403, 'Only the author can delete this post');

    await PostModel.deleteOne({ _id: post._id });
    // Not awaited: the post is gone even if the provider keeps the file.
    if (post.publicId) {
      void media?.removeAsset(post.publicId, 'image').catch(() => console.error('An asset of a deleted post was not removed.'));
    }
    res.status(204).end();
  });

  return router;
}
