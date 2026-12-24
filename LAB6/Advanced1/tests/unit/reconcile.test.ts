import { describe, expect, it } from 'vitest';

import { addOptimistic, emptyState, postReducer } from '../../src/client/state/post.store.ts';
import type { PostAction } from '../../src/client/state/post.store.ts';
import { reconcile } from '../../src/client/state/reconcile.ts';
import { selectConfirmedCount, selectFeed, selectUnsyncedCount } from '../../src/client/state/selectors.ts';
import { makeOperation, makePost, uuid } from './fixtures.ts';

const run = (...actions: PostAction[]) => actions.reduce(postReducer, emptyState);

describe('reconcile', () => {
  it('deduplicates by server ID and by request ID', () => {
    const post = makePost(1);

    expect(reconcile([post], [post, { ...post, clientRequestId: uuid(9) }, { ...post, id: 'other' }])).toEqual([post]);
  });

  it('takes a higher revision and ignores an older or equal one', () => {
    const v2 = makePost(1, { revision: 2, content: 'v2' });
    const v3 = makePost(1, { revision: 3, content: 'v3' });

    expect(reconcile([v2], [v3])).toEqual([v3]);
    expect(reconcile([v3], [v2, makePost(1)])).toEqual([v3]);
  });

  it('keeps observed records that a snapshot does not contain', () => {
    expect(reconcile([makePost(3)], [makePost(1), makePost(2)]).map((post) => post.id)).toEqual([
      'post-3',
      'post-2',
      'post-1',
    ]);
  });

  it('gives the same result for every arrival order', () => {
    const [a, b, c] = [makePost(1), makePost(1, { revision: 2 }), makePost(2)];
    const orders = [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]];

    for (const order of orders) {
      expect(order.reduce((state, post) => reconcile(state, [post]), reconcile([], []))).toEqual([c, b]);
    }
  });

  it('returns the same array when nothing changed', () => {
    const current = [makePost(1)];
    expect(reconcile(current, [makePost(1)])).toBe(current);
  });
});

describe('post state', () => {
  const pending: PostAction = { type: 'operation', operation: makeOperation(1) };
  // The REST response and the realtime event carry the same record.
  const canonical: PostAction = { type: 'canonical', posts: [makePost(1)] };

  it('replaces a pending operation with its canonical record', () => {
    expect(run(pending, canonical)).toEqual({ ...emptyState, posts: [makePost(1)] });
  });

  it('stays unchanged when the second source or repeated events arrive', () => {
    const confirmed = run(pending, canonical);
    expect([canonical, canonical, canonical].reduce(postReducer, confirmed)).toBe(confirmed);
  });

  it('ignores an operation update that arrives after confirmation', () => {
    const late: PostAction = { type: 'operation', operation: makeOperation(1, { state: 'retryable', attempts: 1 }) };
    expect(run(pending, canonical, late)).toEqual({ ...emptyState, posts: [makePost(1)] });
  });

  it('leaves other operations alone', () => {
    const other: PostAction = { type: 'operation', operation: makeOperation(2) };
    expect(run(pending, other, canonical).operations).toEqual([makeOperation(2)]);
  });

  it('derives counts and never counts unconfirmed work as confirmed', () => {
    const failed: PostAction = { type: 'operation', operation: makeOperation(3, { state: 'failed' }) };
    const state = run(pending, canonical, canonical, { type: 'operation', operation: makeOperation(2) }, failed);

    expect(selectConfirmedCount(state)).toBe(1);
    expect(selectUnsyncedCount(state)).toBe(1);
    expect(selectFeed(state).map((item) => item.state)).toEqual(['failed', 'pending', 'confirmed']);
  });

  it('dismisses an operation', () => {
    expect(run(pending, { type: 'dismiss', clientRequestId: uuid(1) }).operations).toEqual([]);
  });
});

describe('optimistic overlay', () => {
  it('adds a card only while the submission is unknown', () => {
    const operation = makeOperation(1);
    const retryable = run({ type: 'operation', operation: { ...operation, state: 'retryable' } });
    const confirmed = run({ type: 'canonical', posts: [makePost(1)] });
    const dismissed = run({ type: 'dismiss', clientRequestId: uuid(1) });

    expect(addOptimistic(emptyState, operation).operations).toEqual([operation]);
    expect(addOptimistic(retryable, operation)).toBe(retryable);
    expect(addOptimistic(confirmed, operation)).toBe(confirmed);
    expect(addOptimistic(dismissed, operation)).toBe(dismissed);
  });
});
