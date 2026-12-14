import { spawn } from 'node:child_process';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { envLeakReportSchema } from '../src/envLeaks.ts';
import { wcagReportSchema } from '../src/wcagButtons.ts';
import { ENV_CANARY, FIXTURE_DIR, makeWorkspace, prepareFixtureCopy, treeHash } from './helpers.ts';

const ENTRY = path.resolve(import.meta.dirname, '../src/index.ts');
const SECRET_VALUES = [ENV_CANARY, 'AKIAIOSFODNN7EXAMPLE', 'sk_test_FAKE', 'fake-api-key-0123456789'];

let base: string;
let cleanup: () => Promise<void>;
let root: string;
let fixtureHashBefore: string;

beforeAll(async () => {
  ({ base, cleanup } = await makeWorkspace());
  root = await prepareFixtureCopy(base);
  fixtureHashBefore = await treeHash(FIXTURE_DIR);
});

afterAll(() => cleanup());

async function connect(versionNegotiation?: { mode: { pin: string } }): Promise<{ client: Client; stderr: () => string }> {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [ENTRY],
    env: { ...(process.env as Record<string, string>), MCP_AUDIT_ROOT: root },
    stderr: 'pipe',
  });
  let stderr = '';
  transport.stderr?.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
  const client = new Client({ name: 'vitest-client', version: '1.0.0' }, versionNegotiation ? { versionNegotiation } : {});
  await client.connect(transport);
  return { client, stderr: () => stderr };
}

describe('MCP protocol over stdio (real SDK client, spawned server)', () => {
  let client: Client;
  let stderr: () => string;

  beforeAll(async () => {
    ({ client, stderr } = await connect());
  });

  afterAll(() => client.close());

  it('lists both tools with input and output JSON schemas', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(['audit_wcag_buttons', 'check_env_leaks']);
    for (const tool of tools) {
      expect(tool.description).toBeTruthy();
      expect(tool.inputSchema.properties).toHaveProperty('path');
      expect(tool.outputSchema?.properties).toHaveProperty('findings');
      expect(tool.annotations?.readOnlyHint).toBe(true);
    }
  });

  it('returns structuredContent matching the output schema plus text content', async () => {
    const env = await client.callTool({ name: 'check_env_leaks', arguments: { path: '.' } });
    expect(env.isError).toBeFalsy();
    const report = envLeakReportSchema.parse(env.structuredContent);
    expect(report.findings.map((f) => f.ruleId)).toContain('obsolete-heroku-url');
    expect(report.envFiles).toContainEqual({ file: '.env', gitignored: false });
    expect(env.content).toEqual([{ type: 'text', text: JSON.stringify(report, null, 2) }]);

    const wcag = await client.callTool({ name: 'audit_wcag_buttons', arguments: {} });
    expect(wcagReportSchema.parse(wcag.structuredContent).findings).toHaveLength(4);
  });

  it('returns recoverable isError results and keeps serving follow-up calls', async () => {
    for (const badPath of ['../outside', 'linked-outside', 'missing/dir', 'C:\\Windows']) {
      const result = await client.callTool({ name: 'check_env_leaks', arguments: { path: badPath } });
      expect(result.isError).toBe(true);
      expect(result.structuredContent).toBeUndefined();
      expect(result.content).toEqual([{ type: 'text', text: expect.stringMatching(/^check_env_leaks failed: /) }]);
    }
    const followUp = await client.callTool({ name: 'audit_wcag_buttons', arguments: { path: 'src/components' } });
    expect(followUp.isError).toBeFalsy();
  });

  it('rejects schema-invalid arguments through the SDK without running the handler', async () => {
    for (const args of [{ path: 42 }, { path: '' }, { maxFiles: 0 }, { maxFiles: 10_000 }]) {
      const result = await client.callTool({ name: 'check_env_leaks', arguments: args });
      expect(result.isError).toBe(true);
      expect(JSON.stringify(result.content)).toMatch(/Input validation error/);
    }
  });

  it('applies the maxFiles limit', async () => {
    const result = await client.callTool({ name: 'check_env_leaks', arguments: { maxFiles: 1 } });
    expect(envLeakReportSchema.parse(result.structuredContent).truncated).toBe(true);
  });

  it('treats an unknown tool as a protocol-level error', async () => {
    await expect(client.callTool({ name: 'run_shell', arguments: {} })).rejects.toThrow(/Tool run_shell not found/);
  });

  it('never leaks secret values in results or diagnostics', async () => {
    const result = await client.callTool({ name: 'check_env_leaks', arguments: {} });
    const everything = JSON.stringify(result) + stderr();
    for (const secret of SECRET_VALUES) expect(everything).not.toContain(secret);
    expect(stderr()).toMatch(/\[INFO\] mcp-audit-server listening on stdio/);
  });
});

describe('MCP 2026-07-28 era', () => {
  it('serves a client pinned to the 2026-07-28 protocol', async () => {
    const { client } = await connect({ mode: { pin: '2026-07-28' } });
    try {
      expect(client.getProtocolEra()).toBe('modern');
      const result = await client.callTool({ name: 'audit_wcag_buttons', arguments: { path: 'src' } });
      expect(wcagReportSchema.parse(result.structuredContent).findings).toHaveLength(4);
      const error = await client.callTool({ name: 'audit_wcag_buttons', arguments: { path: '../x' } });
      expect(error.isError).toBe(true);
    } finally {
      await client.close();
    }
  });
});

describe('raw stdio framing', () => {
  it('writes only newline-delimited JSON-RPC 2.0 frames to stdout and logs to stderr', async () => {
    const child = spawn(process.execPath, [ENTRY], { env: { ...process.env, MCP_AUDIT_ROOT: root } });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));

    const frames = [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'raw', version: '0' } } },
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'check_env_leaks', arguments: { path: '..' } } },
      { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'check_env_leaks', arguments: {} } },
    ];
    for (const frame of frames) child.stdin.write(`${JSON.stringify(frame)}\n`);

    await expect.poll(() => stdout.split('\n').filter(Boolean).length, { timeout: 10_000 }).toBe(4);
    child.stdin.end();
    await new Promise((resolve) => child.once('exit', resolve));

    const messages = stdout.trimEnd().split('\n').map((line) => JSON.parse(line) as { jsonrpc: string; id: number; result: Record<string, unknown> });
    expect(messages.every((message) => message.jsonrpc === '2.0')).toBe(true);
    expect(messages.map((message) => message.id)).toEqual([1, 2, 3, 4]);
    expect(messages[2]?.result.isError).toBe(true);
    expect(messages[3]?.result.structuredContent).toBeDefined();
    expect(stdout).not.toContain('[INFO]');
    expect(stderr).toContain('[INFO]');
    for (const secret of SECRET_VALUES) expect(stdout + stderr).not.toContain(secret);
  });
});

describe('read-only guarantee', () => {
  it('leaves the audited copy and the committed fixture unchanged', async () => {
    const before = await treeHash(root);
    const { client } = await connect();
    await client.callTool({ name: 'check_env_leaks', arguments: {} });
    await client.callTool({ name: 'audit_wcag_buttons', arguments: {} });
    await client.close();
    expect(await treeHash(root)).toBe(before);
    expect(await treeHash(FIXTURE_DIR)).toBe(fixtureHashBefore);
  });
});
