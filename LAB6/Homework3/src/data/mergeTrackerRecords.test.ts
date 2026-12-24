import { describe, expect, it } from 'vitest';

import { demoRecords, demoUpdates } from './demoFixtures.ts';
import { emptyTrackerState, mergeTrackerRecords, type TrackerState } from './mergeTrackerRecords.ts';
import type { RecordDelta } from './realtimeRepository.ts';

function matchDelta(...records: { id: string }[]): RecordDelta {
  return { collection: 'matches', changed: records.map((data) => ({ id: data.id, data })), removedIds: [] };
}

const merge = (state: TrackerState, ...deltas: RecordDelta[]) => deltas.reduce(mergeTrackerRecords, state);

const [scheduled] = demoRecords.matches.filter((match) => match.id === 'round-13');
const loss = demoUpdates[0]!.records.matches[0]!;
const correction = demoUpdates[1]!.records.matches[0]!;

describe('mergeTrackerRecords', () => {
  it('ends with the correction for every arrival order', () => {
    const events = [scheduled!, loss, correction].map((match) => matchDelta(match));
    const [a, b, c] = events as [RecordDelta, RecordDelta, RecordDelta];
    for (const order of [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]]) {
      expect(merge(emptyTrackerState, ...order).matches).toEqual([correction]);
    }
  });

  it('returns the same object for repeated and stale events, so React skips the render', () => {
    const state = merge(emptyTrackerState, matchDelta(correction));
    expect(merge(state, matchDelta(correction), matchDelta(loss))).toBe(state);
  });

  it('keeps a live update that arrives before the initial records', () => {
    const state = merge(emptyTrackerState, matchDelta(loss), matchDelta(...demoRecords.matches));
    expect(state.matches).toHaveLength(demoRecords.matches.length);
    expect(state.matches).toContainEqual(loss);
  });

  it('keeps the last valid version of a record and counts the invalid event once', () => {
    const invalid = matchDelta({ ...correction, homeScore: -1 } as { id: string });
    const state = merge(emptyTrackerState, matchDelta(loss), invalid, invalid);
    expect(state.matches).toEqual([loss]);
    expect(state.rejected).toEqual(['matches/round-13']);
    expect(merge(state, matchDelta(correction))).toMatchObject({ matches: [correction], rejected: [] });
  });

  it('removes a deleted record and leaves other collections untouched', () => {
    const state = merge(
      emptyTrackerState,
      matchDelta(loss),
      { collection: 'reactions', changed: demoRecords.reactions.map((data) => ({ id: data.id, data })), removedIds: [] },
      { collection: 'matches', changed: [], removedIds: ['round-13', 'unknown'] },
    );
    expect(state.matches).toEqual([]);
    expect(state.reactions).toHaveLength(3);
  });

  it('keeps one record after a burst of 500 updates to the same story', () => {
    const [story] = demoRecords.reactions;
    const burst = Array.from({ length: 500 }, (_, index): RecordDelta => ({
      collection: 'reactions',
      changed: [{ id: story!.id, data: { ...story!, version: index + 1 } }],
      removedIds: [],
    }));
    expect(merge(emptyTrackerState, ...burst, ...burst.toReversed()).reactions).toEqual([{ ...story!, version: 500 }]);
  });
});
