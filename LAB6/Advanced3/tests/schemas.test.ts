import { describe, expect, test } from 'vitest';
import { evidenceSchema, parseEvidence } from '../src/schemas/evidence.ts';
import { modelReviewSchema, sortFindings, type Finding } from '../src/schemas/finding.ts';
import { LIMITS } from '../src/security/limits.ts';
import { evidence } from './fixtures.ts';

const [finding] = evidence.accessibility.findings;

describe('evidence', () => {
  test('accepts valid evidence unchanged', () => {
    expect(parseEvidence(JSON.stringify(evidence))).toEqual(evidence);
  });

  test.each([
    ['unknown field', { ...evidence, prNumber: 7 }],
    ['short SHA', { ...evidence, headSha: 'abc123' }],
    ['absolute URL as route', { ...evidence, route: 'https://evil.example/' }],
    ['negative metric', { ...evidence, performance: { ...evidence.performance, lcpMs: -1 } }],
    ['metric as text', { ...evidence, performance: { ...evidence.performance, lcpMs: '3120' } }],
    ['lab data relabelled as field data', { ...evidence, performance: { ...evidence.performance, kind: 'p75' } }],
    ['too many findings', { ...evidence, accessibility: { ...evidence.accessibility, findings: Array(LIMITS.accessibilityFindings + 1).fill(finding) } }],
    ['oversized text', { ...evidence, accessibility: { ...evidence.accessibility, ariaSnapshot: 'x'.repeat(LIMITS.ariaSnapshot + 1) } }],
  ])('rejects %s', (_name, value) => {
    expect(evidenceSchema.safeParse(value).success).toBe(false);
  });

  test('rejects an oversized body and malformed JSON', () => {
    expect(() => parseEvidence(' '.repeat(LIMITS.evidenceBytes + 1))).toThrow('larger than the limit');
    expect(() => parseEvidence('{')).toThrow(SyntaxError);
  });

  test('redacts text again on the trusted side', () => {
    const token = `ghp_${'a1'.repeat(18)}`;
    const dirty = { ...evidence, accessibility: { ...evidence.accessibility, ariaSnapshot: `- text: ${token}` } };
    expect(parseEvidence(JSON.stringify(dirty)).accessibility.ariaSnapshot).toBe('- text: [REDACTED]');
  });
});

describe('findings', () => {
  test('rejects extra model fields, so a model cannot add its own numbers', () => {
    const claim = { evidence_id: 'perf-lcp', category: 'performance', severity: 'high', recommendation: 'Preload the image.' };
    expect(modelReviewSchema.safeParse({ findings: [claim] }).success).toBe(true);
    expect(modelReviewSchema.safeParse({ findings: [{ ...claim, lcp_ms: 9000 }] }).success).toBe(false);
    expect(modelReviewSchema.safeParse({ findings: [{ ...claim, severity: 'blocker' }] }).success).toBe(false);
  });

  test('orders findings the same way for any input order', () => {
    const row = (severity: Finding['severity'], location: string): Finding => ({
      location, severity, category: 'change', evidence: 'e', recommendation: 'r', verification: 'Needs maintainer check',
    });
    const rows = [row('low', 'a'), row('critical', 'b'), row('critical', 'a'), row('medium', 'c')];
    const sorted = sortFindings(rows);
    expect(sorted.map((f) => f.severity + f.location)).toEqual(['criticala', 'criticalb', 'mediumc', 'lowa']);
    expect(sortFindings([...rows].reverse())).toEqual(sorted);
  });
});
