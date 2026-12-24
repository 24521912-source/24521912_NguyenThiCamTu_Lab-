import http from 'node:http';
import net from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { McpServer } from '@modelcontextprotocol/server';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { loadConfig } from '../src/config.ts';
import { createServer } from '../src/mcp/server.ts';
import { createFakeGitHub } from './fake-github.ts';
import { AUTH, MODERN, modern, ORIGIN, startApp, TOKEN, type TestServer } from './helpers.ts';

let server: TestServer;
beforeAll(async () => {
  server = await startApp(() => createServer(createFakeGitHub().client));
});
afterAll(() => server.app.close());

const LIST = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });

/** Uses node:http because fetch() does not allow a custom Host header. */
function send(headers: http.OutgoingHttpHeaders, body = LIST, url = server.url): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const request = http.request(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers } }, (response) => {
      let text = '';
      response.on('data', (chunk: Buffer) => (text += chunk.toString()));
      response.on('end', () => resolve({ status: response.statusCode!, text }));
    });
    request.on('error', reject);
    request.end(body);
  });
}

test('accepts a request with the right host, origin and token', async () => {
  expect((await send(AUTH)).status).toBe(200);
});

test.each([
  ['missing origin', { authorization: AUTH.authorization }, 403],
  ['wrong origin', { ...AUTH, origin: 'https://evil.example' }, 403],
  ['null origin', { ...AUTH, origin: 'null' }, 403],
  ['origin with an allowed prefix', { ...AUTH, origin: `${ORIGIN}.evil.example` }, 403],
  ['origin with another scheme', { ...AUTH, origin: ORIGIN.replace('https', 'http') }, 403],
  ['rebound host', { ...AUTH, host: 'evil.example' }, 403],
  ['missing token', { origin: ORIGIN }, 401],
  ['wrong token', { ...AUTH, authorization: `Bearer ${TOKEN}x` }, 401],
  ['token without a scheme', { ...AUTH, authorization: TOKEN }, 401],
])('rejects a %s', async (_name, headers, status) => {
  const response = await send(headers);
  expect(response.status).toBe(status);
  expect(response.text).not.toContain(TOKEN);
  expect(response.text).not.toContain('evil.example');
});

test('rejects an oversized body with 413', async () => {
  expect((await send(AUTH, JSON.stringify({ padding: 'x'.repeat(70_000) }))).status).toBe(413);
});

describe('time limits', () => {
  const limits = { bodyBytes: 1_000, receiveMs: 200, respondMs: 200 };

  test('ends a hanging call and keeps serving', async () => {
    const slow = await startApp(() => {
      const mcp = new McpServer({ name: 'slow', version: '1' });
      mcp.registerTool('wait', {}, async () => {
        await sleep(400);
        return { content: [] };
      });
      return mcp;
    }, limits);
    const params = { name: 'wait', arguments: {} };
    const headers = { ...AUTH, 'mcp-protocol-version': MODERN, 'mcp-method': 'tools/call', 'mcp-name': 'wait' };
    expect((await send(headers, JSON.stringify(modern('tools/call', params)), slow.url)).status).toBe(504);
    // A 2025-era reply is a stream whose headers are already sent, so the connection is dropped instead.
    await expect(send(AUTH, JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params }), slow.url)).rejects.toThrow();
    await sleep(400);
    expect((await send(AUTH, LIST, slow.url)).status).toBe(200);
    slow.app.close();
  });

  test('drops an upload that never finishes', async () => {
    const slow = await startApp(() => createServer(createFakeGitHub().client), limits);
    const { host, port, hostname } = new URL(slow.url);
    const socket = net.connect(Number(port), hostname);
    let reply = '';
    socket.on('data', (chunk) => (reply += chunk.toString()));
    socket.on('error', () => {});
    const closed = new Promise((resolve) => socket.on('close', resolve));
    socket.write(`POST /mcp HTTP/1.1\r\nHost: ${host}\r\nOrigin: ${ORIGIN}\r\nAuthorization: Bearer ${TOKEN}\r\nContent-Type: application/json\r\nContent-Length: 500\r\n\r\n{`);
    await closed;
    expect(reply).not.toContain('200 OK');
    slow.app.close();
  });
});

describe('configuration', () => {
  const valid = { MCP_ALLOWED_HOSTS: 'mcp.example', MCP_ALLOWED_ORIGINS: ORIGIN, MCP_AUTH_TOKEN: TOKEN, GITHUB_REPOSITORY: 'o/r', GITHUB_READ_TOKEN: 'x' };

  test('listens on loopback by default', () => {
    expect(loadConfig(valid)).toMatchObject({ HOST: '127.0.0.1', PORT: 8787, MCP_ALLOWED_ORIGINS: [ORIGIN] });
  });

  test.each([
    ['MCP_ALLOWED_HOSTS', ''],
    ['MCP_ALLOWED_ORIGINS', undefined],
    ['MCP_ALLOWED_ORIGINS', '*'],
    ['MCP_ALLOWED_ORIGINS', `${ORIGIN}/path`],
    ['MCP_AUTH_TOKEN', undefined],
    ['MCP_AUTH_TOKEN', 'too-short-secret'],
    ['GITHUB_REPOSITORY', 'https://github.com/o/r'],
    ['GITHUB_READ_TOKEN', undefined],
  ])('refuses to start with %s=%s and does not print the value', (name, value) => {
    const load = vi.fn(() => loadConfig({ ...valid, [name]: value }));
    expect(load).toThrow(name);
    expect(load).not.toThrow('too-short-secret');
  });
});
