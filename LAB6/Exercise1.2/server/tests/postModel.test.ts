import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { Post } from '../src/models/Post.js';

// Real mongod binary (in-memory storage) so validation, indexes and query plans are genuine.
let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Post.init();
}, 120_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(async () => {
  await Post.deleteMany({});
});

const valid = {
  authorUid: 'alice-uid',
  username: 'Alice',
  caption: 'Hello',
  mediaUrl: 'https://cdn.test/media/alice-uid/0f8fad5b-d9cb-469f-a165-70867728950e.png',
};

function winningIndex(plan: unknown): string | undefined {
  return /"indexName":"([^"]+)"/.exec(JSON.stringify(plan))?.[1];
}

describe('Post schema', () => {
  it('adds createdAt and updatedAt automatically', async () => {
    const post = await Post.create(valid);

    expect(post.createdAt).toBeInstanceOf(Date);
    expect(post.updatedAt).toBeInstanceOf(Date);
  });

  it.each(['authorUid', 'username', 'caption', 'mediaUrl'] as const)('requires %s', async (field) => {
    const { [field]: _omitted, ...rest } = valid;
    void _omitted;

    await expect(Post.create(rest)).rejects.toThrow(mongoose.Error.ValidationError);
  });

  it('enforces caption and URL length limits', async () => {
    await expect(Post.create({ ...valid, caption: 'a'.repeat(501) })).rejects.toThrow(/caption/);
    await expect(Post.create({ ...valid, caption: '   ' })).rejects.toThrow(/caption/);
    await expect(Post.create({ ...valid, mediaUrl: `https://cdn.test/${'a'.repeat(2048)}` })).rejects.toThrow(
      /mediaUrl/,
    );
  });

  it('throws on unknown fields instead of silently storing or dropping them', async () => {
    // Typed callers cannot even compile this; untrusted runtime input is typed unknown.
    const untrusted: unknown = { ...valid, isAdmin: true };

    // strict: 'throw' fails while casting, before any write is attempted.
    expect(() => new Post(untrusted)).toThrow(mongoose.Error.StrictModeError);
    expect(await Post.countDocuments()).toBe(0);
  });

  it('creates exactly the documented indexes', async () => {
    const indexes = await Post.collection.indexes();
    const byName = Object.fromEntries(indexes.map((index) => [index.name, index]));

    expect(Object.keys(byName).sort()).toEqual(['_id_', 'authorUid_1_createdAt_-1', 'createdAt_-1', 'mediaUrl_1']);
    expect(byName['createdAt_-1']?.key).toEqual({ createdAt: -1 });
    expect(byName['authorUid_1_createdAt_-1']?.key).toEqual({ authorUid: 1, createdAt: -1 });
    expect(byName['mediaUrl_1']?.unique).toBe(true);
  });

  it('serves the global and author feeds from their matching indexes', async () => {
    await Post.create([valid, { ...valid, authorUid: 'bob-uid', mediaUrl: `${valid.mediaUrl}?b` }]);

    const globalPlan = await Post.find().sort({ createdAt: -1 }).limit(20).explain('queryPlanner');
    const authorPlan = await Post.find({ authorUid: 'alice-uid' }).sort({ createdAt: -1 }).limit(20).explain(
      'queryPlanner',
    );

    expect(winningIndex(globalPlan)).toBe('createdAt_-1');
    expect(winningIndex(authorPlan)).toBe('authorUid_1_createdAt_-1');
  });
});

describe('database code', () => {
  // Mongoose 9 removed callback overloads entirely, so the compiler rejects error-first callbacks.
  it('contains no Mongoose 5 connection flags and awaits the connection', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.ts'));
    const source = files.map((file) => readFileSync(join('src', file), 'utf8')).join('\n');

    expect(source).not.toMatch(/useNewUrlParser|useUnifiedTopology|useCreateIndex|useFindAndModify/);
    expect(source).toContain('await mongoose.connect(');
  });
});
