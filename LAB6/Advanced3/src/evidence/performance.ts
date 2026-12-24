import * as z from 'zod';
import { performanceSchema, type PerformanceEvidence } from '../schemas/evidence.ts';
import { openRoute, withPreview, type PreviewOptions } from './url-policy.ts';

/** The fields of a Chrome trace event that this module reads. */
const traceSchema = z.object({
  traceEvents: z.array(
    z.object({
      name: z.string(),
      cat: z.string().default(''),
      ts: z.number().default(0),
      dur: z.number().default(0),
      pid: z.number().default(0),
      tid: z.number().default(0),
      args: z
        .object({
          name: z.unknown(),
          data: z
            .object({
              navigationId: z.string(),
              documentLoaderURL: z.string(),
              isOutermostMainFrame: z.boolean(),
              interactionId: z.number(),
              duration: z.number(),
            })
            .partial()
            .catch({}),
        })
        .partial()
        .default({}),
    }),
  ),
});
export type TraceEvent = z.infer<typeof traceSchema>['traceEvents'][number];

const CATEGORIES = ['loading', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing'];
/** Time for late paints and for the browser to report the interaction. */
const SETTLE_MS = 500;

const round = (value: number) => Math.round(value * 10) / 10;
const maximum = (values: number[]) => (values.length > 0 ? round(values.reduce((a, b) => Math.max(a, b))) : null);

/** Reads the metrics from a trace. A metric that the trace does not contain is null, never zero. */
export function summarizeTrace(events: readonly TraceEvent[], url: string): PerformanceEvidence {
  const navigation = events.find((event) => event.name === 'navigationStart' && event.args.data?.documentLoaderURL === url);
  // A page can write its own marks, but only into the blink.user_timing category.
  const timeline = events.filter((event) => event.cat.includes('devtools.timeline'));
  const paint = timeline.findLast(
    ({ name, args: { data } }) =>
      name === 'largestContentfulPaint::Candidate' && data?.isOutermostMainFrame === true && data.navigationId === navigation?.args.data?.navigationId,
  );
  const interactions = timeline.filter(({ name, args: { data } }) => name === 'EventTiming' && (data?.interactionId ?? 0) > 0);
  const main = events.find((event) => event.name === 'thread_name' && event.args.name === 'CrRendererMain');
  const tasks = timeline.filter(({ name, pid, tid }) => name === 'RunTask' && pid === main?.pid && tid === main.tid);

  return performanceSchema.parse({
    kind: 'synthetic-lab',
    note: 'One local lab run. These are not real-user p75 values, and interactionMs is not INP.',
    lcpMs: navigation && paint ? round((paint.ts - navigation.ts) / 1000) : null,
    interactionMs: maximum(interactions.flatMap(({ args }) => args.data?.duration ?? [])),
    longestTaskMs: maximum(tasks.map((task) => task.dur / 1000)),
    traceEvents: events.length,
  });
}

/** Records a CDP trace while the page loads and its first button is clicked once. */
export function collectPerformance(options: PreviewOptions = {}): Promise<PerformanceEvidence> {
  return withPreview(options, async (page, url) => {
    const browser = page.context().browser()!;
    await browser.startTracing(page, { categories: CATEGORIES });
    await openRoute(page, url);
    await page.waitForTimeout(SETTLE_MS);

    const button = page.getByRole('button').first();
    if (await button.isVisible()) {
      // A button that cannot be clicked gives no interaction, which the summary reports as null.
      await button.click({ timeout: 2_000 }).catch(() => {});
      await page.waitForTimeout(SETTLE_MS);
    }
    const trace = traceSchema.parse(JSON.parse((await browser.stopTracing()).toString()));
    return summarizeTrace(trace.traceEvents, url);
  });
}
