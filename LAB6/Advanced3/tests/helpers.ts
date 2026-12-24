import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { McpServerFactory } from '@modelcontextprotocol/server';
import type { Config } from '../src/config.ts';
import { createApp, type HttpLimits } from '../src/http/app.ts';

export const ORIGIN = 'https://pr-reviewer.example';
export const TOKEN = 'test-token-'.repeat(4);
export const AUTH = { origin: ORIGIN, authorization: `Bearer ${TOKEN}` };

export interface TestServer {
  app: http.Server;
  url: string;
}

/** Starts the real HTTP server on a free port with that port in the Host allowlist. */
export async function startApp(createServer: McpServerFactory, limits?: HttpLimits): Promise<TestServer> {
  const hosts: string[] = [];
  const config: Config = {
    HOST: '127.0.0.1',
    PORT: 1,
    MCP_ALLOWED_HOSTS: hosts,
    MCP_ALLOWED_ORIGINS: [ORIGIN],
    MCP_AUTH_TOKEN: TOKEN,
    GITHUB_REPOSITORY: 'owner/repository',
    GITHUB_READ_TOKEN: 'unused',
  };
  const probe = createApp(config, createServer, limits);
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const { port } = probe.address() as AddressInfo;
  await new Promise((resolve) => probe.close(resolve));
  hosts.push(`127.0.0.1:${port}`);
  const app = createApp(config, createServer, limits);
  await new Promise<void>((resolve) => app.listen(port, '127.0.0.1', resolve));
  return { app, url: `http://127.0.0.1:${port}/mcp` };
}

export const MODERN = '2026-07-28';

/** A 2026-07-28 request: the version and client facts travel with every request. */
export function modern(method: string, params: Record<string, unknown> = {}, version = MODERN) {
  const _meta = {
    'io.modelcontextprotocol/protocolVersion': version,
    'io.modelcontextprotocol/clientInfo': { name: 'raw', version: '1' },
    'io.modelcontextprotocol/clientCapabilities': {},
  };
  return { jsonrpc: '2.0', id: 1, method, params: { ...params, _meta } };
}
