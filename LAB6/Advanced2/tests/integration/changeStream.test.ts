import { randomUUID } from 'node:crypto';

import { mongo } from 'mongoose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MODELS } from '../../src/content/models/index.ts';
import { mongoDb } from '../../src/db/mongo.ts';
import { startFeedStream } from '../../src/realtime/changeStream.ts';
import type { FeedEvent } from '../../src/realtime/eventSchema.ts';
import { forgetPosition } from '../../src/realtime/resumeTokenStore.ts';
import { useTestApp } from './testApp.ts';
import type { TestUser } from './testApp.ts';

// The Change Stream is real. Only the Pusher service is replaced, by a list of sent events.
const t = useTestApp();
let author: TestUser;
let sent: FeedEvent[];
let stop: (() => Promise<void>) | undefined;

const record = async (event: FeedEvent) => void sent.push(event);
const start = (publish: (event: FeedEvent) => Promise<void> = record) => {
  stop = startFeedStream(mongoDb(), publish, 50);
};
const createPost = async (text: string): Promise<string> =>
  (await t.send(author, 'post', '/api/content/posts', { clientRequestId: randomUUID(), text })).body.id;
const texts = () => sent.map((event) => (event.type === 'upsert' && 'text' in event.item ? event.item.text : event.type));
const position = () => mongoDb().collection('feed_stream_position').findOne();

/** Waits until the stream has stored its starting point, so later writes belong to it. */
const started = () => vi.waitFor(async () => expect(await position()).toBeTruthy());

beforeEach(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await forgetPosition(mongoDb());
  author = await t.createUser('member');
  sent = [];
});
afterEach(async () => {
  await stop?.();
  stop = undefined;
});

describe('feed stream', () => {
  it('publishes a real write with public fields only', async () => {
    start();
    await started();
    const id = await createPost('Live');
    await vi.waitFor(() => expect(sent).toHaveLength(1));

    const stored = (await t.send(author, 'get', `/api/content/posts/${id}`)).body;
    expect(sent).toEqual([{ type: 'upsert', eventId: expect.any(String), item: stored }]);
    expect(Object.keys(stored).sort()).toEqual(['authorId', 'createdAt', 'id', 'kind', 'text', 'updatedAt']);
  });

  it('removes hidden content, brings it back when restored and reports deletions', async () => {
    const moderator = await t.createUser('moderator');
    const targetId = await createPost('Reviewed');
    start();
    await started();
    const decide = (action: string) =>
      t.send(moderator, 'post', '/api/moderation/actions', {
        operationId: randomUUID(),
        kind: 'posts',
        targetId,
        action,
        reason: 'other',
      });

    await decide('hide');
    await vi.waitFor(() => expect(sent.at(-1)).toMatchObject({ type: 'remove', kind: 'posts', id: targetId }));
    expect(JSON.stringify(sent)).not.toContain('Reviewed');
    await decide('restore');
    await vi.waitFor(() => expect(sent.at(-1)).toMatchObject({ type: 'upsert', item: { id: targetId } }));
    await MODELS.posts.deleteOne({ _id: targetId });
    await vi.waitFor(() => expect(sent).toHaveLength(3));
    expect(sent[2]).toMatchObject({ type: 'remove', id: targetId });
  });

  it('allows one listener per process and a new one after stopping', async () => {
    start();
    expect(() => startFeedStream(mongoDb(), record)).toThrow('already running');
    await stop?.();
    start();
    await started();
    await createPost('Once');
    await vi.waitFor(() => expect(sent).toHaveLength(1));
  });

  it('continues after a restart with what was written in between', async () => {
    start();
    await started();
    await createPost('Before');
    await vi.waitFor(async () => expect((await position())?.resumeToken).toBeTruthy());
    await stop?.();

    await createPost('Meanwhile');
    expect(texts()).toEqual(['Before']);
    start();
    await vi.waitFor(() => expect(texts()).toEqual(['Before', 'Meanwhile']));
  });

  it('saves the position only after publishing and repeats a failed event with the same ID', async () => {
    const attempts: string[] = [];
    let available = false;
    start(async (event) => {
      attempts.push(event.eventId);
      if (!available) throw new Error('Pusher is unreachable');
      await record(event);
    });
    await started();
    await createPost('First');
    await createPost('Second');

    await vi.waitFor(() => expect(attempts.length).toBeGreaterThan(1));
    expect((await position())?.resumeToken).toBeUndefined();
    available = true;
    await vi.waitFor(() => expect(texts()).toEqual(['First', 'Second']));
    expect(new Set(attempts).size).toBe(2);
    expect((await position())?.resumeToken).toBeTruthy();
  });

  it('survives a lost cursor without missing or repeating events', async () => {
    start();
    await started();
    await createPost('Before');
    await vi.waitFor(() => expect(sent).toHaveLength(1));

    await mongoDb().admin().command({ killAllSessions: [] });
    await createPost('After');
    await vi.waitFor(() => expect(texts()).toEqual(['Before', 'After']), 10_000);
  });

  it('starts at the present when the stored position is too old', async () => {
    // Simulated: the oplog of a test server is too young to lose its history.
    vi.spyOn(mongoDb(), 'watch').mockImplementationOnce(() => {
      throw Object.assign(new Error('The resume point is no longer in the oplog'), { code: 286 });
    });
    await mongoDb()
      .collection<{ _id: string; startAt: mongo.Timestamp }>('feed_stream_position')
      .insertOne({ _id: 'feed', startAt: new mongo.Timestamp({ t: 1, i: 1 }) });
    start();
    await vi.waitFor(async () => expect((await position())?.startAt.t).toBeGreaterThan(1));
    await createPost('Still alive');
    await vi.waitFor(() => expect(texts()).toEqual(['Still alive']));
  });

  it('skips a document that does not fit the schema', async () => {
    start();
    await started();
    await mongoDb().collection('posts').insertOne({ authorId: 'nobody', clientRequestId: randomUUID(), text: 'x' });
    await createPost('Valid');
    await vi.waitFor(() => expect(texts()).toEqual(['Valid']));
  });
});

describe('POST /api/realtime/auth', () => {
  const authorize = (user: TestUser, channel_name = 'private-feed') =>
    t.send(user, 'post', '/api/realtime/auth', { socket_id: '1.2', channel_name });

  it('signs only the feed channel, and only for readers', async () => {
    expect((await authorize(author)).body.auth).toMatch(/^test-key:[0-9a-f]{64}$/);
    expect((await authorize(author, 'private-admin')).status).toBe(403);
    expect((await authorize(await t.createUser())).status).toBe(403);
    expect((await authorize({ id: '', uid: '' })).status).toBe(401);
  });
});
