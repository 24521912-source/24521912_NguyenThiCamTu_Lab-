/**
 * Live check, not part of CI. Starts the MCP server on this machine and lets Gemini review fixture evidence
 * through a public HTTPS address. It prints what really arrived at the server, so the Origin question is
 * answered by data.
 *
 *   1. cloudflared tunnel --url http://127.0.0.1:8787
 *   2. Set GEMINI_API_KEY, MCP_AUTH_TOKEN, MCP_ALLOWED_ORIGINS and MCP_PUBLIC_URL (https://<tunnel>/mcp) in .env
 *   3. npm run smoke:gemini
 */
import { GoogleGenAI } from '@google/genai';
import { loadConfig } from '../src/config.ts';
import { createApp } from '../src/http/app.ts';
import { createServer } from '../src/mcp/server.ts';
import { renderReview } from '../src/review/markdown.ts';
import { synthesize } from '../src/review/synthesize.ts';
import { buildReview } from '../src/review/validate.ts';
import { createFakeGitHub, REPOSITORY, RUN_ID } from '../tests/fake-github.ts';
import { SHA } from '../tests/fixtures.ts';

const { GEMINI_API_KEY: apiKey, GEMINI_MODEL: model = 'gemini-3.8-flash', MCP_PUBLIC_URL: publicUrl } = process.env;
if (!apiKey || !publicUrl?.startsWith('https://')) throw new Error('Set GEMINI_API_KEY and an https MCP_PUBLIC_URL in .env.');

const config = loadConfig({
  ...process.env,
  MCP_ALLOWED_HOSTS: new URL(publicUrl).host,
  GITHUB_REPOSITORY: REPOSITORY,
  GITHUB_READ_TOKEN: 'unused',
});
const { client: github } = createFakeGitHub();
const app = createApp(config, () => createServer(github));
const received: Record<string, unknown>[] = [];
app.prependListener('request', (request, response) => {
  const { origin = null, authorization, 'mcp-protocol-version': version = null, 'mcp-method': method = null } = request.headers;
  response.on('finish', () => received.push({ status: response.statusCode, origin, hasToken: Boolean(authorization), version, method }));
});
await new Promise<void>((resolve) => app.listen(config.PORT, '127.0.0.1', resolve));

try {
  const source = await github.resolveSource(RUN_ID, SHA);
  const mcp = { url: publicUrl, token: config.MCP_AUTH_TOKEN, origin: config.MCP_ALLOWED_ORIGINS[0]! };
  const answer = await synthesize({ client: new GoogleGenAI({ apiKey }), model, mcp }, source);
  console.log(answer);
  console.log(renderReview(buildReview(answer, model, await github.loadDiff(source), await github.loadEvidence(source)), source, REPOSITORY));
} finally {
  console.log('Requests that reached the MCP server:');
  console.table(received);
  app.closeAllConnections();
  app.close();
}
