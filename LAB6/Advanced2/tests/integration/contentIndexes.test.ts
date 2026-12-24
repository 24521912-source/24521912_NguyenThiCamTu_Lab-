import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ensureContentIndexes, MODELS } from '../../src/content/models/index.ts';
import type { ContentKind } from '../../src/content/schemas.ts';
import { connectMongo, disconnectMongo } from '../../src/db/mongo.ts';
import { testUrls } from './databases.ts';

const EXAMPLES: Record<ContentKind, object> = {
  posts: { text: 'Hello' },
  reels: { caption: 'Hello', videoUrl: 'https://example.com/a.mp4' },
  streaks: { team: 'Example FC', losses: 3, note: 'Hello' },
};

beforeAll(async () => {
  await connectMongo(testUrls.mongo());
  await ensureContentIndexes();
});
afterAll(disconnectMongo);

describe.each(Object.keys(MODELS) as ContentKind[])('%s', (kind) => {
  const model = MODELS[kind];

  it('has the indexes in the real database', async () => {
    expect(model.collection.collectionName).toBe(kind);
    const indexes = await model.collection.indexes();
    expect(indexes).toContainEqual(expect.objectContaining({ key: { createdAt: -1 } }));
    expect(indexes).toContainEqual(
      expect.objectContaining({ key: { authorId: 1, clientRequestId: 1 }, unique: true }),
    );
  });

  it('refuses a second document for one request, but not for another author', async () => {
    const document = { ...EXAMPLES[kind], authorId: randomUUID(), clientRequestId: randomUUID() };
    await model.create(document);
    await expect(model.create(document)).rejects.toMatchObject({ code: 11000 });
    await expect(model.create({ ...document, authorId: randomUUID() })).resolves.toBeDefined();
  });

  it('refuses unknown and missing fields', async () => {
    const document = { ...EXAMPLES[kind], authorId: randomUUID(), clientRequestId: randomUUID() };
    const withRole = { ...document, role: 'admin' };
    await expect(model.create(withRole)).rejects.toThrow(/role/);
    await expect(model.create({ authorId: randomUUID(), clientRequestId: randomUUID() })).rejects.toThrow(/required/);
  });
});
