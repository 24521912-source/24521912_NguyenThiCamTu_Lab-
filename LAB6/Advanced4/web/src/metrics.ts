import { onINP } from 'web-vitals';

/** Read by e2e/performance.spec.ts. Nothing is sent to a server. */
export const metrics = {
  /** Calls to the state setter of the streamed text. */
  updates: 0,
  /** Renders of the streamed text that React committed. */
  commits: 0,
  /** Interaction to Next Paint of this page visit so far, in milliseconds. */
  inp: null as number | null,
};

declare global {
  interface Window {
    streamMetrics?: typeof metrics;
  }
}

export function startMetrics() {
  window.streamMetrics = metrics;
  // The default threshold of 40 ms would hide the difference between fast interactions.
  onINP(({ value }) => (metrics.inp = value), { reportAllChanges: true, durationThreshold: 16 });
}
