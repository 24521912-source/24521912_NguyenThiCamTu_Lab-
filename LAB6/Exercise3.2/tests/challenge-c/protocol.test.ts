import { spawn } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { wcagRouteReportSchema } from '../../src/challenge-c/outputContract.ts';

const ENTRY = path.resolve(import.meta.dirname, '../../src/challenge-c/protocol.ts');

interface JsonRpcResponse {
  jsonrpc: string;
  id: number;
  result?: Record<string, unknown>;
  error?: unknown;
}

/** Drives the stdio server with raw JSON-RPC frames and captures both output streams unmodified. */
async function runSession(): Promise<{ stdout: string; stderr: string; responses: Map<number, JsonRpcResponse> }> {
  const child = spawn(process.execPath, [ENTRY], { stdio: ['pipe', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));

  const done = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out. stderr: ${stderr}`)), 10_000);
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
      if ((stdout.match(/\n/g) ?? []).length >= 4) {
        clearTimeout(timer);
        resolve();
      }
    });
  });

  const send = (message: object) => child.stdin.write(`${JSON.stringify(message)}\n`);
  send({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'raw-test', version: '1.0.0' } },
  });
  send({ jsonrpc: '2.0', method: 'notifications/initialized' });
  send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'audit_wcag_route', arguments: { route: '/feed' } } });
  send({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'audit_wcag_route', arguments: { route: '/nope' } } });

  try {
    await done;
  } finally {
    child.kill();
  }

  const responses = new Map<number, JsonRpcResponse>();
  for (const line of stdout.split('\n').filter(Boolean)) {
    const message = JSON.parse(line) as JsonRpcResponse;
    responses.set(message.id, message);
  }
  return { stdout, stderr, responses };
}

describe('stdio JSON-RPC output (spawned server)', () => {
  it('keeps stdout pure JSON-RPC and sends diagnostics to stderr', async () => {
    const { stdout, stderr, responses } = await runSession();

    for (const line of stdout.split('\n').filter(Boolean)) {
      expect(() => JSON.parse(line)).not.toThrow();
      expect(JSON.parse(line)).toMatchObject({ jsonrpc: '2.0' });
    }
    expect(stdout).not.toContain('[INFO]');
    expect(stderr).toContain('[INFO] wcag-route-contract-fixture listening on stdio');
    expect(stderr).toContain('[INFO] audit_wcag_route /feed: 2 findings');

    expect([...responses.keys()].sort()).toEqual([1, 2, 3, 4]);
    expect(responses.get(2)?.result?.['tools']).toEqual([
      expect.objectContaining({ name: 'audit_wcag_route', outputSchema: expect.objectContaining({ type: 'object' }) }),
    ]);
    expect(wcagRouteReportSchema.parse(responses.get(3)?.result?.['structuredContent']).route).toBe('/feed');
    expect(responses.get(4)?.result).toMatchObject({ isError: true });
  });
});
