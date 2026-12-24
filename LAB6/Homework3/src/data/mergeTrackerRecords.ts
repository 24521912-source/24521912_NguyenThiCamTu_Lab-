import { supersedes } from '../domain/canonical.ts';
import type { Match, ReactionStory, StandingsSnapshot } from '../domain/schemas.ts';
import { collectionSchemas } from './collections.ts';
import type { TrackerRecords } from './demoFixtures.ts';
import type { RecordDelta } from './realtimeRepository.ts';

type TrackerRecord = Match | StandingsSnapshot | ReactionStory;

export interface TrackerState extends TrackerRecords {
  /** `collection/id` of records that failed validation and were left out. */
  rejected: string[];
}

export const emptyTrackerState: TrackerState = { matches: [], standings: [], reactions: [], rejected: [] };

/**
 * Applies one provider event. The result does not depend on event order, apart
 * from deletions, and repeated events return the same state object.
 */
export function mergeTrackerRecords(state: TrackerState, delta: RecordDelta): TrackerState {
  const { collection, changed, removedIds } = delta;
  const records = new Map<string, TrackerRecord>(state[collection].map((record) => [record.id, record]));
  const rejected = new Set(state.rejected);
  let hasChanged = false;

  for (const { id, data } of changed) {
    const key = `${collection}/${id}`;
    const parsed = collectionSchemas[collection].safeParse(data);

    if (!parsed.success) {
      // The last valid version, if there is one, stays visible.
      if (!rejected.has(key)) hasChanged = true;
      rejected.add(key);
      continue;
    }

    if (rejected.delete(key)) hasChanged = true;
    const current = records.get(id);
    if (!current || supersedes<TrackerRecord>(parsed.data, current)) {
      records.set(id, parsed.data);
      hasChanged = true;
    }
  }

  for (const id of removedIds) {
    if (records.delete(id)) hasChanged = true;
    if (rejected.delete(`${collection}/${id}`)) hasChanged = true;
  }

  return hasChanged ? { ...state, [collection]: [...records.values()], rejected: [...rejected] } : state;
}
