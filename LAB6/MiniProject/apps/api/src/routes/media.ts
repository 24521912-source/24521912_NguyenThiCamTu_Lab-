import { signMediaRequestSchema } from '@s3t/contracts';
import { Router } from 'express';

import { getUser } from '../auth.ts';
import type { Guards } from '../auth.ts';
import { HttpError, parseInput } from '../errors.ts';
import type { MediaService } from '../media.ts';

export function requireMedia(media: MediaService | null): MediaService {
  if (!media) throw new HttpError(503, 'Media uploads are not configured on this server');
  return media;
}

export function createMediaRouter({ requireUser }: Guards, media: MediaService | null): Router {
  const router = Router();

  /** The declared type and size only filter honest mistakes; the stored asset is checked on publishing. */
  router.post('/sign', requireUser, (req, res) => {
    const { kind } = parseInput(signMediaRequestSchema, req.body);
    res.set('Cache-Control', 'no-store').json(requireMedia(media).createUpload(getUser(res).uid, kind));
  });

  return router;
}
