import { parsePostList, PostSchema } from '../features/feed/post.schema';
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

async function readErrorMessage(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json();
    if (typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string') {
      return body.message;
    }
  } catch {
    // Non-JSON error body: fall back to the status code.
  }
  return null;
}

/**
 * Sends native browser FormData. No Content-Type header is set on purpose:
 * the browser adds `multipart/form-data` with the correct boundary.
 */
export async function createPost(formData: FormData): Promise<Post> {
  let response: Response;
  try {
    response = await fetch(POSTS_ENDPOINT, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: formData,
    });
  } catch {
    throw new Error('Network error: the post could not be sent.');
  }

  if (!response.ok) {
    const message = await readErrorMessage(response);
    throw new Error(message ?? `Upload failed (HTTP ${response.status}).`);
  }

  const parsed = PostSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) {
    throw new Error('The server returned an invalid post.');
  }
  return parsed.data;
}
