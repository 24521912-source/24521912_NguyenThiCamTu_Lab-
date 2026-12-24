import { describe, expect, it } from 'vitest';

import {
  createPostRequestSchema,
  deltaSchema,
  demoRecords,
  demoUpdates,
  matchSchema,
  MEDIA_RULES,
  postSchema,
  signMediaRequestSchema,
  signMediaResponseSchema,
  snapshotSchema,
  standingsSnapshotSchema,
} from './index.ts';

const post = {
  id: 'post-1',
  version: 1,
  authorUid: 'alice-uid',
  authorName: 'alice',
  caption: 'A caption',
  imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/a.png',
  imageAlt: 'A staircase',
  dossierId: null,
  verification: 'unverified',
  isDemo: false,
  createdAt: '2026-12-24T08:00:00.000Z',
};
const createPost = {
  clientRequestId: '3f0c1f4e-6c1a-4b36-9a55-0a6d2f5f8d11',
  caption: '  A caption ',
  imageAlt: 'A staircase',
  dossierId: null,
  publicId: 'evidence/a',
};

describe('evidence contracts', () => {
  it('accepts a canonical post and trims user text', () => {
    expect(postSchema.parse(post)).toEqual(post);
    expect(createPostRequestSchema.parse(createPost).caption).toBe('A caption');
  });

  it.each([
    ['an author chosen by the client', { authorUid: 'someone-else' }],
    ['a verification chosen by the client', { verification: 'verified' }],
    ['a blank caption', { caption: '   ' }],
    ['a missing image description', { imageAlt: '' }],
    ['a request ID that is not a UUID', { clientRequestId: '1' }],
  ])('rejects a new post with %s', (_name, change) => {
    expect(createPostRequestSchema.safeParse({ ...createPost, ...change }).success).toBe(false);
  });

  it.each(['http://insecure.example/a.png', 'javascript:alert(1)', '/media/../secret.png', '//evil.example/a.png'])(
    'rejects the media address %s',
    (imageUrl) => {
      expect(postSchema.safeParse({ ...post, imageUrl }).success).toBe(false);
    },
  );
});

describe('media contracts', () => {
  const { image, video } = MEDIA_RULES;

  it.each([
    [{ kind: 'image', mimeType: 'image/webp', size: image.maxBytes }, true],
    [{ kind: 'image', mimeType: 'image/webp', size: image.maxBytes + 1 }, false],
    [{ kind: 'image', mimeType: 'image/svg+xml', size: 10 }, false],
    [{ kind: 'image', mimeType: 'video/mp4', size: 10 }, false],
    [{ kind: 'image', mimeType: 'image/png', size: 0 }, false],
    [{ kind: 'video', mimeType: 'video/webm', size: video.maxBytes }, true],
    [{ kind: 'video', mimeType: 'video/webm', size: video.maxBytes + 1 }, false],
  ])('checks type and size of %j', (request, ok) => {
    expect(signMediaRequestSchema.safeParse(request).success).toBe(ok);
  });

  it('rejects an upload address on another host', () => {
    const fields = { api_key: 'k', timestamp: '1', signature: 's', public_id: 'p', allowed_formats: 'jpg', overwrite: 'false' };
    const response = { uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload', fields, expiresAt: post.createdAt };
    expect(signMediaResponseSchema.safeParse(response).success).toBe(true);
    expect(signMediaResponseSchema.safeParse({ ...response, uploadUrl: 'https://evil.example/upload' }).success).toBe(false);
  });
});

describe('live data contracts', () => {
  it('accepts every demo record', () => {
    const records = [demoRecords, ...demoUpdates.map((update) => update.records)];
    for (const { matches, standings, reactions } of records) {
      const empty = { posts: [], reels: [], dossiers: [], petition: null, streaks: [] };
      expect(snapshotSchema.safeParse({ ...empty, matches, standings, reactions }).success).toBe(true);
    }
  });

  it.each([
    ['a completed match without a score', { homeScore: null }],
    ['a team that plays itself', { awayTeam: demoRecords.matches[0]?.homeTeam }],
    ['a scheduled match with a score', { status: 'scheduled' }],
  ])('rejects %s', (_name, change) => {
    expect(matchSchema.safeParse({ ...demoRecords.matches[0], ...change }).success).toBe(false);
  });

  it('rejects a table that lists a team twice', () => {
    const [snapshot] = demoRecords.standings;
    expect(standingsSnapshotSchema.safeParse({ ...snapshot, rows: [snapshot?.rows[0], snapshot?.rows[0]] }).success).toBe(false);
  });

  it('matches the record of a delta to its entity', () => {
    const committedAt = post.createdAt;
    expect(deltaSchema.safeParse({ entity: 'post', committedAt, record: post }).success).toBe(true);
    expect(deltaSchema.safeParse({ entity: 'match', committedAt, record: post }).success).toBe(false);
    expect(deltaSchema.safeParse({ entity: 'unknown', committedAt, record: post }).success).toBe(false);
  });
});
