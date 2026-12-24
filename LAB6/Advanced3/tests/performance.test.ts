import { expect, test } from 'vitest';
import { summarizeTrace, type TraceEvent } from '../src/evidence/performance.ts';

const URL = 'http://127.0.0.1:4173/';
const TIMELINE = 'devtools.timeline';

function event(name: string, cat: string, fields: Partial<TraceEvent> = {}): TraceEvent {
  return { name, cat, ts: 0, dur: 0, pid: 1, tid: 1, args: {}, ...fields };
}
const paint = (ts: number, navigationId = 'n1', cat = `loading,${TIMELINE}`) =>
  event('largestContentfulPaint::Candidate', cat, { ts, args: { data: { navigationId, isOutermostMainFrame: true } } });
const timing = (interactionId: number, duration: number) => event('EventTiming', TIMELINE, { args: { data: { interactionId, duration } } });

const events = [
  event('thread_name', '__metadata', { args: { name: 'CrRendererMain' } }),
  event('navigationStart', 'blink.user_timing', { ts: 500, args: { data: { navigationId: 'n0', documentLoaderURL: 'about:blank' } } }),
  event('navigationStart', 'blink.user_timing', { ts: 1_000, args: { data: { navigationId: 'n1', documentLoaderURL: URL } } }),
  paint(11_000),
  paint(21_000),
  timing(0, 900),
  timing(7, 40),
  timing(7, 56.04),
  event('RunTask', TIMELINE, { dur: 80_000 }),
  event('RunTask', TIMELINE, { dur: 990_000, tid: 2 }),
];

test('uses the last paint, the slowest real interaction and the main thread', () => {
  expect(summarizeTrace(events, URL)).toMatchObject({ kind: 'synthetic-lab', lcpMs: 20, interactionMs: 56, longestTaskMs: 80, traceEvents: events.length });
});

test('ignores paints of other navigations and marks written by the page', () => {
  expect(summarizeTrace([...events, paint(900_000, 'n2'), paint(900_000, 'n1', 'blink.user_timing')], URL).lcpMs).toBe(20);
});

test('reports missing metrics as unavailable', () => {
  expect(summarizeTrace([], URL)).toMatchObject({ lcpMs: null, interactionMs: null, longestTaskMs: null });
});
