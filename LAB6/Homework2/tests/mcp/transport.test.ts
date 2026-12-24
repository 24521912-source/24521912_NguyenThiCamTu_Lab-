import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import * as z from 'zod';
import { connectServer, SERVER_ENTRY, serverEnvironment } from '../../src/mcp/client.ts';
import { PROTOCOL_VERSION, SERVER_INFO } from '../../src/mcp/contracts.ts';
import { toolResult } from '../../src/mcp/results.ts';
import { ToolFailure } from '../../src/security/projectRoot.ts';
import { tempProject } from '../helpers.ts';

describe('STDIO transport', () => {
  it('completes a real 2026-07-28 handshake, answers listing and rejects unknown tools', async () => {
    const root = await tempProject();
    let stderr = '';
    const client = await connectServer({ root, onStderr: (text) => (stderr += text) });
    onTestFinished(() => client.close());
    expect(client.getServerVersion()).toMatchObject(SERVER_INFO);
    expect(client.getNegotiatedProtocolVersion()).toBe(PROTOCOL_VERSION);
    expect(Array.isArray((await client.listTools()).tools)).toBe(true);
    await expect(client.callTool({ name: 'no_such_tool', arguments: {} })).rejects.toThrow();
    expect(stderr).toContain('ready on stdio');
  });

  it('writes only JSON-RPC frames to stdout and exits when stdin closes', async () => {
    const root = await tempProject();
    const child = spawn(process.execPath, [SERVER_ENTRY], { env: serverEnvironment({ root }) });
    let stdout = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
    child.stdin.write('this is not json\n');
    const params = { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'raw', version: '1' } };
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params })}\n`);
    await once(child.stdout, 'data');
    child.stdin.end();
    const [code] = await once(child, 'exit');
    expect(code).toBe(0);
    const frame = z.object({ jsonrpc: z.literal('2.0') });
    for (const line of stdout.trim().split('\n')) frame.parse(JSON.parse(line));
  });

  it('fails closed on a missing or invalid root, with the reason on stderr only', async () => {
    for (const root of ['', path.join(await tempProject(), 'missing')]) {
      const child = spawn(process.execPath, [SERVER_ENTRY], { env: serverEnvironment({ root }) });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
      child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
      const [code] = await once(child, 'close');
      expect({ code, stdout }).toEqual({ code: 1, stdout: '' });
      expect(stderr).toContain('[FATAL]');
    }
  });
});

describe('toolResult', () => {
  it('returns matching text and structured content', async () => {
    const result = await toolResult('t', async () => ({ count: 1 }));
    expect(result.structuredContent).toEqual({ count: 1 });
    expect(result.content).toEqual([{ type: 'text', text: JSON.stringify({ count: 1 }, null, 2) }]);
  });

  it('returns expected failures and hides unexpected error text', async () => {
    const expected = await toolResult('t', () => Promise.reject(new ToolFailure('Path not found.')));
    expect(expected).toEqual({ isError: true, content: [{ type: 'text', text: 't failed: Path not found.' }] });
    const unexpected = await toolResult('t', () => Promise.reject(new Error('private detail')));
    expect(JSON.stringify(unexpected)).not.toContain('private detail');
  });
});
