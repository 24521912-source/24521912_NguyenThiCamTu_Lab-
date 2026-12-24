import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import type { Client } from '@modelcontextprotocol/client';
import { preparePatch } from '../../src/a11y/patchPreview.ts';
import { connectServer, SERVER_ENTRY, serverEnvironment } from '../../src/mcp/client.ts';
import { auditReportSchema, MUTATING, patchReportSchema, READ_ONLY, secretReportSchema } from '../../src/mcp/contracts.ts';
import { createGrantKey, GRANT_META_KEY, issueGrant } from '../../src/security/approvalGrant.ts';
import { serve, tempProject, WEB_FIXTURES } from '../helpers.ts';

const PASSWORD = ['correct', 'horse', '42'].join('-');
const PATCH = { path: 'index.html', rule: 'button-name' as const, elementId: 'save-task', accessibleName: 'Save task' };
const grantKey = createGrantKey();

let root: string;
let origin: string;
let client: Client;
let stderr: string;
const source = () => readFile(path.join(root, 'index.html'), 'utf8');

beforeEach(async () => {
  stderr = '';
  const page = await readFile(path.join(WEB_FIXTURES, 'faulty.html'), 'utf8');
  root = await tempProject({ 'index.html': page, 'config.ts': `export const apiKey = '${PASSWORD}';\n` });
  origin = await serve((_request, response) => void source().then((html) => response.setHeader('content-type', 'text/html').end(html)));
  client = await connectServer({ root, allowedOrigins: [origin], grantKey, onStderr: (text) => (stderr += text) });
  onTestFinished(() => client.close());
});

describe('three tools over a real STDIO connection', () => {
  it('advertises exactly three tools with schemas and permission annotations', async () => {
    const { tools } = await client.listTools();
    expect(Object.fromEntries(tools.map((t) => [t.name, t.annotations?.readOnlyHint]))).toEqual({
      scan_env_secrets: true,
      audit_wcag_route: true,
      propose_a11y_patch: false,
    });
    for (const tool of tools) {
      expect(tool.description).toBeTruthy();
      expect(tool.inputSchema).toMatchObject({ type: 'object', additionalProperties: false });
      expect(tool.outputSchema).toMatchObject({ type: 'object' });
      expect(tool.annotations).toMatchObject(tool.name === 'propose_a11y_patch' ? MUTATING : READ_ONLY);
    }
    const patchTool = tools.find((t) => t.name === 'propose_a11y_patch');
    expect(Object.keys(patchTool?.inputSchema.properties ?? {}).sort()).toEqual(['accessibleName', 'elementId', 'path', 'rule']);
  });

  it('returns schema-valid structured content that matches the text content', async () => {
    const scan = await client.callTool({ name: 'scan_env_secrets', arguments: {} });
    expect(secretReportSchema.parse(scan.structuredContent).findings).toMatchObject([{ path: 'config.ts', line: 1 }]);
    const audit = await client.callTool({ name: 'audit_wcag_route', arguments: { url: `${origin}/` } });
    expect(auditReportSchema.parse(audit.structuredContent).violationCount).toBe(4);
    for (const result of [scan, audit]) {
      expect(result.isError).toBeFalsy();
      const [content] = result.content;
      expect(content?.type === 'text' && JSON.parse(content.text)).toEqual(result.structuredContent);
    }
    expect(JSON.stringify(scan) + stderr).not.toContain(PASSWORD);
  });

  it('marks invalid input and runtime failures as errors and keeps serving', async () => {
    const calls = [
      { name: 'scan_env_secrets', arguments: { path: 7 } },
      { name: 'scan_env_secrets', arguments: { path: '../..' } },
      { name: 'scan_env_secrets', arguments: { unknown: true } },
      { name: 'audit_wcag_route', arguments: {} },
      { name: 'audit_wcag_route', arguments: { url: 'file:///etc/passwd' } },
      { name: 'audit_wcag_route', arguments: { url: 'http://127.0.0.1:1/' } },
      { name: 'propose_a11y_patch', arguments: { ...PATCH, approved: true } },
      { name: 'propose_a11y_patch', arguments: { ...PATCH, accessibleName: '"><script>' } },
    ];
    for (const call of calls) {
      const result = await client.callTool(call);
      expect(result.isError, JSON.stringify(call)).toBe(true);
      expect(result.structuredContent).toBeUndefined();
    }
    expect((await client.callTool({ name: 'scan_env_secrets', arguments: {} })).isError).toBeFalsy();
  });

  it('refuses direct patch calls, then accepts one host grant once', async () => {
    const before = await source();
    for (const _meta of [undefined, { [GRANT_META_KEY]: true }, { [GRANT_META_KEY]: 'approved' }, { [GRANT_META_KEY]: issueGrant(createGrantKey(), await preparePatch(root, PATCH)) }]) {
      const result = await client.callTool({ name: 'propose_a11y_patch', arguments: PATCH, ...(_meta ? { _meta } : {}) });
      expect(result.isError).toBe(true);
      expect(await source()).toBe(before);
    }

    const patch = await preparePatch(root, PATCH);
    const grant = issueGrant(grantKey, patch);
    const approved = await client.callTool({ name: 'propose_a11y_patch', arguments: PATCH, _meta: { [GRANT_META_KEY]: grant } });
    expect(patchReportSchema.parse(approved.structuredContent)).toMatchObject({ path: 'index.html', diff: patch.diff });
    const after = await source();
    expect(after).toBe(patch.after.toString());

    const replay = await client.callTool({ name: 'propose_a11y_patch', arguments: PATCH, _meta: { [GRANT_META_KEY]: grant } });
    expect(replay).toMatchObject({ isError: true, content: [{ text: expect.stringContaining('already used') }] });
    expect(await source()).toBe(after);
    expect(JSON.stringify(approved) + stderr).not.toContain(grant);
    expect(stderr).not.toContain(grantKey);
  });
});

describe('protocol channel', () => {
  it('keeps stdout free of anything but JSON-RPC while tools succeed and fail', async () => {
    const child = spawn(process.execPath, [SERVER_ENTRY], { env: serverEnvironment({ root, allowedOrigins: [origin] }) });
    let stdout = '';
    let log = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (log += chunk.toString()));
    const send = (message: object) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
    const call = (id: number, name: string, args: object) => send({ id, method: 'tools/call', params: { name, arguments: args } });
    send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'raw', version: '1' } } });
    send({ method: 'notifications/initialized' });
    call(2, 'scan_env_secrets', {});
    call(3, 'audit_wcag_route', { url: `${origin}/` });
    call(4, 'propose_a11y_patch', PATCH);
    await expect.poll(() => stdout.trim().split('\n').length, { timeout: 45_000 }).toBe(4);
    child.stdin.end();
    const [code] = await once(child, 'exit');

    const frames = stdout.trim().split('\n').map((line) => JSON.parse(line) as { jsonrpc: string; id: number; result: { isError?: boolean } });
    expect(frames.every((frame) => frame.jsonrpc === '2.0')).toBe(true);
    expect(frames.find((frame) => frame.id === 4)?.result.isError).toBe(true);
    expect(frames.filter((frame) => frame.result.isError).length).toBe(1);
    expect(log).toContain('[INFO] scan_env_secrets: ok');
    expect(code).toBe(0);
  });
});
