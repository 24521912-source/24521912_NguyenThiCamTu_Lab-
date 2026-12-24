import { CreatePostRequestSchema, PostSchema } from '@lab6-hw1/contracts';
import type { Post as PostDto } from '@lab6-hw1/contracts';
import type { RequestHandler } from 'express';

import { HttpError, parseInput } from '../middleware/errors.js';
import { getUser } from '../middleware/requireAuth.js';
import { Post } from '../models/Post.js';
import type { PostRecord } from '../models/Post.js';
import { resolveOwnedImage } from '../services/media.js';
import type { MediaService } from '../services/media.js';
import type { PublishPost } from '../services/realtime.js';

const FEED_LIMIT = 20;

/** Parsing drops internal fields such as __v and guarantees the shared contract. */
function toPostDto(record: PostRecord): PostDto {
  return PostSchema.parse({
    ...record,
    _id: String(record._id),
    createdAt: record.createdAt.toISOString(),
  });
}

export const listPosts: RequestHandler = async (_req, res) => {
  const posts = await Post.find().sort({ createdAt: -1 }).limit(FEED_LIMIT).lean();
  res.json(posts.map(toPostDto));
};

function isDuplicateKeyError(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === 11000;
}

/** The body carries a caption and an asset ID; author, URL and timestamps are decided here. */
export function createPost(media: MediaService | null, publishPost: PublishPost | null): RequestHandler {
  return async (req, res) => {
    const { caption, publicId } = parseInput(CreatePostRequestSchema, req.body);
    if (!media) throw new HttpError(503, 'Media uploads are not configured on this server');

    const user = getUser(res);
    const mediaUrl = await resolveOwnedImage(media, publicId, user.uid);

    const saved = await Post.create({ authorUid: user.uid, username: user.username, caption, mediaUrl }).catch(
      (error: unknown) => {
        throw isDuplicateKeyError(error) ? new HttpError(409, 'This image has already been posted') : error;
      },
    );

    const post = toPostDto(saved.toObject());
    // Not awaited: a slow or failing event must not delay or undo a saved post.
    void publishPost?.(post);
    res.status(201).json(post);
  };
}
