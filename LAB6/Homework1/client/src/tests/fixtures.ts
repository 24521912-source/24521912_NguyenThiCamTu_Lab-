import type { Post } from '@lab6-hw1/contracts';

export function makePost(id: string, change: Partial<Post> = {}): Post {
  return {
    _id: id,
    authorUid: 'alice-uid',
    username: 'alice',
    caption: `Caption ${id}`,
    mediaUrl: `https://res.cloudinary.com/demo/image/upload/v1/evidence-feed/alice/${id}.png`,
    createdAt: '2026-12-24T08:00:00.000Z',
    ...change,
  };
}
