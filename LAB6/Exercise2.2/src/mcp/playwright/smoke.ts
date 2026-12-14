// Live smoke check: real @playwright/mcp server against the local seeded fixture.
import { startFixtureServer } from '../../fixture/server.ts';
import { PRISTINE_FIXTURE_DIR } from '../../fixture/workspace.ts';
import { PolicyViolation } from '../../security/policy.ts';
import { collectA11yEvidence, connectPlaywright } from './index.ts';

const fixture = await startFixtureServer(PRISTINE_FIXTURE_DIR);
const client = await connectPlaywright(fixture.origin);
let failed = false;
try {
  console.log(`Advertised tools (${client.advertised.length}): ${client.advertised.map((t) => t.name).join(', ')}`);
  console.log(`Allowlisted and advertised: ${client.allowed.join(', ')}`);
  try {
    await client.call('browser_evaluate', { function: '() => document.cookie' });
    failed = true;
    console.log('FAIL: browser_evaluate was not blocked');
  } catch (error) {
    console.log(`Blocked as expected: ${error instanceof PolicyViolation ? error.message : String(error)}`);
  }
  try {
    await client.call('browser_navigate', { url: 'https://example.com/' });
    failed = true;
    console.log('FAIL: external navigation was not blocked');
  } catch (error) {
    console.log(`Blocked as expected: ${(error as Error).message}`);
  }
  const evidence = await collectA11yEvidence(client, `${fixture.origin}/`);
  console.log('--- browser_snapshot (live) ---');
  console.log(evidence.snapshot);
  console.log('--- findings ---');
  console.log(JSON.stringify(evidence.findings, null, 2));
  if (!evidence.findings.some((f) => f.role === 'button' && f.issue === 'missing-accessible-name')) {
    failed = true;
    console.log('FAIL: seeded unlabeled button was not detected');
  }
} finally {
  await client.close();
  await fixture.close();
}
console.log(failed ? 'SMOKE FAILED' : 'SMOKE PASSED (live Playwright MCP)');
process.exitCode = failed ? 1 : 0;
