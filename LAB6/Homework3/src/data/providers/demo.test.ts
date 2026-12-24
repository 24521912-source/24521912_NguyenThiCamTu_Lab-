import { expect, it } from 'vitest';

import type { ConnectionStatus, RecordDelta } from '../realtimeRepository.ts';
import { createTrackerSource } from '../realtimeRepository.ts';
import { createDemoSource } from './demo.ts';

function listen(scenario: string | null) {
  const source = createDemoSource(scenario);
  const statuses: ConnectionStatus[] = [];
  const deltas: RecordDelta[] = [];
  const subscribe = () =>
    source.subscribe({ onDelta: (delta) => deltas.push(delta), onStatus: (status) => statuses.push(status) });
  return { source, statuses, deltas, subscribe };
}

const settle = () => new Promise((resolve) => setTimeout(resolve));

it('sends the initial records and then only the played update', async () => {
  const { source, statuses, deltas, subscribe } = listen(null);
  subscribe();
  await settle();
  expect(statuses).toEqual(['loading', 'connected']);

  deltas.length = 0;
  source.playDemoUpdate?.(0);
  expect(deltas.find((delta) => delta.collection === 'matches')?.changed.map(({ id }) => id)).toEqual(['round-13']);
});

it('sends nothing after unsubscribe', async () => {
  const { source, deltas, subscribe } = listen(null);
  subscribe()();
  await settle();
  source.playDemoUpdate?.(0);
  expect(deltas).toEqual([]);
});

it('fails once in the error scenario so that a retry can succeed', async () => {
  const { statuses, subscribe } = listen('error');
  subscribe();
  await settle();
  subscribe();
  await settle();
  expect(statuses).toEqual(['loading', 'error', 'loading', 'connected']);
});

it('names the missing settings when Firestore is selected without configuration', () => {
  const env = { VITE_DATA_SOURCE: 'firestore', VITE_FIREBASE_API_KEY: 'x' } as unknown as ImportMetaEnv;
  expect(() => createTrackerSource(env, '')).toThrow(/VITE_FIREBASE_PROJECT_ID/);
});
