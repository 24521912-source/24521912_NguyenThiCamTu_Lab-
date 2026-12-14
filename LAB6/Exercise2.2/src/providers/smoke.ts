// Live Gemini smoke check. Runs only when GEMINI_API_KEY is configured server-side (for example in an ignored .env).
import { GoogleGenAI } from '@google/genai';
import { runQaAgent } from '../agent/qaAgent.ts';
import { loadGeminiConfig } from '../config/env.ts';
import { startFixtureServer } from '../fixture/server.ts';
import { PRISTINE_FIXTURE_DIR } from '../fixture/workspace.ts';
import { connectPlaywrightHttp, startPlaywrightHttpServer } from '../mcp/http/index.ts';
import { PatchService } from '../patch/patch.ts';
import { createGeminiModel } from './gemini.ts';

const config = loadGeminiConfig();
if (!config) {
  console.log('SKIPPED: GEMINI_API_KEY is not configured. The live Gemini integration is UNVERIFIED.');
  process.exit(0);
}

const genai = new GoogleGenAI({ apiKey: config.apiKey });
const info = await genai.models.get({ model: config.model });
console.log(`Model available: ${info.name ?? config.model}`);

const fixture = await startFixtureServer(PRISTINE_FIXTURE_DIR);
const server = await startPlaywrightHttpServer(fixture.origin);
const client = await connectPlaywrightHttp(fixture.origin, server.endpoint, [server.endpoint]);
try {
  const result = await runQaAgent({
    model: createGeminiModel(genai.models, config.model),
    clients: [client],
    // Read-only smoke: no file is allowlisted, so any patch proposal is rejected.
    patches: new PatchService(PRISTINE_FIXTURE_DIR, []),
    prompt: `Inspect ${fixture.origin}/ for accessibility problems using browser_navigate and browser_snapshot. Do not propose patches. Report findings briefly.`,
    maxSteps: 6,
  });
  console.log(JSON.stringify({ stopReason: result.stopReason, steps: result.steps, toolCalls: result.toolCalls }, null, 2));
  console.log(`Model report:\n${result.text}`);
  console.log(result.toolCalls.includes('browser_snapshot') ? 'SMOKE PASSED (live Gemini + Streamable HTTP MCP)' : 'SMOKE FAILED: no snapshot was taken');
  process.exitCode = result.toolCalls.includes('browser_snapshot') ? 0 : 1;
} finally {
  await client.close();
  await server.close();
  await fixture.close();
}
