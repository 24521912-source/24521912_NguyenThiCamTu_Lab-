// Live smoke check: real Playwright MCP over Streamable HTTP (local loopback endpoint) against the fixture.
import { startFixtureServer } from '../../fixture/server.ts';
import { PRISTINE_FIXTURE_DIR } from '../../fixture/workspace.ts';
import { collectA11yEvidence } from '../playwright/index.ts';
import { assertApprovedEndpoint, connectPlaywrightHttp, startPlaywrightHttpServer } from './index.ts';

const fixture = await startFixtureServer(PRISTINE_FIXTURE_DIR);
const server = await startPlaywrightHttpServer(fixture.origin);
let failed = false;
try {
  console.log(`Streamable HTTP endpoint (launched locally, explicitly approved): ${server.endpoint}`);
  for (const bad of ['http://203.0.113.5/mcp', 'https://user:pw@mcp.example/mcp', 'https://unlisted.example/mcp']) {
    try {
      assertApprovedEndpoint(bad, [server.endpoint]);
      failed = true;
    } catch (error) {
      console.log(`Rejected endpoint as expected: ${(error as Error).message}`);
    }
  }
  const client = await connectPlaywrightHttp(fixture.origin, server.endpoint, [server.endpoint]);
  try {
    console.log(`Advertised over HTTP: ${client.advertised.length} tools; allowlisted: ${client.allowed.join(', ')}`);
    const evidence = await collectA11yEvidence(client, `${fixture.origin}/`);
    console.log(JSON.stringify(evidence.findings, null, 2));
    if (!evidence.findings.some((f) => f.issue === 'missing-accessible-name')) failed = true;
  } finally {
    await client.close();
  }
} finally {
  await server.close();
  await fixture.close();
}
console.log(failed ? 'SMOKE FAILED' : 'SMOKE PASSED (live Streamable HTTP MCP)');
process.exitCode = failed ? 1 : 0;
