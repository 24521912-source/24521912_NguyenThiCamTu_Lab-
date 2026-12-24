import { randomUUID } from 'node:crypto';

import request from 'supertest';
import { expect, it, vi } from 'vitest';

import { createApp } from '../../src/server/app.ts';
import { Post } from '../../src/server/models/Post.ts';
import type { RealtimeGateway } from '../../src/server/services/realtime.publisher.ts';
import { useTestDatabase } from './database.ts';

useTestDatabase();

const publishInserted = vi.fn<RealtimeGateway['publishInserted']>(async () => {});
const app = createApp({
  // The token is the user ID here; real verification is tested elsewhere.
  verifyToken: async (token) => ({ uid: token, name: token }),
  realtime: { publishInserted, authorizeChannel: () => ({ auth: 'unused' }) },
});
const post = (uid: string, body: object) =>
  request(app).post('/api/posts').set('Authorization', `Bearer ${uid}`).send(body);

it('stores each logical request once under a mixed concurrent load', async () => {
  const REPEATS = 8;
  // Both users use the same ten request IDs.
  const requests = Array.from({ length: 10 }, (_, n) => ({ clientRequestId: randomUUID(), content: `Post ${n}` }));
  const calls = Array.from({ length: REPEATS }, () => ['alice', 'bob'].flatMap((uid) => requests.map((body) => ({ uid, body })))).flat();

  const responses = await Promise.all(calls.map(({ uid, body }) => post(uid, body)));

  expect(responses.filter((res) => res.status === 201)).toHaveLength(20);
  expect(responses.filter((res) => res.status === 200)).toHaveLength(calls.length - 20);
  expect(await Post.countDocuments()).toBe(20);
  expect(await Post.countDocuments({ ownerUid: 'alice' })).toBe(10);
  expect(publishInserted).toHaveBeenCalledTimes(20);
  responses.forEach((res, index) => expect(res.body.ownerUid).toBe(calls[index]?.uid));
});

it('depends on the unique index: without it the same load creates duplicates', async () => {
  const body = { clientRequestId: randomUUID(), content: 'Hello' };
  await Post.collection.dropIndex('ownerUid_1_clientRequestId_1');

  try {
    await Promise.all(Array.from({ length: 5 }, () => post('alice', body)));
    expect(await Post.countDocuments()).toBe(5);
  } finally {
    await Post.deleteMany();
    await Post.createIndexes();
  }

  await Promise.all(Array.from({ length: 5 }, () => post('alice', body)));
  expect(await Post.countDocuments()).toBe(1);
});
