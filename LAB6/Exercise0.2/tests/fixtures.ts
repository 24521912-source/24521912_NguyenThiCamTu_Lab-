import type { Post } from '../src/features/feed/post.schema';

export function makePost(id: string, overrides: Partial<Post> = {}): Post {
  return {
    _id: id,
    authorUid: `uid-${id}`,
    username: `user_${id}`,
    caption: `Caption ${id}`,
    mediaUrl: `https://example.test/media/${id}.png`,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}
