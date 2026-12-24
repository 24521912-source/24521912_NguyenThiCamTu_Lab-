import type { Post } from '../../shared/post.schema.ts';
import type { Operation } from '../offline/queue.schema.ts';
import { reconcile } from './reconcile.ts';

/** Confirmed records and unconfirmed operations never mix: a request ID is in one list only. */
export interface PostState {
  posts: readonly Post[];
  operations: readonly Operation[];
  /** Request IDs the user dismissed; see addOptimistic. */
  dismissed: readonly string[];
}

export type PostAction =
  /** Canonical records from any source. They settle the operations with the same request ID. */
  | { type: 'canonical'; posts: readonly Post[] }
  /** A new or changed operation. */
  | { type: 'operation'; operation: Operation }
  /** The user dismissed a failed operation. */
  | { type: 'dismiss'; clientRequestId: string };

export const emptyState: PostState = { posts: [], operations: [], dismissed: [] };

export function postReducer(state: PostState, action: PostAction): PostState {
  switch (action.type) {
    case 'canonical': {
      const posts = reconcile(state.posts, action.posts);
      if (posts === state.posts) return state;

      const confirmed = new Set(posts.map((post) => post.clientRequestId));
      return { ...state, posts, operations: state.operations.filter((item) => !confirmed.has(item.clientRequestId)) };
    }
    case 'operation': {
      const { operation } = action;
      // A late timeout or error must not bring back a submission that is already confirmed.
      if (state.posts.some((post) => post.clientRequestId === operation.clientRequestId)) return state;

      const others = state.operations.filter((item) => item.clientRequestId !== operation.clientRequestId);
      return { ...state, operations: [...others, operation] };
    }
    case 'dismiss':
      return {
        ...state,
        operations: state.operations.filter((item) => item.clientRequestId !== action.clientRequestId),
        dismissed: [...state.dismissed, action.clientRequestId],
      };
  }
}

/**
 * Adds the optimistic card, unless real state already knows more about this submission.
 * React keeps an overlay until every async action in progress has finished, so a dismissed
 * card would come back while another post is still being sent.
 */
export function addOptimistic(state: PostState, operation: Operation): PostState {
  const isKnown =
    state.dismissed.includes(operation.clientRequestId) ||
    state.operations.some((item) => item.clientRequestId === operation.clientRequestId);
  return isKnown ? state : postReducer(state, { type: 'operation', operation });
}
