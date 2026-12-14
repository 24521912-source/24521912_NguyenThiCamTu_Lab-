import { Router } from 'express';
import { z } from 'zod';

import { getAuthenticatedUser, requireAuth } from '../middleware/auth.js';
import { MAX_CAPTION_LENGTH, Post } from '../models/Post.js';
import type { PostRecord } from '../models/Post.js';
import { ALLOWED_MIME_TYPES, MAX_UPLOAD_BYTES } from '../schemas/media.js';
import { ownedKeyFromPublicUrl } from '../storage/mediaKeys.js';
import type { MediaRouterDeps } from './media.js';

const CreatePostSchema = z.strictObject({
  caption: z.string().trim().min(1).max(MAX_CAPTION_LENGTH),
  mediaUrl: z.string().max(2048),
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

  router.get('/', async (_req, res) => {
    const posts = await Post.find().sort({ createdAt: -1 }).limit(20).lean();
    res.json(posts.map(toPostDto));
  });

  router.post('/', requireAuth(verifyToken), async (req, res) => {
    const parsed = CreatePostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid post', issues: z.flattenError(parsed.error).fieldErrors });
      return;
    }

    // Ownership comes from the verified token; the body never names an author.
    const user = getAuthenticatedUser(req);
    const { caption, mediaUrl } = parsed.data;

    const key = ownedKeyFromPublicUrl(mediaUrl, user.uid, cdnBaseUrl);
    if (!key) {
      res.status(400).json({ error: 'mediaUrl must reference an upload authorized for this user' });
      return;
    }

    // Confirms the presigned PUT actually completed with an allowed image before persisting.
    const stored = await storage.getObjectInfo(key);
    if (
      !stored ||
      !allowedTypes.has(stored.contentType ?? '') ||
      stored.size === undefined ||
      stored.size > MAX_UPLOAD_BYTES
    ) {
      res.status(400).json({ error: 'The uploaded media was not found in storage' });
      return;
    }

    try {
      const post = await Post.create({ authorUid: user.uid, username: user.username, caption, mediaUrl });
      res.status(201).json(toPostDto(post.toObject()));
    } catch (error: unknown) {
      if (isDuplicateKeyError(error)) {
        res.status(409).json({ error: 'This media has already been posted' });
        return;
      }
      throw error;
    }
  });

  return router;
}
