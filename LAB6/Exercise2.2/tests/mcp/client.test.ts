import { describe, expect, it } from 'vitest';
import { PLAYWRIGHT_ALLOWLIST } from '../../src/config/policy.ts';
import { GuardedMcpClient, McpToolError } from '../../src/mcp/client.ts';
import { PolicyViolation } from '../../src/security/policy.ts';
import { fakePlaywrightServer } from '../helpers/fakeMcp.ts';

const origin = 'http://127.0.0.1:4173';

async function connect(snapshotText?: string, toolTimeoutMs = 2_000) {
  const fake = await fakePlaywrightServer(snapshotText);
  const client = await GuardedMcpClient.connect({
    name: 'fake',
    transport: fake.clientTransport,
    allowlist: PLAYWRIGHT_ALLOWLIST,
    approvedOrigins: [origin],
    toolTimeoutMs,
    maxOutputChars: 50,
  });
  return { fake, client };
}

describe('GuardedMcpClient (deterministic in-memory MCP server)', () => {
  it('discovers advertised tools and exposes only the allowlisted subset', async () => {
    const { client } = await connect();
    expect(client.advertised.map((t) => t.name)).toContain('browser_evaluate');
    expect([...client.allowed].sort()).toEqual(['browser_console_messages', 'browser_navigate', 'browser_network_requests', 'browser_snapshot']);
    await client.close();
  });

  it('never forwards blocked tools or invalid arguments to the server', async () => {
    const { client, fake } = await connect();
    await expect(client.call('browser_evaluate', { function: '() => 1' })).rejects.toThrow(PolicyViolation);
    await expect(client.call('browser_navigate', { url: 'https://example.com' })).rejects.toThrow(PolicyViolation);
    await expect(client.call('browser_snapshot', { filename: 'out.md' })).rejects.toThrow(PolicyViolation);
    expect(fake.calls).toEqual([]);
    await client.close();
  });

  it('forwards valid calls and truncates large output', async () => {
    const { client, fake } = await connect('x'.repeat(500));
    expect(await client.call('browser_navigate', { url: `${origin}/` })).toBe(`navigated to ${origin}/`);
    const snapshot = await client.call('browser_snapshot', {});
    expect(snapshot).toMatch(/^x{50}\n\[truncated 450 chars]$/);
    expect(fake.calls.map((c) => c.name)).toEqual(['browser_navigate', 'browser_snapshot']);
    await client.close();
  });

  it('turns MCP error results into exceptions', async () => {
    const { client } = await connect();
    await expect(client.call('browser_network_requests', { static: false })).rejects.toThrow(McpToolError);
    await client.close();
  });

  it('bounds tool execution time and honors cancellation', async () => {
    const { client } = await connect(undefined, 200);
    await expect(client.call('browser_console_messages', { level: 'error' })).rejects.toThrow(/timed out/i);
    const controller = new AbortController();
    const pending = client.call('browser_console_messages', { level: 'error' }, controller.signal);
    controller.abort();
    await expect(pending).rejects.toThrow();
    await client.close();
  });

  it('closes the session and transport', async () => {
    const { client, fake } = await connect();
    await client.close();
    expect(fake.isServerClosed()).toBe(true);
  });
});
