import type { AddressInfo } from 'node:net';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createApp } from '../src/http/app.ts';
import { createServer, SERVER_INFO } from '../src/mcp/server.ts';
import { SHA } from './fixtures.ts';

const MODERN = '2026-07-28';
const app = createApp(createServer);
let url: string;

beforeAll(async () => {
  await new Promise<void>((resolve) => app.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(app.address() as AddressInfo).port}/mcp`;
});
afterAll(() => app.close());

function post(body: unknown, headers: Record<string, string> = {}) {
  return fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

/** A 2026-07-28 request: the version and client facts travel with every request. */
function modern(method: string, params: Record<string, unknown> = {}, version = MODERN) {
  const _meta = {
    'io.modelcontextprotocol/protocolVersion': version,
    'io.modelcontextprotocol/clientInfo': { name: 'raw', version: '1' },
    'io.modelcontextprotocol/clientCapabilities': {},
  };
  return { jsonrpc: '2.0', id: 1, method, params: { ...params, _meta } };
}

async function connect(mode: 'modern' | 'legacy') {
  const client = new Client({ name: 'test', version: '1' }, mode === 'modern' ? { versionNegotiation: { mode: { pin: MODERN } } } : {});
  await client.connect(new StreamableHTTPClientTransport(new URL(url)));
  return client;
}

describe('SDK client', () => {
  test.each(['modern', 'legacy'] as const)('discovers, lists and calls tools (%s era)', async (mode) => {
    const client = await connect(mode);
    expect(client.getServerVersion()).toMatchObject(SERVER_INFO);
    if (mode === 'modern') expect(client.getNegotiatedProtocolVersion()).toBe(MODERN);
    else expect(client.getNegotiatedProtocolVersion()).toMatch(/^2025-/);

    const { tools } = await client.listTools();
    expect(tools.length).toBeGreaterThan(0);
    for (const tool of tools) expect(tool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });

    const result = await client.callTool({ name: 'get_fixture_summary', arguments: { head_sha: SHA } });
    expect(result.structuredContent).toEqual({ headSha: SHA, findings: 0 });
    await client.close();
  });

  test('reports invalid arguments and unknown tools as errors', async () => {
    const client = await connect('modern');
    const invalid = await client.callTool({ name: 'get_fixture_summary', arguments: { head_sha: '../etc/passwd' } });
    expect(invalid.isError).toBe(true);
    await expect(client.callTool({ name: 'merge_pull_request', arguments: {} })).rejects.toThrow();
    await client.close();
  });
});

describe('raw HTTP', () => {
  test('answers server/discover without a session', async () => {
    const response = await post(modern('server/discover'), { 'mcp-protocol-version': MODERN, 'mcp-method': 'server/discover' });
    expect(response.status).toBe(200);
    expect(response.headers.get('mcp-session-id')).toBeNull();
    expect(JSON.stringify(await response.json())).toContain(MODERN);
  });

  test('legacy initialize issues no session', async () => {
    const params = { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'raw', version: '1' } };
    const response = await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params });
    expect(response.status).toBe(200);
    expect(response.headers.get('mcp-session-id')).toBeNull();
    expect(await response.text()).toContain('"protocolVersion":"2025-11-25"');
  });

  test('rejects an unsupported version', async () => {
    const response = await post(modern('tools/list', {}, '2099-01-01'), { 'mcp-protocol-version': '2099-01-01', 'mcp-method': 'tools/list' });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: -32022 } });
  });

  test.each([
    ['Mcp-Method', { 'mcp-method': 'tools/call' }],
    ['MCP-Protocol-Version', { 'mcp-method': 'tools/list', 'mcp-protocol-version': '2025-11-25' }],
  ])('rejects a %s header that contradicts the body', async (_name, headers) => {
    const response = await post(modern('tools/list'), { 'mcp-protocol-version': MODERN, ...headers });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: -32020 } });
  });

  test('rejects malformed JSON without internal details', async () => {
    const response = await post('{"jsonrpc":');
    const text = await response.text();
    expect(response.status).toBe(400);
    expect(JSON.parse(text)).toMatchObject({ error: { code: -32700 } });
    expect(text).not.toMatch(/node_modules|\.ts:|at /);
  });

  test('serves only POST /mcp', async () => {
    expect((await fetch(url)).status).toBe(405);
    expect((await fetch(url, { method: 'DELETE' })).status).toBe(405);
    expect((await fetch(url.replace('/mcp', '/sse'))).status).toBe(404);
  });
});
