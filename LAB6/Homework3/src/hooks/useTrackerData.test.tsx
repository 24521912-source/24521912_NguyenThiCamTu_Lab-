import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { expect, it } from 'vitest';

import { demoRecords } from '../data/demoFixtures.ts';
import type { TrackerListener, TrackerSource } from '../data/realtimeRepository.ts';
import { useTrackerData } from './useTrackerData.ts';

/** A source the test drives by hand. */
function createManualSource() {
  const listeners = new Set<TrackerListener>();
  let subscribeCount = 0;
  const source: TrackerSource = {
    kind: 'live',
    subscribe(listener) {
      subscribeCount += 1;
      listeners.add(listener);
      listener.onStatus('loading');
      return () => listeners.delete(listener);
    },
  };
  return {
    source,
    listeners,
    subscribeCount: () => subscribeCount,
    emit: (event: (listener: TrackerListener) => void) => act(() => listeners.forEach(event)),
  };
}

const sendMatches = (listener: TrackerListener) =>
  listener.onDelta({
    collection: 'matches',
    changed: demoRecords.matches.map((data) => ({ id: data.id, data })),
    removedIds: [],
  });

it('leaves one listener in StrictMode and none after unmount', () => {
  const manual = createManualSource();
  const { unmount } = renderHook(() => useTrackerData(manual.source), { wrapper: StrictMode });
  expect(manual.subscribeCount()).toBe(2);
  expect(manual.listeners.size).toBe(1);
  unmount();
  expect(manual.listeners.size).toBe(0);
});

it('keeps the last records while disconnected and does not duplicate them on reconnect', () => {
  const manual = createManualSource();
  const { result } = renderHook(() => useTrackerData(manual.source));
  expect(result.current).toMatchObject({ status: 'loading', hasLoaded: false });

  manual.emit((listener) => {
    sendMatches(listener);
    listener.onStatus('connected');
  });
  manual.emit((listener) => listener.onStatus('disconnected'));
  expect(result.current).toMatchObject({ status: 'disconnected', hasLoaded: true });
  expect(result.current.records.matches).toHaveLength(demoRecords.matches.length);

  manual.emit((listener) => {
    sendMatches(listener);
    listener.onStatus('connected');
  });
  expect(result.current.status).toBe('connected');
  expect(result.current.records.matches).toHaveLength(demoRecords.matches.length);
});

it('starts a clean subscription on retry', () => {
  const manual = createManualSource();
  const { result } = renderHook(() => useTrackerData(manual.source));
  manual.emit(sendMatches);
  manual.emit((listener) => listener.onStatus('error'));
  expect(result.current.status).toBe('error');

  act(() => result.current.retry());
  expect(manual.listeners.size).toBe(1);
  expect(result.current).toMatchObject({ status: 'loading', hasLoaded: false });
  expect(result.current.records.matches).toEqual([]);
});
