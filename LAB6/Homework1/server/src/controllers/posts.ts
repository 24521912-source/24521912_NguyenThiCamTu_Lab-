import { PostSchema } from '@lab6-hw1/contracts';
import type { Post as PostDto } from '@lab6-hw1/contracts';
import type { RequestHandler } from 'express';

import { Post } from '../models/Post.js';
import type { PostRecord } from '../models/Post.js';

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
