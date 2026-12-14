import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Express } from 'express';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createReelBodySchema,
  createReelsApp,
  createReelsAppUnsafe,
  type CreateReelInput,
} from '../../src/challenge-d/requestValidation.ts';

const servers: Server[] = [];

afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

async function start(factory: (service: { create: (input: CreateReelInput) => Promise<{ _id: string }> }) => Express) {
  const received: unknown[] = [];
  const server = factory({
    create: async (input) => {
      received.push(input);
      return { _id: 'reel-1' };
    },
  }).listen(0, '127.0.0.1');
  servers.push(server);
  await once(server, 'listening');
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/reels`;
  const post = (body: string) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  return { received, post };
}

describe('createReelsAppUnsafe (planted defect reproduction)', () => {
  it('passes an invalid body straight to business logic', async () => {
    const { received, post } = await start(createReelsAppUnsafe);
    const response = await post(JSON.stringify({ caption: 42, isAdmin: true }));

    expect(response.status).toBe(201);
    expect(received).toEqual([{ caption: 42, isAdmin: true }]);
  });
});

describe('POST /reels with runtime validation', () => {
  it('accepts a valid body and passes the parsed value to the service', async () => {
    const { received, post } = await start(createReelsApp);
    const response = await post(JSON.stringify({ caption: '  Sunset  ', mediaId: 'img_01' }));

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ _id: 'reel-1' });
    expect(received).toEqual([{ caption: 'Sunset', mediaId: 'img_01', visibility: 'public' }]);
  });

  it.each([
    ['a missing required field', { mediaId: 'img_01' }],
    ['a wrong field type', { caption: 42, mediaId: 'img_01' }],
    ['an empty caption', { caption: '   ', mediaId: 'img_01' }],
    ['an invalid enum value', { caption: 'Hi', mediaId: 'img_01', visibility: 'secret' }],
    ['an unexpected extra field', { caption: 'Hi', mediaId: 'img_01', isAdmin: true }],
    ['a path-like media id', { caption: 'Hi', mediaId: '../etc/passwd' }],
    ['a non-object body', ['caption']],
  ])('rejects %s with 400 before business logic', async (_label, body) => {
    const { received, post } = await start(createReelsApp);
    const response = await post(JSON.stringify(body));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: 'Invalid request body.' });
    expect(received).toEqual([]);
  });

  it('rejects malformed JSON with 400', async () => {
    const { received, post } = await start(createReelsApp);
    const response = await post('{"caption": ');

    expect(response.status).toBe(400);
    expect(received).toEqual([]);
  });

  it('reports which fields failed', async () => {
    const { post } = await start(createReelsApp);
    const response = await post(JSON.stringify({ caption: 42 }));
    const body = (await response.json()) as { issues: { fieldErrors: Record<string, unknown> } };

    expect(Object.keys(body.issues.fieldErrors).sort()).toEqual(['caption', 'mediaId']);
  });
});

describe('createReelBodySchema', () => {
  it('treats input as unknown and narrows it only after parsing', () => {
    const input: unknown = JSON.parse('{"caption":"Hi","mediaId":"m1","visibility":"followers"}');
    expect(createReelBodySchema.parse(input)).toEqual({ caption: 'Hi', mediaId: 'm1', visibility: 'followers' });
  });
});
