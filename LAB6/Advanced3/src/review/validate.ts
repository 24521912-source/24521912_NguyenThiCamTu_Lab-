import { listMetrics, type DiffMetadata, type Evidence } from '../schemas/evidence.ts';
import { modelReviewSchema, reviewSchema, sortFindings, type Finding, type ModelReview, type Review } from '../schemas/finding.ts';
import { LIMITS } from '../security/limits.ts';
import { redact } from '../security/redact.ts';

type Claim = ModelReview['findings'][number];
type EvidenceItem = Omit<Finding, 'recommendation' | 'severity'> & {
  /** Set for measured problems. The model cannot raise or lower it. */
  severity: Finding['severity'] | null;
};

const IMPACT_SEVERITY = { critical: 'critical', serious: 'high', moderate: 'medium', minor: 'low' } as const;
const NO_ADVICE = 'The model gave no usable recommendation.';

/** Everything a finding may refer to. Metrics inside the reference value are not problems, so they are not listed. */
function indexEvidence(diff: DiffMetadata, evidence: Evidence): Map<string, EvidenceItem> {
  const items = new Map<string, EvidenceItem>();
  for (const finding of evidence.accessibility.findings) {
    items.set(finding.id, {
      location: evidence.route,
      category: 'accessibility',
      severity: IMPACT_SEVERITY[finding.impact],
      evidence: `${finding.rule} at ${finding.target}: ${finding.message}`.slice(0, LIMITS.text),
      verification: 'Measured in preview',
    });
  }
  for (const { id, name, valueMs, referenceMs } of listMetrics(evidence.performance)) {
    if (valueMs === null || valueMs <= referenceMs) continue;
    items.set(id, {
      location: evidence.route,
      category: 'performance',
      severity: valueMs > 2 * referenceMs ? 'high' : 'medium',
      evidence: `${name} ${valueMs} ms, reference ${referenceMs} ms`,
      verification: 'Measured in preview',
    });
  }
  for (const file of diff.files) {
    items.set(file.id, {
      location: file.path,
      category: 'change',
      severity: null,
      evidence: `${file.status}, +${file.additions} -${file.deletions}`,
      verification: 'Needs maintainer check',
    });
  }
  return items;
}

/** Advice may not carry links, mentions or a number that the evidence does not contain. */
function isSupportedAdvice(advice: string, item: EvidenceItem): boolean {
  if (/:\/\/|www\.|@/i.test(advice)) return false;
  const known: string[] = `${item.location} ${item.evidence}`.match(/\d+(?:\.\d+)?/g) ?? [];
  // Digits inside a name such as h2 are not measurements.
  const used = advice.match(/(?<![A-Za-z\d.])\d+(?:\.\d+)?/g) ?? [];
  return used.every((number) => known.includes(number));
}

/**
 * Builds the review from the evidence and uses the model only for advice and for remarks about changed files.
 * Every measured problem is listed even if the model leaves it out, so injected text cannot hide one.
 */
export function buildReview(modelOutput: string, model: string, diff: DiffMetadata, evidence: Evidence): Review {
  const { findings: claims } = modelReviewSchema.parse(JSON.parse(modelOutput));
  const items = indexEvidence(diff, evidence);
  const accepted = new Map<string, Claim>();
  for (const claim of claims) {
    const item = items.get(claim.evidence_id);
    if (item?.category === claim.category && !accepted.has(claim.evidence_id) && isSupportedAdvice(claim.recommendation, item)) {
      accepted.set(claim.evidence_id, claim);
    }
  }

  const findings: Finding[] = [];
  for (const [id, item] of items) {
    const claim = accepted.get(id);
    const severity = item.severity ?? claim?.severity;
    if (severity) findings.push({ ...item, severity, recommendation: redact(claim?.recommendation ?? NO_ADVICE) });
  }
  const sorted = sortFindings(findings);
  return reviewSchema.parse({
    headSha: evidence.headSha,
    model,
    metrics: listMetrics(evidence.performance),
    findings: sorted.slice(0, LIMITS.reviewFindings),
    omittedFindings: Math.max(0, sorted.length - LIMITS.reviewFindings),
    rejectedClaims: claims.length - accepted.size,
  });
}
