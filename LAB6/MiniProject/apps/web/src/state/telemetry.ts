import { useSyncExternalStore } from 'react';

/** Page measurements shown in the HUD. They never leave the browser. */
export interface Telemetry {
  liveEvents: number;
  largestBatch: number;
  /** Database commit to arrival in this page. Depends on the clocks of both machines. */
  latencyMs: number | null;
  /** Frames per second that the browser presented for the playing reel. */
  videoFps: number | null;
}

/**
 * An atom: one value outside React that components read through a selector and that renders
 * only the readers whose selected value changed. The assignment names Recoil for this, but
 * its last release (0.7.7) crashes on React 19.
 */
function createAtom<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (update: (current: T) => T) => {
      value = update(value);
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export const telemetryAtom = createAtom<Telemetry>({ liveEvents: 0, largestBatch: 0, latencyMs: null, videoFps: null });

/** `select` must return a primitive or a stable reference. */
export function useTelemetry<R>(select: (telemetry: Telemetry) => R): R {
  return useSyncExternalStore(telemetryAtom.subscribe, () => select(telemetryAtom.get()));
}

export function recordBatch(committedAt: readonly string[], now = Date.now()): void {
  const latest = committedAt.at(-1);
  if (latest === undefined) return;
  telemetryAtom.set((current) => ({
    ...current,
    liveEvents: current.liveEvents + committedAt.length,
    largestBatch: Math.max(current.largestBatch, committedAt.length),
    latencyMs: Math.max(0, now - Date.parse(latest)),
  }));
}

export const recordVideoFps = (videoFps: number | null) => telemetryAtom.set((current) => ({ ...current, videoFps }));
