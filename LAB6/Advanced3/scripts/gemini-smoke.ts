/**
 * Live check, not part of CI. Starts the MCP server on this machine and lets Gemini call it through a
 * public HTTPS address. GitHub is replaced by fixture data. It prints what really arrived at the server, so the Origin question is answered by data.
 *
 *   1. cloudflared tunnel --url http://127.0.0.1:8787
 *   2. Set GEMINI_API_KEY, MCP_AUTH_TOKEN, MCP_ALLOWED_ORIGINS and MCP_PUBLIC_URL (https://<tunnel>/mcp) in .env
 *   3. npm run smoke:gemini
 */
import { GoogleGenAI } from '@google/genai';
import { loadConfig } from '../src/config.ts';
import { createApp } from '../src/http/app.ts';
import { createServer } from '../src/mcp/server.ts';
import { createFakeGitHub, REPOSITORY, RUN_ID } from '../tests/fake-github.ts';
import { SHA } from '../tests/fixtures.ts';

const { GEMINI_API_KEY: apiKey, GEMINI_MODEL: model = 'gemini-3.8-flash', MCP_PUBLIC_URL: publicUrl } = process.env;
if (!apiKey || !publicUrl?.startsWith('https://')) throw new Error('Set GEMINI_API_KEY and an https MCP_PUBLIC_URL in .env.');

const config = loadConfig({ ...process.env, MCP_ALLOWED_HOSTS: new URL(publicUrl).host, GITHUB_REPOSITORY: REPOSITORY, GITHUB_READ_TOKEN: 'unused' });
const app = createApp(config, () => createServer(createFakeGitHub().client));
const received: Record<string, unknown>[] = [];
app.prependListener('request', (request, response) => {
  const { origin = null, authorization, 'mcp-protocol-version': version = null, 'mcp-method': method = null } = request.headers;
  response.on('finish', () => received.push({ status: response.statusCode, origin, hasToken: Boolean(authorization), version, method }));
});
await new Promise<void>((resolve) => app.listen(config.PORT, '127.0.0.1', resolve));

try {
  const interaction = await new GoogleGenAI({ apiKey }).interactions.create(
    {
      model,
      store: false,
      automatic_continuation: false,
      input: `Call get_accessibility_findings with run_id ${RUN_ID} and head_sha "${SHA}" and reply with the number of findings.`,
      tools: [
        {
          type: 'mcp_server',
          name: 'pr_evidence',
          url: publicUrl,
          headers: { Authorization: `Bearer ${config.MCP_AUTH_TOKEN}`, Origin: config.MCP_ALLOWED_ORIGINS[0]! },
          allowed_tools: [{ mode: 'auto', tools: ['get_accessibility_findings'] }],
        },
      ],
      generation_config: { max_output_tokens: 1024 },
    },
    { timeout_ms: 60_000, retries: { strategy: 'none' } },
  );
  const called = interaction.steps?.some((step) => step.type === 'mcp_server_tool_call') ?? false;
  console.log({ model, status: interaction.status, steps: interaction.steps?.map((step) => step.type), output: interaction.output_text });
  if (interaction.status !== 'completed' || !called) process.exitCode = 1;
} finally {
  console.log('Requests that reached the MCP server:');
  console.table(received);
  app.closeAllConnections();
  app.close();
}
