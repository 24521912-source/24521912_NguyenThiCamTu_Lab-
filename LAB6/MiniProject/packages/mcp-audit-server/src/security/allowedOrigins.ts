import http from 'node:http';
import net from 'node:net';
import type { AddressInfo } from 'node:net';
import { ToolFailure } from './projectRoot.ts';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);

/** Parses a comma-separated origin list. Only exact HTTP(S) loopback origins are accepted. */
export function parseAllowedOrigins(value: string): ReadonlySet<string> {
  const origins = value.split(',').map((item) => item.trim()).filter(Boolean);
  for (const origin of origins) {
    const url = URL.canParse(origin) ? new URL(origin) : null;
    if (!url || !/^https?:$/.test(url.protocol) || !LOOPBACK.has(url.hostname) || url.origin !== origin) {
      throw new ToolFailure(`Allowed origins must be loopback origins such as http://127.0.0.1:5173, without a path. Invalid entry: ${origin}`);
    }
  }
  return new Set(origins);
}

export function assertAllowedUrl(value: string, allowed: ReadonlySet<string>): URL {
  const url = new URL(value);
  if (url.username || url.password) throw new ToolFailure('Credentials in the URL are not allowed.');
  if (!allowed.has(url.origin)) throw new ToolFailure(`Origin ${url.origin} is not in the configured local allowlist.`);
  return url;
}

export interface OriginGate {
  /** Proxy address for the browser. */
  server: string;
  /** Number of refused connections and requests. */
  blocked: () => number;
  close: () => Promise<void>;
}

/**
 * Loopback proxy that carries all browser traffic and refuses every origin outside the allowlist.
 * Playwright's route() does not see the target of a redirect, so the policy is enforced here instead.
 */
export async function startOriginGate(allowed: ReadonlySet<string>): Promise<OriginGate> {
  let blocked = 0;
  const sockets = new Set<net.Socket>();

  const server = http.createServer((request, response) => {
    const url = URL.canParse(request.url ?? '') ? new URL(request.url!) : null;
    if (!url || url.protocol !== 'http:' || !allowed.has(url.origin)) {
      blocked += 1;
      response.writeHead(403).end();
      return;
    }
    const upstream = http.request(url, { method: request.method, headers: request.headers }, (reply) => {
      response.writeHead(reply.statusCode ?? 502, reply.headers);
      reply.pipe(response);
    });
    upstream.on('error', () => (response.headersSent ? response.destroy() : response.writeHead(502).end()));
    response.on('close', () => upstream.destroy());
    request.pipe(upstream);
  });

  // HTTPS and WebSocket connections arrive as CONNECT tunnels.
  server.on('connect', (request, client: net.Socket) => {
    client.on('error', () => client.destroy());
    const authority = request.url ?? '';
    const origin = ['https', 'http'].map((scheme) => `${scheme}://${authority}`).find((o) => URL.canParse(o) && allowed.has(new URL(o).origin));
    if (!origin) {
      blocked += 1;
      client.end('HTTP/1.1 403 Forbidden\r\n\r\n');
      return;
    }
    const { hostname, port, protocol } = new URL(origin);
    const upstream = net.connect(Number(port) || (protocol === 'https:' ? 443 : 80), hostname.replace(/^\[|\]$/g, ''), () => {
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      upstream.pipe(client).pipe(upstream);
    });
    sockets.add(upstream);
    upstream.on('close', () => sockets.delete(upstream));
    upstream.on('error', () => client.destroy());
  });

  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));

  return {
    server: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    blocked: () => blocked,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        for (const socket of sockets) socket.destroy();
      }),
  };
}
