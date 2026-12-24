import { SignMediaRequestSchema } from '@lab6-hw1/contracts';
import type { RequestHandler } from 'express';

import { HttpError, parseInput } from '../middleware/errors.js';
import { getUser } from '../middleware/requireAuth.js';
import type { MediaService } from '../services/media.js';

/** The declared type and size only filter honest mistakes; the stored asset is checked on post creation. */
export function signMedia(media: MediaService | null): RequestHandler {
  return (req, res) => {
    parseInput(SignMediaRequestSchema, req.body);
    if (!media) throw new HttpError(503, 'Media uploads are not configured on this server');

    res.set('Cache-Control', 'no-store').json(media.createUpload(getUser(res).uid));
  };
}
