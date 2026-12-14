import { Router } from 'express';

import { getAuthenticatedUser, requireAuth } from '../middleware/auth.js';
import type { TokenVerifier } from '../middleware/auth.js';
import { parseInput } from '../middleware/errors.js';
import { SignRequestSchema } from '../schemas/media.js';
import { buildObjectKey } from '../storage/mediaKeys.js';
import type { MediaStorage } from '../storage/r2.js';

export interface MediaRouterDeps {
  verifyToken: TokenVerifier;
  storage: MediaStorage;
  cdnBaseUrl: string;
}

export function createMediaRouter({ verifyToken, storage, cdnBaseUrl }: MediaRouterDeps): Router {
  const router = Router();

  // Only JSON metadata reaches Express; the binary is PUT straight to object storage.
  router.post('/sign', requireAuth(verifyToken), async (req, res) => {
    const { mimeType, size } = parseInput(SignRequestSchema, req.body, 'Invalid upload request');
    const key = buildObjectKey(getAuthenticatedUser(req).uid, mimeType);
    const uploadUrl = await storage.createUploadUrl({ key, mimeType, size });

    res.json({ uploadUrl, publicUrl: `${cdnBaseUrl}/${key}` });
  });

  return router;
}
