import { Router } from 'express';
import { z } from 'zod';

import { getAuthenticatedUser, requireAuth } from '../middleware/auth.js';
import { HttpError, parseInput } from '../middleware/errors.js';
import { MAX_CAPTION_LENGTH, MAX_MEDIA_URL_LENGTH, Post } from '../models/Post.js';
import type { PostRecord } from '../models/Post.js';
import { ALLOWED_MIME_TYPES, MAX_UPLOAD_BYTES } from '../schemas/media.js';
import { EXTENSIONS, ownedKeyFromPublicUrl } from '../storage/mediaKeys.js';
import type { MediaStorage } from '../storage/r2.js';
import type { MediaRouterDeps } from './media.js';

const CreatePostSchema = z.strictObject({
  caption: z.string().trim().min(1).max(MAX_CAPTION_LENGTH),
  mediaUrl: z.string().max(MAX_MEDIA_URL_LENGTH),
});

const FeedQuerySchema = z.strictObject({
  authorUid: z.string().trim().min(1).max(128).optional(),
});

function toPostDto(post: PostRecord & { _id: unknown }) {
  return {
    _id: String(post._id),
    authorUid: post.authorUid,
    username: post.username,
    caption: post.caption,
    mediaUrl: post.mediaUrl,
    createdAt: post.createdAt.toISOString(),
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === 11000;
}

/**
 * Confirms the presigned PUT really completed: the object exists, is non-empty, within the
 * size limit and stored with the allowed Content-Type that its generated key was signed for.
 * HEAD metadata is a format label only; it does not prove the bytes are a safe image.
 */
async function verifyStoredUpload(storage: MediaStorage, key: string): Promise<void> {
  const stored = await storage.getObjectInfo(key).catch((error: unknown) => {
    console.error('Storage verification failed', error);
    throw new HttpError(502, 'Storage verification is temporarily unavailable');
  });

  if (!stored) {
    throw new HttpError(400, 'The uploaded media was not found in storage');
  }

  const mimeType = ALLOWED_MIME_TYPES.find((type) => type === stored.contentType);
  const sizeOk = stored.size !== undefined && stored.size > 0 && stored.size <= MAX_UPLOAD_BYTES;

  if (!mimeType || !key.endsWith(`.${EXTENSIONS[mimeType]}`) || !sizeOk) {
    throw new HttpError(400, 'The stored media does not match an allowed image upload');
  }
}

export function createPostsRouter({ verifyToken, storage, cdnBaseUrl }: MediaRouterDeps): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const { authorUid } = parseInput(FeedQuerySchema, req.query, 'Invalid feed query');
    // Both query shapes are backed by a matching index in models/Post.ts.
    const posts = await Post.find(authorUid ? { authorUid } : {})
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    res.json(posts.map(toPostDto));
  });

  router.post('/', requireAuth(verifyToken), async (req, res) => {
    const { caption, mediaUrl } = parseInput(CreatePostSchema, req.body, 'Invalid post');

    // Ownership comes from the verified token; the body never names an author.
    const user = getAuthenticatedUser(req);

    const key = ownedKeyFromPublicUrl(mediaUrl, user.uid, cdnBaseUrl);
    if (!key) {
      throw new HttpError(400, 'mediaUrl must reference an upload authorized for this user');
    }

    await verifyStoredUpload(storage, key);

    // The durable URL is rebuilt from the verified key, never copied from the request.
    const durableUrl = `${cdnBaseUrl}/${key}`;
    const post = await Post.create({
      authorUid: user.uid,
      username: user.username,
      caption,
      mediaUrl: durableUrl,
    }).catch((error: unknown) => {
      throw isDuplicateKeyError(error) ? new HttpError(409, 'This media has already been posted') : error;
    });
    res.status(201).json(toPostDto(post.toObject()));
  });

  return router;
}
