import * as z from 'zod';
import { LIMITS } from '../security/limits.ts';
import { redact } from '../security/redact.ts';

/** Untrusted text: bounded, then cleaned again even if the producer already did it. */
export const safeText = (max: number) => z.string().max(max).overwrite(redact);

export const shaSchema = z.string().regex(/^[0-9a-f]{40}$/, 'Expected a full lowercase commit SHA.');
const milliseconds = z.number().nonnegative().max(600_000);

export const accessibilitySchema = z.strictObject({
  findings: z
    .array(
      z.strictObject({
        id: z.string().regex(/^a11y-\d{1,3}$/),
        rule: z.string().regex(/^[a-z0-9-]{1,60}$/),
        impact: z.enum(['critical', 'serious', 'moderate', 'minor']),
        target: safeText(LIMITS.shortText),
        message: safeText(LIMITS.text),
      }),
    )
    .max(LIMITS.accessibilityFindings),
  ariaSnapshot: safeText(LIMITS.ariaSnapshot),
  blockedRequests: z.int().nonnegative(),
  truncated: z.boolean(),
});

export const performanceSchema = z.strictObject({
  kind: z.literal('synthetic-lab'),
  note: z.literal('One local lab run. These are not real-user p75 values, and interactionMs is not INP.'),
  /** null means that the browser reported no value. It never means zero. */
  lcpMs: milliseconds.nullable(),
  interactionMs: milliseconds.nullable(),
  longestTaskMs: milliseconds.nullable(),
  traceEvents: z.int().nonnegative(),
});

/** The artifact of the unprivileged job. It carries no PR number or URL, because nobody may trust one from here. */
export const evidenceSchema = z.strictObject({
  schemaVersion: z.literal(1),
  headSha: shaSchema,
  route: z.string().regex(/^\/[\w/.-]{0,100}$/),
  accessibility: accessibilitySchema,
  performance: performanceSchema,
});

/** Read from the GitHub API, but file names are still chosen by the PR author. */
export const diffSchema = z.strictObject({
  headSha: shaSchema,
  files: z
    .array(
      z.strictObject({
        id: z.string().regex(/^file-\d{1,3}$/),
        path: safeText(LIMITS.text),
        status: z.enum(['added', 'removed', 'modified', 'renamed', 'copied', 'changed', 'unchanged']),
        additions: z.int().nonnegative(),
        deletions: z.int().nonnegative(),
      }),
    )
    .max(LIMITS.changedFiles),
  truncated: z.boolean(),
});

export type Evidence = z.infer<typeof evidenceSchema>;
export type AccessibilityEvidence = z.infer<typeof accessibilitySchema>;
export type PerformanceEvidence = z.infer<typeof performanceSchema>;
export type DiffMetadata = z.infer<typeof diffSchema>;

/** Parses an artifact body. The size is checked before the JSON is parsed. */
export function parseEvidence(body: string): Evidence {
  if (Buffer.byteLength(body) > LIMITS.evidenceBytes) throw new Error('The evidence is larger than the limit.');
  return evidenceSchema.parse(JSON.parse(body));
}

export const metricSchema = z.strictObject({
  id: z.enum(['perf-lcp', 'perf-interaction']),
  name: z.string(),
  valueMs: milliseconds.nullable(),
  /** Web Vitals "good" limit. It applies to field data, so here it is only a reference. */
  referenceMs: milliseconds,
});
export type Metric = z.infer<typeof metricSchema>;

export function listMetrics(performance: PerformanceEvidence): Metric[] {
  return [
    { id: 'perf-lcp', name: 'Lab LCP', valueMs: performance.lcpMs, referenceMs: 2_500 },
    { id: 'perf-interaction', name: 'Lab interaction latency', valueMs: performance.interactionMs, referenceMs: 200 },
  ];
}
