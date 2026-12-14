import { parsePostList } from '../features/feed/post.schema';
import type { Post } from '../features/feed/post.schema';

/**
 * Posts endpoint. During `npm run dev` / `npm run preview` it is served by the
 * local mock API in `mock-api/`; there is no real backend in this exercise.
 */
export const POSTS_ENDPOINT = '/api/posts';

export async function fetchPosts(signal?: AbortSignal): Promise<Post[]> {
  const response = await fetch(POSTS_ENDPOINT, {
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to load posts (HTTP ${response.status}).`);
  }

  const data: unknown = await response.json();
  return parsePostList(data);
}
