import * as z from 'zod';
import { LIMITS } from '../security/limits.ts';
import { metricSchema, safeText, shaSchema } from './evidence.ts';

export const CATEGORIES = ['accessibility', 'performance', 'change'] as const;
export const SEVERITIES = ['critical', 'high', 'medium', 'low'] as const;

/** What the model may return. It points to an evidence item and cannot restate or change the measurement. */
export const modelReviewSchema = z.strictObject({
  findings: z
    .array(
      z.strictObject({
        evidence_id: z.string().max(20),
        category: z.enum(CATEGORIES),
        severity: z.enum(SEVERITIES),
        recommendation: z.string().min(1).max(LIMITS.text),
      }),
    )
    .max(LIMITS.reviewFindings),
});

/** One row of the review table. Location and evidence are copied from the evidence, not from the model. */
export const findingSchema = z.strictObject({
  location: safeText(LIMITS.text),
  category: z.enum(CATEGORIES),
  severity: z.enum(SEVERITIES),
  evidence: safeText(LIMITS.text),
  recommendation: safeText(LIMITS.text),
  verification: z.enum(['Measured in preview', 'Needs maintainer check']),
});

export const reviewSchema = z.strictObject({
  headSha: shaSchema,
  model: z.string().regex(/^[\w.-]{1,60}$/),
  metrics: z.array(metricSchema).max(2),
  findings: z.array(findingSchema).max(LIMITS.reviewFindings),
  /** Findings above the row limit. The least severe ones are left out. */
  omittedFindings: z.int().nonnegative(),
  /** Model claims that did not match the evidence. */
  rejectedClaims: z.int().nonnegative(),
});

export type ModelReview = z.infer<typeof modelReviewSchema>;
export type Finding = z.infer<typeof findingSchema>;
export type Review = z.infer<typeof reviewSchema>;

/** Same input, same order: most severe first, then category, location and evidence. */
export function sortFindings(findings: readonly Finding[]): Finding[] {
  const key = (f: Finding) => [SEVERITIES.indexOf(f.severity), CATEGORIES.indexOf(f.category), f.location, f.evidence].join('\u0000');
  return [...findings].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}
