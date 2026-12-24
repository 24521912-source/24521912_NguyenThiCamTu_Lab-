import express, { type Response as ServerResponse } from 'express';
import { describe, expect, it, vi, type MockInstance } from 'vitest';
import { createApp } from '../server/app.ts';
import type { StreamEvent } from '../server/stream.ts';
import { bearer, serve, testConfig } from './helpers.ts';

const open = async (query: string, base?: string, init: RequestInit = {}) =>
  fetch(`${base ?? (await serve())}/api/stream?${query}`, { headers: bearer('carol'), ...init });

const eventsOf = async (response: Response) =>
  (await response.text())
    .trimEnd()
    .split('\n')
    .map((line) => JSON.parse(line) as StreamEvent);

describe('synthetic stream', () => {
  it('sends every token in order and then one completion event', async () => {
    const response = await open('tokens=130&rate=2000&seed=7');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/x-ndjson; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('no-store');
    const events = await eventsOf(response);
    expect(events).toHaveLength(131);
    expect(events.slice(0, -1).map((event) => event.type === 'token' && event.index)).toEqual([...Array(130).keys()]);
    expect(events.at(-1)).toEqual({ type: 'done', tokens: 130 });
  });

  it('is deterministic for the same parameters, whatever the rate', async () => {
    const base = await serve();
    const [first, second, slower, otherSeed] = await Promise.all(
      ['tokens=80&rate=2000&seed=3', 'tokens=80&rate=2000&seed=3', 'tokens=80&rate=400&seed=3', 'tokens=80&rate=2000&seed=4'].map(
        async (query) => (await open(query, base)).text(),
      ),
    );
    expect(second).toBe(first);
    expect(slower).toBe(first);
    expect(otherSeed).not.toBe(first);
  });

  it('can fail in the middle', async () => {
    const events = await eventsOf(await open('tokens=50&rate=2000&failAt=5'));
    expect(events).toHaveLength(6);
    expect(events.at(-1)).toEqual({ type: 'error', message: 'The synthetic source failed on request' });
  });

  it('keeps the requested rate', async () => {
    const startedAt = performance.now();
    await (await open('tokens=100&rate=200')).text();
    const elapsed = performance.now() - startedAt;
    expect(elapsed).toBeGreaterThan(490);
    expect(elapsed).toBeLessThan(1500);
  });
});

describe('request checks', () => {
  it('needs authentication', async () => {
    expect((await open('tokens=5', undefined, { headers: {} })).status).toBe(401);
  });

  it.each(['tokens=0', 'tokens=5001', 'tokens=abc', 'rate=0', 'rate=5000', 'seed=-1', 'tokens=5&failAt=5', 'tokens=5&tokens=6', 'unknown=1'])(
    'rejects %s',
    async (query) => {
      expect((await open(query)).status).toBe(400);
    },
  );
});

describe('cancellation', () => {
  it('stops producing tokens when the client disconnects', async () => {
    let response: ServerResponse | undefined;
    let write: MockInstance | undefined;
    const app = express().use((_req, res, next) => {
      response = res;
      write = vi.spyOn(res, 'write');
      next();
    });
    const base = await serve(app.use(createApp(testConfig())));
    const abort = new AbortController();
    const reader = (await open('tokens=5000&rate=500', base, { signal: abort.signal })).body?.getReader();
    await reader?.read();
    abort.abort();

    await vi.waitFor(() => expect(response?.closed).toBe(true));
    const writes = write?.mock.calls.length ?? 0;
    expect(writes).toBeGreaterThan(0);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(write?.mock.calls).toHaveLength(writes);
  });
});
