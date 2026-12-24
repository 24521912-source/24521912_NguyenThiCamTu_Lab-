import type { Delta } from '@s3t/contracts';
import { describe, expect, it } from 'vitest';

import { initialLiveState, liveReducer } from '../src/state/live.ts';
import type { LiveAction, LiveState } from '../src/state/live.ts';
import { COMMITTED_AT, petition, post, postDelta, removal, snapshot } from './fixtures.ts';

const run = (actions: LiveAction[], state: LiveState = initialLiveState) => actions.reduce(liveReducer, state);
const deltas = (...list: Delta[]): LiveAction => ({ type: 'deltas-received', deltas: list });
const loaded = (change = {}): LiveAction => ({ type: 'snapshot-loaded', snapshot: snapshot(change) });
const ids = (state: LiveState) => state.data.posts.map(({ id }) => id);

const older = post('older', { createdAt: '2026-12-24T07:00:00.000Z' });
const newer = post('newer', { createdAt: '2026-12-24T09:00:00.000Z' });

describe('liveReducer', () => {
  it('gives the same feed for every arrival order and ignores duplicates', () => {
    const middle = post('middle');
    const actions = [loaded({ posts: [older] }), deltas(postDelta(newer), postDelta(newer)), deltas(postDelta(middle))];
    for (const order of [actions, [...actions].reverse(), [...actions, ...actions]]) {
      expect(ids(run(order))).toEqual(['newer', 'middle', 'older']);
    }
  });

  it('keeps the newest version of a record', () => {
    const verified = post('a', { version: 2, verification: 'verified' });
    const state = run([deltas(postDelta(verified)), deltas(postDelta(post('a'))), loaded({ posts: [post('a')] })]);
    expect(state.data.posts).toEqual([verified]);
  });

  it('never lowers the petition count', () => {
    const delta = (count: number): Delta => ({ entity: 'petition', committedAt: COMMITTED_AT, record: petition({ count, version: count + 1 }) });
    expect(run([deltas(delta(5), delta(4)), loaded()]).data.petition?.count).toBe(5);
  });

  it('does not bring a removed post back', () => {
    const state = run([deltas(postDelta(newer)), deltas(removal('newer')), deltas(postDelta(newer)), loaded({ posts: [newer, older] })]);
    expect(ids(state)).toEqual(['older']);
  });

  it('drops posts deleted while offline but keeps ones the snapshot could not contain', () => {
    const deletedOffline = post('deleted-offline');
    const beforeRange = post('before-range', { createdAt: '2026-12-01T00:00:00.000Z' });
    const state = run([
      loaded({ posts: [newer, deletedOffline, older, beforeRange] }),
      { type: 'snapshot-requested' },
      deltas(postDelta(post('during-request'))),
      loaded({ posts: [newer, older] }),
    ]);
    expect(ids(state)).toEqual(['newer', 'during-request', 'older', 'before-range']);
  });

  it('keeps references of unchanged collections, so their readers do not render', () => {
    const before = run([loaded({ posts: [older] })]);
    const after = run([deltas(postDelta(newer))], before);
    expect(after.data.matches).toBe(before.data.matches);
    expect(after.data.reactions).toBe(before.data.reactions);
    expect(run([deltas(postDelta(older))], before).data.posts).toBe(before.data.posts);
  });

  it('is pure', () => {
    const state = structuredClone(run([loaded({ posts: [older] })]));
    const copy = structuredClone(state);
    const action = deltas(postDelta(newer), removal('older'));
    expect(liveReducer(state, action)).toEqual(liveReducer(copy, action));
    expect(state).toEqual(copy);
  });

  it('keeps loaded data when a later request fails', () => {
    const state = run([loaded({ posts: [older] }), { type: 'snapshot-failed', message: 'Offline' }]);
    expect(state).toMatchObject({ hasLoaded: true, error: 'Offline' });
    expect(ids(state)).toEqual(['older']);
  });
});
