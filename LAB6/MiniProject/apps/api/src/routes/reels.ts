import { createReelRequestSchema, reelSchema } from '@s3t/contracts';
import { Router } from 'express';

import { getUser } from '../auth.ts';
import type { Guards } from '../auth.ts';
import { createOnce } from '../createOnce.ts';
import { parseInput } from '../errors.ts';
import { resolveOwnedMedia } from '../media.ts';
import type { MediaService } from '../media.ts';
import { ReelModel, toDto } from '../models.ts';
import { requireMedia } from './media.ts';

export function createReelsRouter({ requireUser }: Guards, media: MediaService | null): Router {
  const router = Router();

  router.post('/', requireUser, async (req, res) => {
    const { clientRequestId, ...payload } = parseInput(createReelRequestSchema, req.body);
    const storage = requireMedia(media);
    const user = getUser(res);

    const { record, created } = await createOnce(ReelModel, { authorUid: user.uid, clientRequestId }, payload, async () => ({
      authorName: user.name,
      videoUrl: await resolveOwnedMedia(storage, payload.publicId, user.uid, 'video'),
    }));
    res.status(created ? 201 : 200).json(toDto(reelSchema, record));
  });

  return router;
}
