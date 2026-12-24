import { randomUUID } from 'node:crypto';

import { expect, it } from 'vitest';

import { Post } from '../../src/server/models/Post.ts';
import { RequestConflictError } from '../../src/server/services/post.errors.ts';
import { createPost, listPosts } from '../../src/server/services/post.service.ts';
import { useTestDatabase } from './database.ts';

useTestDatabase();

const alice = { uid: 'alice', name: 'Alice' };
const bob = { uid: 'bob', name: 'Bob' };

it('has the compound unique index in MongoDB', async () => {
  const indexes = await Post.collection.indexes();

  expect(indexes).toContainEqual(
    expect.objectContaining({ key: { ownerUid: 1, clientRequestId: 1 }, unique: true }),
  );
});

it('lets MongoDB itself reject a second record', async () => {
  const record = { ownerUid: 'alice', clientRequestId: randomUUID(), authorName: 'Alice', content: 'Hello' };

  // The raw driver bypasses Mongoose and the service.
  await Post.collection.insertOne({ ...record });
  await expect(Post.collection.insertOne({ ...record })).rejects.toMatchObject({ code: 11000 });
});

it('creates one record for concurrent equivalent requests', async () => {
  const request = { clientRequestId: randomUUID(), content: 'Hello' };
  const results = await Promise.all(Array.from({ length: 25 }, () => createPost(alice, request)));

  expect(results.filter((result) => result.created)).toHaveLength(1);
  for (const { post } of results) expect(post).toEqual(results[0]?.post);
  expect(await Post.countDocuments()).toBe(1);
});

it('rejects a reused ID with different content and keeps the original', async () => {
  const clientRequestId = randomUUID();
  await createPost(alice, { clientRequestId, content: 'Original' });

  await expect(createPost(alice, { clientRequestId, content: 'Changed' })).rejects.toThrow(RequestConflictError);
  expect((await listPosts('alice')).map((post) => post.content)).toEqual(['Original']);
});

it('accepts one of several concurrent conflicting requests', async () => {
  const clientRequestId = randomUUID();
  const results = await Promise.allSettled(
    Array.from({ length: 10 }, (_, index) => createPost(alice, { clientRequestId, content: `Version ${index}` })),
  );

  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  for (const result of results) {
    if (result.status === 'rejected') expect(result.reason).toBeInstanceOf(RequestConflictError);
  }
  expect(await Post.countDocuments()).toBe(1);
});

it('scopes request IDs and lists to the owner', async () => {
  const clientRequestId = randomUUID();
  await createPost(alice, { clientRequestId, content: 'From Alice' });
  const result = await createPost(bob, { clientRequestId, content: 'From Bob' });

  expect(result).toMatchObject({ created: true, post: { ownerUid: 'bob', content: 'From Bob', revision: 1 } });
  expect((await listPosts('alice')).map((post) => post.content)).toEqual(['From Alice']);
});

it('creates separate records for deliberate repeats of the same text', async () => {
  await createPost(alice, { clientRequestId: randomUUID(), content: 'Again' });
  await createPost(alice, { clientRequestId: randomUUID(), content: 'Again' });

  expect(await listPosts('alice')).toHaveLength(2);
});
