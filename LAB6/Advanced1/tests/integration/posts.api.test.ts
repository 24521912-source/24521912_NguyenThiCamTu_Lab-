import { createHmac, randomUUID } from 'node:crypto';

import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createApp } from '../../src/server/app.ts';
import type { TokenVerifier } from '../../src/server/auth/auth.types.ts';
import { Post } from '../../src/server/models/Post.ts';
import { createPusherGateway } from '../../src/server/services/pusher.publisher.ts';
import type { RealtimeGateway } from '../../src/server/services/realtime.publisher.ts';
import { ApiErrorSchema } from '../../src/shared/mutation.schema.ts';
import { PostSchema } from '../../src/shared/post.schema.ts';
import { useTestDatabase } from './database.ts';

useTestDatabase();

/** `alice-token` proves alice; anything else is rejected. */
const verifyToken: TokenVerifier = async (token) => {
  const uid = /^(alice|bob)-token$/.exec(token)?.[1];
  if (!uid) throw new Error('invalid token');
  return { uid, name: uid };
};

const publishInserted = vi.fn<RealtimeGateway['publishInserted']>();
// Signing is offline, so the real Pusher SDK does it with placeholder credentials.
const { authorizeChannel } = createPusherGateway({ appId: '1', key: 'test-key', secret: 'test-secret', cluster: 'mt1' });
const app = createApp({ verifyToken, realtime: { publishInserted, authorizeChannel } });

const post = (body: object, user = 'alice') =>
  request(app).post('/api/posts').set('Authorization', `Bearer ${user}-token`).send(body);
const list = (user = 'alice') => request(app).get('/api/posts').set('Authorization', `Bearer ${user}-token`);

beforeEach(() => {
  publishInserted.mockReset().mockResolvedValue();
});

describe('POST /api/posts', () => {
  it('returns 201 once, then 200 with the same record', async () => {
    const body = { clientRequestId: randomUUID(), content: 'Hello' };
    const first = await post(body);
    const replay = await post(body);

    expect([first.status, replay.status]).toEqual([201, 200]);
    expect(PostSchema.parse(first.body)).toMatchObject({ ...body, ownerUid: 'alice', revision: 1 });
    expect(replay.body).toEqual(first.body);
  });

  it('publishes the stored record once, however often the request is repeated', async () => {
    const body = { clientRequestId: randomUUID(), content: 'Hello' };
    const responses = await Promise.all(Array.from({ length: 10 }, () => post(body)));

    expect(responses.map((res) => res.status).sort()).toEqual([...Array<number>(9).fill(200), 201]);
    expect(await Post.countDocuments()).toBe(1);
    expect(publishInserted.mock.calls).toEqual([[responses[0]?.body]]);
  });

  it('has already stored the record when it publishes', async () => {
    let storedAtPublish = -1;
    publishInserted.mockImplementation(async ({ id }) => {
      storedAtPublish = await Post.countDocuments({ _id: id });
    });

    await post({ clientRequestId: randomUUID(), content: 'Hello' });
    await vi.waitFor(() => expect(storedAtPublish).toBe(1));
  });

  it('returns 409 for a reused ID with different content', async () => {
    const clientRequestId = randomUUID();
    await post({ clientRequestId, content: 'Original' });
    const res = await post({ clientRequestId, content: 'Changed' });

    expect(res.status).toBe(409);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('request_conflict');
    expect(publishInserted).toHaveBeenCalledTimes(1);
  });

  it('keeps the post and stays idempotent when publishing fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    publishInserted.mockRejectedValue(new Error('provider down'));
    const body = { clientRequestId: randomUUID(), content: 'Hello' };

    expect((await post(body)).status).toBe(201);
    expect((await post(body)).status).toBe(200);
    expect(await Post.countDocuments()).toBe(1);
    expect(log).toHaveBeenCalledWith('Realtime publish failed:', 'provider down');
  });

  it.each([
    ['blank content', { clientRequestId: randomUUID(), content: ' ' }],
    ['an invalid request ID', { clientRequestId: 'x', content: 'Hello' }],
    ['a client-supplied owner', { clientRequestId: randomUUID(), content: 'Hello', ownerUid: 'bob' }],
  ])('returns 400 for %s', async (_label, body) => {
    const res = await post(body);

    expect(res.status).toBe(400);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('invalid_request');
    expect(await Post.countDocuments()).toBe(0);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', 'Bearer alice-token')
      .set('Content-Type', 'application/json')
      .send('{"content":');

    expect(res.status).toBe(400);
  });
});

describe('ownership', () => {
  it('rejects requests without a valid token', async () => {
    const body = { clientRequestId: randomUUID(), content: 'Hello' };

    expect((await request(app).post('/api/posts').send(body)).status).toBe(401);
    expect((await post(body, 'mallory')).status).toBe(401);
    expect((await request(app).get('/api/posts')).status).toBe(401);
    expect(await Post.countDocuments()).toBe(0);
  });

  it('never returns the record of another user, even for the same request ID', async () => {
    const clientRequestId = randomUUID();
    await post({ clientRequestId, content: 'Private to Alice' });
    const res = await post({ clientRequestId, content: 'From Bob' }, 'bob');

    expect(res.status).toBe(201);
    expect(res.text).not.toContain('Private to Alice');
    expect((await list('bob')).body).toEqual([res.body]);
  });

  it('lists the newest posts first', async () => {
    for (const content of ['First', 'Second']) await post({ clientRequestId: randomUUID(), content });

    expect((await list()).body.map((item: { content: string }) => item.content)).toEqual(['Second', 'First']);
  });
});

describe('POST /api/realtime/auth', () => {
  const authorize = (channel_name: string, target = app) =>
    request(target)
      .post('/api/realtime/auth')
      .set('Authorization', 'Bearer alice-token')
      .send({ socket_id: '12.34', channel_name });

  it("signs the user's own channel", async () => {
    const signature = createHmac('sha256', 'test-secret').update('12.34:private-user-alice').digest('hex');

    expect((await authorize('private-user-alice')).body).toEqual({ auth: `test-key:${signature}` });
  });

  it.each(['private-user-bob', 'private-user-alice2', 'posts'])('refuses channel %s', async (channel) => {
    const res = await authorize(channel);

    expect([res.status, res.body.error.code]).toEqual([403, 'forbidden_channel']);
  });

  it('requires a token and a configured provider', async () => {
    const anonymous = await request(app)
      .post('/api/realtime/auth')
      .send({ socket_id: '12.34', channel_name: 'private-user-alice' });

    expect(anonymous.status).toBe(401);
    expect((await authorize('private-user-alice', createApp({ verifyToken, realtime: null }))).status).toBe(503);
  });
});
