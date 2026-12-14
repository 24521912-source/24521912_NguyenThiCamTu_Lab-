import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { PLAYWRIGHT_ALLOWLIST } from '../../config/policy.ts';
import { PolicyViolation } from '../../security/policy.ts';
import { GuardedMcpClient } from '../client.ts';
import { childEnv, playwrightArgs } from '../servers.ts';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);

/**
 * A Streamable HTTP MCP endpoint must be explicitly configured, carry no credentials,
 * and use HTTPS unless it is a loopback address.
 */
export function assertApprovedEndpoint(raw: string, approved: readonly string[]): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new PolicyViolation(`Invalid MCP endpoint: ${raw.slice(0, 200)}`);
  }
  if (url.username || url.password) throw new PolicyViolation('MCP endpoint must not embed credentials');
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOOPBACK.has(url.hostname))) {
    throw new PolicyViolation('Remote MCP endpoints must use HTTPS');
  }
  if (!approved.includes(url.href)) throw new PolicyViolation(`MCP endpoint is not configured: ${url.href}`);
  return url;
}

export interface LocalHttpMcpServer {
  endpoint: string;
  close(): Promise<void>;
}

/** Starts the real Playwright MCP server in Streamable HTTP mode on an ephemeral loopback port. */
export async function startPlaywrightHttpServer(origin: string, startupTimeoutMs = 20_000): Promise<LocalHttpMcpServer> {
  const child = spawn(process.execPath, playwrightArgs(origin, ['--host', '127.0.0.1', '--port', '0']), {
    env: childEnv(),
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  const exited = once(child, 'exit');
  const close = async () => {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await exited;
    }
  };
  try {
    const base = await new Promise<string>((ok, fail) => {
      let buffer = '';
      const timer = setTimeout(() => fail(new Error('Playwright MCP HTTP server did not start in time')), startupTimeoutMs);
      child.stderr.on('data', (chunk: Buffer) => {
        buffer = (buffer + chunk.toString()).slice(-4096);
        const match = /Listening on (http:\/\/127\.0\.0\.1:\d+)/.exec(buffer);
        if (match?.[1]) {
          clearTimeout(timer);
          ok(match[1]);
        }
      });
      child.once('exit', (code) => {
        clearTimeout(timer);
        fail(new Error(`Playwright MCP HTTP server exited early (code ${code})`));
      });
    });
    child.stderr.resume();
    return { endpoint: `${base}/mcp`, close };
  } catch (error) {
    await close();
    throw error;
  }
}

/** Connects to a configured Streamable HTTP MCP endpoint under the same host policies as stdio. */
export function connectPlaywrightHttp(origin: string, endpoint: string, approvedEndpoints: readonly string[]): Promise<GuardedMcpClient> {
  const url = assertApprovedEndpoint(endpoint, approvedEndpoints);
  return GuardedMcpClient.connect({
    name: 'playwright-http',
    transport: new StreamableHTTPClientTransport(url),
    allowlist: PLAYWRIGHT_ALLOWLIST,
    approvedOrigins: [origin],
  });
}
