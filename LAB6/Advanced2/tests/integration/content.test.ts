import { randomUUID } from 'node:crypto';

import { beforeEach, describe, expect, it } from 'vitest';

import { MODELS } from '../../src/content/models/index.ts';
import type { ContentKind } from '../../src/content/schemas.ts';
import { useTestApp } from './testApp.ts';
import type { TestUser } from './testApp.ts';

const t = useTestApp();
let alice: TestUser;
let bob: TestUser;

beforeEach(async () => {
  alice = await t.createUser('member');
  bob = await t.createUser('member');
});

const EXAMPLES: [ContentKind, object][] = [
  ['posts', { text: 'Hello' }],
  ['reels', { caption: 'Hello', videoUrl: 'https://example.com/a.mp4' }],
  ['streaks', { team: 'Example FC', losses: 0, note: 'Hello' }],
];
const create = (user: TestUser, kind: ContentKind, body: object) =>
  t.send(user, 'post', `/api/content/${kind}`, { clientRequestId: randomUUID(), ...body });

describe.each(EXAMPLES)('/api/content/%s', (kind, payload) => {
  it('creates, reads and edits content of the signed-in author', async () => {
    const created = await create(alice, kind, payload);
    expect(created.status).toBe(201);
    expect(created.body).toEqual({
      id: expect.any(String),
      kind,
      authorId: alice.id,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
      ...payload,
    });

    const path = `/api/content/${kind}/${created.body.id}`;
    expect((await t.send(bob, 'get', path)).body).toEqual(created.body);

    const [field] = Object.keys(payload);
    const edited = await t.send(alice, 'patch', path, { [field as string]: 'Changed' });
    expect([edited.status, edited.body]).toEqual([
      200,
      { ...created.body, [field as string]: 'Changed', updatedAt: expect.any(String) },
    ]);
  });
});

describe('deduplication', () => {
  it('stores concurrent retries of one request once', async () => {
    const body = { clientRequestId: randomUUID(), text: 'Only once' };
    const responses = await Promise.all(Array.from({ length: 10 }, () => create(alice, 'posts', body)));

    expect(responses.map((response) => response.status).sort()).toEqual([...Array(9).fill(200), 201]);
    expect(new Set(responses.map((response) => response.body.id)).size).toBe(1);
    expect(await MODELS.posts.countDocuments({ clientRequestId: body.clientRequestId })).toBe(1);
  });

  it('keeps the request IDs of two authors apart', async () => {
    const body = { clientRequestId: randomUUID(), text: 'Same ID' };
    await create(alice, 'posts', body);
    const response = await create(bob, 'posts', body);
    expect([response.status, response.body.authorId]).toEqual([201, bob.id]);
  });
});

describe('protection', () => {
  it('refuses to edit the content of another user, whatever their role', async () => {
    const { body } = await create(alice, 'posts', { text: 'Mine' });
    const moderator = await t.createUser('moderator');
    for (const user of [bob, moderator]) {
      const response = await t.send(user, 'patch', `/api/content/posts/${body.id}`, { text: 'Taken over' });
      expect([response.status, response.body.error.code]).toEqual([403, 'not_the_author']);
    }
    expect((await t.send(alice, 'get', `/api/content/posts/${body.id}`)).body.text).toBe('Mine');
  });

  it.each([
    ['an author in the body', 'posts', { text: 'x', authorId: randomUUID() }],
    ['a missing text', 'posts', {}],
    ['a blank text', 'posts', { text: '   ' }],
    ['a text that is too long', 'posts', { text: 'x'.repeat(1001) }],
    ['an operator object', 'posts', { text: { $gt: '' } }],
    ['a script address', 'reels', { caption: 'x', videoUrl: 'javascript:alert(1)' }],
    ['an unknown kind', 'users', { text: 'x' }],
  ])('rejects %s', async (_name, kind, body) => {
    expect((await create(alice, kind as ContentKind, body)).status).toBe(400);
  });

  it('rejects changes to protected fields and empty changes', async () => {
    const { body } = await create(alice, 'posts', { text: 'Mine' });
    for (const changes of [{ authorId: bob.id }, { createdAt: '2020-01-01' }, {}]) {
      expect((await t.send(alice, 'patch', `/api/content/posts/${body.id}`, changes)).status).toBe(400);
    }
  });

  it('answers 401, 403 and 404', async () => {
    const outsider = await t.createUser();
    const missing = `/api/content/posts/${'0'.repeat(24)}`;
    expect((await create({ id: '', uid: '' }, 'posts', { text: 'x' })).status).toBe(401);
    expect((await create(outsider, 'posts', { text: 'x' })).status).toBe(403);
    expect((await t.send(alice, 'get', missing)).status).toBe(404);
    expect((await t.send(alice, 'patch', missing, { text: 'x' })).status).toBe(404);
  });
});

describe('GET /api/feed', () => {
  it('merges the visible entries of all kinds, newest first', async () => {
    const ids: string[] = [];
    for (const [kind, payload] of EXAMPLES) ids.unshift((await create(alice, kind, payload)).body.id);
    const { body: hidden } = await create(alice, 'posts', { text: 'Hidden' });
    await MODELS.posts.updateOne({ _id: hidden.id }, { hidden: true });

    const { body: feed } = await t.send(bob, 'get', '/api/feed');
    expect(feed.slice(0, 3).map((item: { id: string }) => item.id)).toEqual(ids);
    expect(JSON.stringify(feed)).not.toMatch(/Hidden|clientRequestId|moderation/);
  });

  it('is closed without the permission', async () => {
    expect((await t.send({ id: '', uid: '' }, 'get', '/api/feed')).status).toBe(401);
    expect((await t.send(await t.createUser(), 'get', '/api/feed')).status).toBe(403);
  });
});

it('leaves PostgreSQL without any content', async () => {
  const tables = await t.prisma.$queryRaw<{ name: string }[]>`
    SELECT relname::text AS name FROM pg_stat_user_tables ORDER BY relname`;
  expect(tables.map((table) => table.name)).toEqual([
    '_prisma_migrations',
    'moderation_audit_events',
    'roles',
    'user_roles',
    'users',
  ]);
});
