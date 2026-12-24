import http from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium, type Page } from '@playwright/test';

/** The only address the evidence browser may open. It is fixed here and never read from a pull request. */
export const PREVIEW_ORIGIN = 'http://127.0.0.1:4173';

/** Hop-by-hop headers belong to the browser-to-proxy connection. */
const HOP_BY_HOP = ['proxy-connection', 'connection', 'keep-alive', 'transfer-encoding', 'upgrade'];

/**
 * Loopback proxy that carries all browser traffic and refuses every other origin.
 * Playwright's route() does not see redirect targets, so the policy is enforced here instead.
 */
export async function startOriginGate(origin: string) {
  let blocked = 0;
  const sockets = new Set<Socket>();
  const server = http.createServer((request, response) => {
    const url = URL.canParse(request.url ?? '') ? new URL(request.url!) : null;
    if (url?.origin !== origin || url.username || url.password) {
      blocked += 1;
      response.writeHead(403).end();
      return;
    }
    const headers = Object.fromEntries(Object.entries(request.headers).filter(([name]) => !HOP_BY_HOP.includes(name)));
    const upstream = http.request(url, { method: request.method, headers }, (reply) => {
      response.writeHead(reply.statusCode ?? 502, reply.headers);
      reply.pipe(response);
    });
    upstream.on('error', () => (response.headersSent ? response.destroy() : response.writeHead(502).end()));
    response.on('close', () => upstream.destroy());
    request.pipe(upstream);
  });
  // HTTPS and WebSocket use CONNECT. The preview is plain HTTP, so no tunnel is ever needed.
  server.on('connect', (_request, client) => {
    blocked += 1;
    client.on('error', () => {});
    client.end('HTTP/1.1 403 Forbidden\r\n\r\n');
  });
  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));

  return {
    port: (server.address() as AddressInfo).port,
    blocked: () => blocked,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        for (const socket of sockets) socket.destroy();
      }),
  };
}

export interface PreviewOptions {
  origin?: string;
  route?: string;
  /** Hard limit for the complete visit, even when the page blocks its own scripts. */
  timeoutMs?: number;
}

/** Opens a blank page in a new browser that can reach only the preview, runs `visit`, and cleans up. */
export async function withPreview<T>(
  options: PreviewOptions,
  visit: (page: Page, url: string, blocked: () => number) => Promise<T>,
): Promise<T> {
  const { origin = PREVIEW_ORIGIN, route = '/', timeoutMs = 60_000 } = options;
  const url = new URL(route, origin);
  if (url.origin !== origin) throw new Error('The route leaves the preview origin.');

  const gate = await startOriginGate(origin);
  const timeout = new AbortController();
  // `<-loopback>` removes Chromium's default proxy bypass for local addresses. The WebRTC policy closes the UDP side door.
  const browser = await chromium.launch({
    proxy: { server: `http://127.0.0.1:${gate.port}`, bypass: '<-loopback>' },
    args: ['--force-webrtc-ip-handling-policy=disable_non_proxied_udp'],
  });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: false });
    context.setDefaultTimeout(10_000);
    const deadline = sleep(timeoutMs, undefined, { signal: timeout.signal }).then(() => {
      throw new Error('The preview visit timed out.');
    });
    return await Promise.race([visit(await context.newPage(), url.href, gate.blocked), deadline]);
  } finally {
    timeout.abort();
    await browser.close();
    await gate.close();
  }
}

/** Loads the page and fails when it is missing or redirected away from the preview. */
export async function openRoute(page: Page, url: string): Promise<void> {
  const response = await page.goto(url, { waitUntil: 'load' });
  if (!response?.ok() || new URL(page.url()).origin !== new URL(url).origin) {
    throw new Error(`The preview route returned HTTP ${response?.status() ?? 'no response'} or left its origin.`);
  }
}
