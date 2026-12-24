import { randomUUID } from 'node:crypto';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MODELS } from '../../src/content/models/index.ts';
import type { PrismaClient } from '../../src/generated/prisma/client.ts';
import { moderate } from '../../src/moderation/moderationService.ts';
import type { ModerationRequest } from '../../src/moderation/moderationService.ts';
import { reconcile } from '../../src/moderation/reconcile.ts';
import { useTestApp } from './testApp.ts';
import type { TestUser } from './testApp.ts';

const t = useTestApp();
let author: TestUser;
let moderator: TestUser;
let targetId: string;

beforeEach(async () => {
  author = await t.createUser('member');
  moderator = await t.createUser('moderator');
  const body = { clientRequestId: randomUUID(), text: 'Under review' };
  targetId = (await t.send(author, 'post', '/api/content/posts', body)).body.id;
});

const request = (fields: Partial<ModerationRequest> = {}): ModerationRequest => ({
  operationId: randomUUID(),
  kind: 'posts',
  targetId,
  action: 'hide',
  reason: 'spam',
  ...fields,
});
const send = (body: object, user = moderator) => t.send(user, 'post', '/api/moderation/actions', body);
const isHidden = async () => (await MODELS.posts.findById(targetId).orFail()).hidden;

/** Types and contexts of the events about the target, oldest first. */
async function history(id = targetId) {
  const { body } = await t.send(moderator, 'get', `/api/moderation/audit?targetId=${id}`);
  return (body as { eventType: string; operationId: string; context: object }[]).reverse();
}

/** The write to MongoDB fails once, as it does when the server becomes unreachable. */
function failNextMongoWrite() {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(MODELS.posts, 'updateOne').mockImplementationOnce(() => {
    throw new Error('MongoDB is unreachable');
  });
}

/** PostgreSQL accepts the attempt but no outcome, as when it stops after the MongoDB write. */
function withoutOutcomes(): PrismaClient {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  return t.prisma.$extends({
    query: {
      moderationAuditEvent: {
        create: ({ args, query }) =>
          args.data.eventType === 'attempted' ? query(args) : Promise.reject(new Error('PostgreSQL is unreachable')),
      },
    },
  }) as unknown as PrismaClient;
}

describe('POST /api/moderation/actions', () => {
  it('hides and restores content between an attempt and an outcome', async () => {
    const hide = request();
    expect((await send(hide)).status).toBe(200);
    const path = `/api/content/posts/${targetId}`;
    expect((await t.send(author, 'get', path)).status).toBe(404);
    expect((await t.send(author, 'patch', path, { text: 'Edited while hidden' })).status).toBe(404);
    expect((await t.send(moderator, 'get', path)).status).toBe(200);

    const restore = request({ action: 'restore', reason: 'appeal_accepted' });
    expect((await send(restore)).status).toBe(200);
    expect((await t.send(author, 'get', path)).body.text).toBe('Under review');

    expect(await history()).toMatchObject([
      { eventType: 'attempted', operationId: hide.operationId, action: 'content.hide', actorId: moderator.id },
      { eventType: 'completed', operationId: hide.operationId, context: { kind: 'posts', reason: 'spam' } },
      { eventType: 'attempted', operationId: restore.operationId, action: 'content.restore' },
      { eventType: 'completed', operationId: restore.operationId },
    ]);
    const { moderationOperationId } = await MODELS.posts.findById(targetId).orFail();
    expect(moderationOperationId).toBe(restore.operationId);
  });

  it('is closed to members, including the audit log', async () => {
    expect((await send(request(), author)).status).toBe(403);
    expect((await t.send(author, 'get', `/api/moderation/audit?targetId=${targetId}`)).status).toBe(403);
    expect(await history()).toEqual([]);
  });

  it('rejects free text and unknown fields', async () => {
    expect((await send({ ...request(), reason: 'The user Alice is annoying' })).status).toBe(400);
    expect((await send({ ...request(), actorId: author.id })).status).toBe(400);
  });

  it('records a missing target as failed', async () => {
    const missing = '0'.repeat(24);
    expect((await send(request({ targetId: missing }))).status).toBe(404);
    expect((await history(missing)).slice(-2)).toMatchObject([
      { eventType: 'attempted' },
      { eventType: 'failed', context: { failure: 'target_not_found' } },
    ]);
  });

  it('performs concurrent requests with one operation ID once', async () => {
    const body = request();
    const responses = await Promise.all(Array.from({ length: 6 }, () => send(body)));
    expect(responses.map((response) => response.status)).toEqual(Array(6).fill(200));
    expect(await history()).toHaveLength(2);
  });

  it('refuses an operation ID that was used for another decision', async () => {
    const body = request();
    await send(body);
    expect((await send({ ...body, action: 'restore' })).body.error.code).toBe('operation_conflict');
    expect(await isHidden()).toBe(true);
  });
});

describe('failure between the databases', () => {
  it('finishes after a retry when the MongoDB write failed', async () => {
    failNextMongoWrite();
    const body = request();
    const first = await send(body);
    expect([first.status, first.body.error.code]).toEqual([503, 'operation_unfinished']);
    expect(await isHidden()).toBe(false);
    expect(await history()).toMatchObject([{ eventType: 'attempted' }]);

    expect((await send(body)).status).toBe(200);
    expect(await isHidden()).toBe(true);
    expect(await history()).toMatchObject([{ eventType: 'attempted' }, { eventType: 'completed' }]);
  });

  it('is reconciled when the outcome was not recorded, and only once', async () => {
    await expect(moderate(withoutOutcomes(), moderator.id, request())).rejects.toMatchObject({ status: 503 });
    expect(await isHidden()).toBe(true);
    const [attempt] = await history();

    expect(await reconcile(t.prisma)).toEqual({ completed: 0, failed: 0, unfinished: 0 }); // too recent
    expect(await reconcile(t.prisma, 0)).toEqual({ completed: 1, failed: 0, unfinished: 0 });
    expect(await reconcile(t.prisma, 0)).toEqual({ completed: 0, failed: 0, unfinished: 0 });

    const events = await history();
    expect(events).toHaveLength(2);
    expect(events[0]).toEqual(attempt);
    expect(events[1]).toMatchObject({ eventType: 'completed', context: { recoveredBy: 'reconciliation' } });
  });

  it('does not let an old decision overwrite a newer one', async () => {
    failNextMongoWrite();
    const stale = request();
    expect((await send(stale)).status).toBe(503);
    await send(request());
    await send(request({ action: 'restore' }));

    expect(await reconcile(t.prisma, 0)).toEqual({ completed: 0, failed: 1, unfinished: 0 });
    expect(await isHidden()).toBe(false);
    expect((await history()).at(-1)).toMatchObject({
      operationId: stale.operationId,
      eventType: 'failed',
      context: { failure: 'superseded' },
    });
    expect((await send(stale)).status).toBe(409);
  });

  it('keeps an operation open while MongoDB is still unreachable', async () => {
    failNextMongoWrite();
    await send(request());
    failNextMongoWrite();
    expect(await reconcile(t.prisma, 0)).toEqual({ completed: 0, failed: 0, unfinished: 1 });
    expect(await reconcile(t.prisma, 0)).toEqual({ completed: 1, failed: 0, unfinished: 0 });
  });
});
