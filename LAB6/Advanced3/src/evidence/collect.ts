/** Entry point of the unprivileged job: HEAD_SHA=<sha> npm run collect */
import { mkdir, writeFile } from 'node:fs/promises';
import { parseEvidence, type Evidence } from '../schemas/evidence.ts';
import { collectAccessibility } from './accessibility.ts';
import { collectPerformance } from './performance.ts';

const evidence: Evidence = {
  schemaVersion: 1,
  headSha: process.env.HEAD_SHA ?? '',
  route: '/',
  // The two visits use separate browsers, so axe-core does not disturb the measurements.
  accessibility: await collectAccessibility(),
  performance: await collectPerformance(),
};
const body = JSON.stringify(evidence, null, 2);
parseEvidence(body);
await mkdir('evidence', { recursive: true });
await writeFile('evidence/evidence.json', body);
console.log(`Wrote evidence/evidence.json: ${evidence.accessibility.findings.length} accessibility findings, LCP ${evidence.performance.lcpMs ?? 'unavailable'} ms.`);
