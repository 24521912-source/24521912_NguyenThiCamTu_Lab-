import { COLLECTION_NAMES } from '../collections.ts';
import { demoRecords, demoUpdates, type TrackerRecords } from '../demoFixtures.ts';
import type { TrackerListener, TrackerSource } from '../realtimeRepository.ts';

function send(listener: TrackerListener, records: TrackerRecords) {
  for (const collection of COLLECTION_NAMES) {
    listener.onDelta({
      collection,
      changed: records[collection].map((record) => ({ id: record.id, data: record })),
      removedIds: [],
    });
  }
}

/**
 * Local sample data without any network. `?scenario=` selects a state that is
 * hard to reach on demand: `empty`, `loading`, `error`, `disconnected` or `invalid`.
 */
export function createDemoSource(scenario: string | null): TrackerSource {
  const listeners = new Set<TrackerListener>();
  const history: TrackerRecords[] = scenario === 'empty' ? [] : [demoRecords];
  let hasFailed = false;

  function start(listener: TrackerListener) {
    if (scenario === 'loading') return;
    if (scenario === 'error' && !hasFailed) {
      hasFailed = true;
      listener.onStatus('error');
      return;
    }

    listeners.add(listener);
    history.forEach((records) => send(listener, records));
    if (scenario === 'invalid') {
      listener.onDelta({ collection: 'matches', changed: [{ id: 'broken', data: { homeScore: -1 } }], removedIds: [] });
    }
    listener.onStatus('connected');
    if (scenario === 'disconnected') listener.onStatus('disconnected');
  }

  return {
    kind: 'demo',
    subscribe(listener) {
      let isActive = true;
      listener.onStatus('loading');
      // Asynchronous like a real provider, so an immediate unsubscribe receives nothing.
      queueMicrotask(() => {
        if (isActive) start(listener);
      });
      return () => {
        isActive = false;
        listeners.delete(listener);
      };
    },
    playDemoUpdate(index) {
      const update = demoUpdates[index];
      if (!update) return;
      history.push(update.records);
      listeners.forEach((listener) => send(listener, update.records));
    },
  };
}
