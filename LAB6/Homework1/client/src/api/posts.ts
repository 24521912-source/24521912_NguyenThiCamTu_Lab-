import { FeedResponseSchema } from '@lab6-hw1/contracts';
import type { Post } from '@lab6-hw1/contracts';

import { requestJson } from './http';

export function fetchPosts(signal: AbortSignal): Promise<Post[]> {
  return requestJson('/api/v2/posts', FeedResponseSchema, { signal });
}
