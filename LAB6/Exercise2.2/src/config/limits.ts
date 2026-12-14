/** Host-enforced budgets for the QA agent. The step budget never exceeds 20 (Lab 6, page 14). */
export const LIMITS = {
  maxSteps: 20,
  runTimeoutMs: 120_000,
  toolTimeoutMs: 30_000,
  maxToolOutputChars: 12_000,
  maxConsecutiveToolErrors: 3,
} as const;
