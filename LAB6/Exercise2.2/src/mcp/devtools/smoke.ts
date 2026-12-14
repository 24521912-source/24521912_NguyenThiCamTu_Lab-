// Live smoke check: real chrome-devtools-mcp server against the local seeded fixture.
import { startFixtureServer } from '../../fixture/server.ts';
import { PRISTINE_FIXTURE_DIR } from '../../fixture/workspace.ts';
import { collectDiagnostics, connectDevtools } from './index.ts';

const fixture = await startFixtureServer(PRISTINE_FIXTURE_DIR);
const client = await connectDevtools(fixture.origin);
let failed = false;
try {
  console.log(`Advertised tools (${client.advertised.length}): ${client.advertised.map((t) => t.name).join(', ')}`);
  console.log(`Allowlisted and advertised: ${client.allowed.join(', ')}`);
  for (const [name, args] of [['evaluate_script', { pageId: 1, function: '() => 1' }], ['new_page', { url: 'https://example.com/' }]] as const) {
    try {
      await client.call(name, args);
      failed = true;
      console.log(`FAIL: ${name} was not blocked`);
    } catch (error) {
      console.log(`Blocked as expected: ${(error as Error).message}`);
    }
  }
  const diagnostics = await collectDiagnostics(client, `${fixture.origin}/`);
  console.log(JSON.stringify(diagnostics, null, 2));
  if (diagnostics.consoleErrors.length === 0) failed = true;
  if (!diagnostics.failedRequests.some((r) => r.url.endsWith('/api/missing-feed') && r.status === '404')) failed = true;
  console.log(`Metrics not observed in this trace: ${diagnostics.unavailableMetrics.join(', ') || 'none'}`);
} finally {
  await client.close();
  await fixture.close();
}
console.log(failed ? 'SMOKE FAILED' : 'SMOKE PASSED (live Chrome DevTools MCP)');
process.exitCode = failed ? 1 : 0;
