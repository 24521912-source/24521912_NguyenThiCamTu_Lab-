import type { Post } from '../../shared/post.schema.ts';
import type { Operation } from '../offline/queue.schema.ts';
import type { PostState } from './post.store.ts';

export type FeedItem = { state: 'confirmed'; post: Post } | { state: Operation['state']; operation: Operation };

/** Unconfirmed submissions first, then the confirmed feed; both newest first. */
export function selectFeed({ posts, operations }: PostState): FeedItem[] {
  return [
    ...[...operations]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((operation) => ({ state: operation.state, operation })),
    ...posts.map((post) => ({ state: 'confirmed' as const, post })),
  ];
}

/** Counts are derived on every read, never incremented. */
export const selectConfirmedCount = ({ posts }: PostState) => posts.length;
export const selectUnsyncedCount = ({ operations }: PostState) =>
  operations.filter((operation) => operation.state !== 'failed').length;
