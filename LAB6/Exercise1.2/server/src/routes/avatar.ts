import { Router } from 'express';
import type { RequestHandler } from 'express';
import multer from 'multer';

import { detectImageType } from '../media/imageSignature.js';
import { getAuthenticatedUser, requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { ALLOWED_MIME_TYPES, MAX_UPLOAD_BYTES } from '../schemas/media.js';
import { buildObjectKey } from '../storage/mediaKeys.js';
import type { MediaRouterDeps } from './media.js';

export const AVATAR_FIELD = 'avatar';
// Caps aggregate buffered memory at roughly MAX_CONCURRENT_AVATAR_UPLOADS × 5 MiB.
export const MAX_CONCURRENT_AVATAR_UPLOADS = 4;

const allowedTypes: ReadonlySet<string> = new Set(ALLOWED_MIME_TYPES);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
    fields: 0,
    parts: 1,
    fieldNameSize: 64,
    fieldSize: 1024,
    headerPairs: 20,
  },
  // Synchronous filter: rejects a wrong declared MIME type before any bytes are buffered.
  fileFilter: (_req, file, callback) => {
    if (allowedTypes.has(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new HttpError(415, 'Only JPEG, PNG or WebP avatars are allowed'));
    }
  },
});

/** Parses exactly one `avatar` file; busboy parse failures become a controlled 400. */
const parseAvatar: RequestHandler = (req, res, next) => {
  upload.single(AVATAR_FIELD)(req, res, (error?: unknown) => {
    if (error === undefined || error === null) {
      next();
    } else if (error instanceof multer.MulterError || error instanceof HttpError) {
      next(error);
    } else {
      next(new HttpError(400, 'Malformed multipart body'));
    }
  });
};

function requireMultipart(): RequestHandler {
  return (req, _res, next) => {
    if (!req.is('multipart/form-data')) {
      throw new HttpError(415, 'Avatar uploads must use multipart/form-data');
    }
    next();
  };
}

function limitConcurrency(max: number): RequestHandler {
  // ponytail: per-process counter; use a shared limiter (e.g. Redis) when running several instances.
  let active = 0;
  return (_req, res, next) => {
    if (active >= max) {
      res.set('Retry-After', '1');
      throw new HttpError(503, 'Too many avatar uploads in progress');
    }
    active += 1;
    res.once('close', () => {
      active -= 1;
    });
    next();
  };
}

/**
 * Small-avatar ingestion through Express memory. Ordinary post media never comes here;
 * it is PUT directly to storage with a presigned URL.
 */
export function createAvatarRouter({ verifyToken, storage, cdnBaseUrl }: MediaRouterDeps): Router {
  const router = Router();

  // Authentication runs before Multer reads a single byte of the multipart body.
  router.post(
    '/',
    requireAuth(verifyToken),
    requireMultipart(),
    limitConcurrency(MAX_CONCURRENT_AVATAR_UPLOADS),
    parseAvatar,
    async (req, res) => {
      const file = req.file;
      if (!file) {
        throw new HttpError(400, `An "${AVATAR_FIELD}" file is required`);
      }
      if (file.size === 0) {
        throw new HttpError(400, 'The avatar file is empty');
      }

      const detected = detectImageType(file.buffer);
      if (!detected) {
        throw new HttpError(415, 'The avatar is not a complete JPEG, PNG or WebP image');
      }
      if (detected !== file.mimetype) {
        throw new HttpError(415, 'The avatar content does not match its declared type');
      }

      // The client filename is ignored; the key is generated and scoped to the verified uid.
      const key = buildObjectKey(getAuthenticatedUser(req).uid, detected, 'avatars');
      await storage.putObject({ key, mimeType: detected, body: file.buffer });

      res.status(201).json({ avatarUrl: `${cdnBaseUrl}/${key}`, mimeType: detected, size: file.size });
    },
  );

  return router;
}
