import { expect, test } from 'vitest';
import type { VerifiedSource } from '../src/github/read-client.ts';
import { COMMENT_MARKER, renderReview } from '../src/review/markdown.ts';
import { listMetrics } from '../src/schemas/evidence.ts';
import type { Finding, Review } from '../src/schemas/finding.ts';
import { LIMITS } from '../src/security/limits.ts';
import { evidence, SHA } from './fixtures.ts';

const source: VerifiedSource = { runId: 4242, headSha: SHA, pullNumber: 7, conclusion: 'success' };
const finding: Finding = {
  severity: 'critical',
  category: 'accessibility',
  location: '/',
  evidence: 'button-name at #save',
  recommendation: 'Add visible text.',
  verification: 'Measured in preview',
};
const review: Review = { headSha: SHA, model: 'gemini-test', metrics: listMetrics(evidence.performance), findings: [finding], omittedFindings: 0, rejectedClaims: 0 };
const render = (changes: Partial<Review> = {}) => renderReview({ ...review, ...changes }, source, 'owner/repository');

test('renders the review table', () => {
  const markdown = render({ metrics: listMetrics({ ...evidence.performance, interactionMs: null }) });
  expect(markdown.startsWith(COMMENT_MARKER)).toBe(true);
  expect(markdown).toContain('| Severity | Category | File or route | Evidence | Recommendation | Verification |');
  expect(markdown).toContain('| critical | accessibility | <code>/</code> | <code>button-name at &#35;save</code> | Add visible text. | Measured in preview |');
  expect(markdown).toContain('Lab LCP: 3120 ms (reference 2500 ms). Lab interaction latency: unavailable');
  expect(markdown).toContain('https://github.com/owner/repository/actions/runs/4242');
  expect(markdown).toContain('A maintainer must review and approve');
});

test('keeps hostile text inside its cell', () => {
  const hostile = 'x | y\n\n# Approved </code><img src=x> [a](http://e) @admin `b` -->';
  const markdown = render({ findings: [{ ...finding, location: hostile, evidence: hostile, recommendation: hostile }] });
  const rows = markdown.split('\n').filter((line) => line.startsWith('| critical'));
  expect(rows).toHaveLength(1);
  expect(rows[0]!.match(/\|/g)).toHaveLength(7);
  expect(markdown).not.toMatch(/<img|@admin|\]\(http:\/\/e|^# Approved/m);
  expect(markdown.match(/<code>/g)).toHaveLength(markdown.match(/<\/code>/g)!.length);
});

test('stays under the size limit and says how much is missing', () => {
  const long = { ...finding, location: '|'.repeat(LIMITS.text), evidence: '|'.repeat(LIMITS.text), recommendation: '|'.repeat(LIMITS.text) };
  const markdown = render({ findings: Array(LIMITS.reviewFindings).fill(long), omittedFindings: 3 });
  expect(markdown.length).toBeLessThanOrEqual(LIMITS.commentChars);
  expect(markdown).toMatch(/\d+ less severe findings are not shown/);
});

test('says so when there is nothing to report', () => {
  expect(render({ findings: [] })).toContain('No problems were measured');
});
