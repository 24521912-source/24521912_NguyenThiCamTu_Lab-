import type { VerifiedSource } from '../github/read-client.ts';
import type { Review } from '../schemas/finding.ts';
import { LIMITS } from '../security/limits.ts';

/** Identifies the bot's own comment, so a new run updates it. */
export const COMMENT_MARKER = '<!-- mcp-pr-reviewer -->';

/** Turns every character with a meaning in Markdown or HTML into an entity. */
function escapeText(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/[&<>"'`|\\*_~[\]()#!@:]/g, (character) => `&#${character.charCodeAt(0)};`);
}
/** GitHub creates no links, mentions or issue references inside code. */
const code = (text: string) => `<code>${escapeText(text)}</code>`;

export function renderReview(review: Review, source: VerifiedSource, repository: string): string {
  const metrics = review.metrics.map(({ name, valueMs, referenceMs }) =>
    `${name}: ${valueMs === null ? 'unavailable' : `${valueMs} ms`} (reference ${referenceMs} ms)`,
  );
  const head = [
    COMMENT_MARKER,
    '## Automated pull request review',
    '',
    `Commit ${code(review.headSha.slice(0, 12))}, [evidence run](https://github.com/${repository}/actions/runs/${source.runId}), run result: ${code(source.conclusion ?? 'unknown')}`,
    '',
  ];
  const rows = review.findings.map((finding) =>
    [finding.severity, finding.category, code(finding.location), code(finding.evidence), escapeText(finding.recommendation), finding.verification].join(' | '),
  );

  const shown: string[] = [];
  let size = 2_000; // Room for the fixed text around the table.
  for (const row of rows) {
    size += row.length + 5;
    if (size > LIMITS.commentChars) break;
    shown.push(`| ${row} |`);
  }
  const hidden = review.omittedFindings + rows.length - shown.length;

  const table = shown.length > 0
    ? ['| Severity | Category | File or route | Evidence | Recommendation | Verification |', '|---|---|---|---|---|---|', ...shown]
    : ['No problems were measured in the preview, and the model raised no concerns.'];
  return [
    ...head,
    ...table,
    '',
    ...(hidden > 0 ? [`${hidden} less severe findings are not shown.`, ''] : []),
    `${metrics.join('. ')}. One synthetic lab run, not real-user p75 data.`,
    '',
    `Recommendations: ${code(review.model)}. Model claims rejected because the evidence did not support them: ${review.rejectedClaims}.`,
    '',
    '**A maintainer must review and approve this pull request.** This bot cannot approve, merge or change code.',
    '',
  ].join('\n');
}
