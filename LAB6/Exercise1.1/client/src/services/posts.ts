import { getIdToken } from '../auth/auth';
import { PostSchema } from '../schemas/post';
import type { Post } from '../schemas/post';

export class PostError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PostError';
  }
}

/** Sends only JSON metadata; the author is derived server-side from the ID token. */
export async function createPost(caption: string, mediaUrl: string): Promise<Post> {
  const idToken = await getIdToken();
  const response = await fetch('/api/v2/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ caption, mediaUrl }),
  });

  if (!response.ok) {
    throw new PostError(
      response.status === 401
        ? 'Your session has expired. Please sign in again.'
        : `The image was uploaded but the post could not be saved (HTTP ${response.status}).`,
    );
  }

  const parsed = PostSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) {
    throw new PostError('The server returned an invalid post.');
  }

  return parsed.data;
}
