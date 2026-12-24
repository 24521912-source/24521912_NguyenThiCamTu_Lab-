import { CreatePostResponseSchema, FeedResponseSchema } from '@lab6-hw1/contracts';
import type { CreatePostRequest, Post } from '@lab6-hw1/contracts';

import { postJson, requestJson } from './http';

export function fetchPosts(signal: AbortSignal): Promise<Post[]> {
  return requestJson('/api/v2/posts', FeedResponseSchema, { signal });
}

export function createPost(body: CreatePostRequest): Promise<Post> {
  return postJson('/api/v2/posts', CreatePostResponseSchema, body);
}
