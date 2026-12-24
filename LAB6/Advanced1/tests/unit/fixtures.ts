import type { Operation } from '../../src/client/offline/queue.schema.ts';
import type { Post } from '../../src/shared/post.schema.ts';

/** Deterministic UUID: uuid(1), uuid(2), ... */
export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export function makePost(n: number, overrides: Partial<Post> = {}): Post {
  return {
    id: `post-${n}`,
    clientRequestId: uuid(n),
    ownerUid: 'alice',
    authorName: 'Alice',
    content: `Post ${n}`,
    revision: 1,
    createdAt: new Date(Date.UTC(2026, 11, 24, 10, n)).toISOString(),
    ...overrides,
  };
}

export function makeOperation(n: number, overrides: Partial<Operation> = {}): Operation {
  return {
    clientRequestId: uuid(n),
    ownerUid: 'alice',
    payload: { content: `Post ${n}` },
    createdAt: new Date(Date.UTC(2026, 11, 24, 9, n)).toISOString(),
    state: 'pending',
    attempts: 0,
    lastError: null,
    ...overrides,
  };
}
