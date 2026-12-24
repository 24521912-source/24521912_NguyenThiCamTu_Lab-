import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { startOriginGate } from '../src/evidence/url-policy.ts';

const target = http.createServer((_request, response) => response.end('preview'));
let origin: string;
let gate: Awaited<ReturnType<typeof startOriginGate>>;

beforeAll(async () => {
  await new Promise<void>((resolve) => target.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(target.address() as AddressInfo).port}`;
  gate = await startOriginGate(origin);
});
afterAll(async () => {
  await gate.close();
  target.close();
});

/** Sends one proxy request, where the request line holds the absolute URL. */
function viaProxy(url: string, method = 'GET'): Promise<number> {
  return new Promise((resolve, reject) => {
    const request = http.request({ host: '127.0.0.1', port: gate.port, method, path: url }, (response) => {
      response.resume();
      resolve(response.statusCode!);
    });
    request.on('connect', (response, socket) => {
      socket.destroy();
      resolve(response.statusCode!);
    });
    request.on('error', reject);
    request.end();
  });
}

test('passes the preview origin', async () => {
  expect(await viaProxy(`${origin}/page?x=1`)).toBe(200);
});

test('refuses everything else and counts it', async () => {
  const { port } = new URL(origin);
  const before = gate.blocked();
  const refused = [`http://localhost:${port}/`, 'http://127.0.0.1:1/', `http://user:pw@127.0.0.1:${port}/`, 'http://169.254.169.254/latest/meta-data', '/relative'];
  for (const url of refused) expect(await viaProxy(url), url).toBe(403);
  expect(await viaProxy(`127.0.0.1:${port}`, 'CONNECT')).toBe(403);
  expect(gate.blocked() - before).toBe(refused.length + 1);
});
