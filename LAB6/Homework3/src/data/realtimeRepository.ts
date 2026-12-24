import type { CollectionName } from './collections.ts';
import { createDemoSource } from './providers/demo.ts';
import { connectFirestoreSource } from './providers/firestore.ts';

/**
 * - `loading`: no complete data yet.
 * - `connected`: every collection matches the data service.
 * - `disconnected`: the service is unreachable and the provider keeps retrying.
 * - `error`: the subscription ended and needs a new `subscribe` call.
 */
export type ConnectionStatus = 'loading' | 'connected' | 'disconnected' | 'error';

/** Records are `unknown` because they have not been validated yet. */
export interface RecordDelta {
  collection: CollectionName;
  changed: { id: string; data: unknown }[];
  removedIds: string[];
}

export interface TrackerListener {
  onDelta: (delta: RecordDelta) => void;
  onStatus: (status: ConnectionStatus) => void;
}

export interface TrackerSource {
  kind: 'demo' | 'emulator' | 'live';
  /** Sends the current records first, then only changes. Returns the unsubscribe function. */
  subscribe: (listener: TrackerListener) => () => void;
  /** Demo source only: plays one entry of `demoUpdates`. */
  playDemoUpdate?: (index: number) => void;
}

export function createTrackerSource(env: ImportMetaEnv, search: string): TrackerSource {
  if (env.VITE_DATA_SOURCE === 'firestore') return connectFirestoreSource(env);
  return createDemoSource(new URLSearchParams(search).get('scenario'));
}
