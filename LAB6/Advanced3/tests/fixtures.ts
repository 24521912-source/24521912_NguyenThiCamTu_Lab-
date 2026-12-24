import type { Evidence } from '../src/schemas/evidence.ts';

export const SHA = 'a'.repeat(40);

export const evidence: Evidence = {
  schemaVersion: 1,
  headSha: SHA,
  route: '/',
  accessibility: {
    findings: [{ id: 'a11y-1', rule: 'button-name', impact: 'critical', target: '#save', message: 'Buttons must have discernible text' }],
    ariaSnapshot: '- heading "Tasks" [level=1]\n- button',
    blockedRequests: 0,
    truncated: false,
  },
  performance: {
    kind: 'synthetic-lab',
    note: 'One local lab run. These are not real-user p75 values, and interactionMs is not INP.',
    lcpMs: 3120,
    interactionMs: 240,
    longestTaskMs: null,
    traceEvents: 900,
  },
};
