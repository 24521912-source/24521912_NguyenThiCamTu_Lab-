import { Router } from 'express';
import { z } from 'zod';

import { getAuthenticatedUser, requireAuth } from '../middleware/auth.js';
import { HttpError, parseInput } from '../middleware/errors.js';
import { MAX_CAPTION_LENGTH, MAX_MEDIA_URL_LENGTH, Post } from '../models/Post.js';
import type { PostRecord } from '../models/Post.js';
import { ALLOWED_MIME_TYPES, MAX_UPLOAD_BYTES } from '../schemas/media.js';
import { ownedKeyFromPublicUrl } from '../storage/mediaKeys.js';
import type { MediaRouterDeps } from './media.js';

const CreatePostSchema = z.strictObject({
  caption: z.string().trim().min(1).max(MAX_CAPTION_LENGTH),
  mediaUrl: z.string().max(MAX_MEDIA_URL_LENGTH),
});

const FeedQuerySchema = z.strictObject({
  authorUid: z.string().trim().min(1).max(128).optional(),
});

const allowedTypes: ReadonlySet<string> = new Set(ALLOWED_MIME_TYPES);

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

    // Confirms the presigned PUT actually completed with an allowed image before persisting.
    const stored = await storage.getObjectInfo(key);
    if (
      !stored ||
      !allowedTypes.has(stored.contentType ?? '') ||
      stored.size === undefined ||
      stored.size > MAX_UPLOAD_BYTES
    ) {
      throw new HttpError(400, 'The uploaded media was not found in storage');
    }

    const post = await Post.create({ authorUid: user.uid, username: user.username, caption, mediaUrl }).catch(
      (error: unknown) => {
        throw isDuplicateKeyError(error) ? new HttpError(409, 'This media has already been posted') : error;
      },
    );
    res.status(201).json(toPostDto(post.toObject()));
  });

  return router;
}
