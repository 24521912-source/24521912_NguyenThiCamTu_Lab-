/** Hard limits for untrusted data. Anything larger is rejected, not trimmed, on the trusted side. */
export const LIMITS = {
  evidenceBytes: 64 * 1024,
  shortText: 120,
  text: 300,
  ariaSnapshot: 4_000,
  accessibilityFindings: 50,
  changedFiles: 100,
  reviewFindings: 20,
  commentChars: 30_000,
  toolCalls: 6,
  synthesisMs: 120_000,
  outputTokens: 4_096,
} as const;
