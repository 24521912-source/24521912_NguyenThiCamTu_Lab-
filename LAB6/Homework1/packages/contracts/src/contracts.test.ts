import { describe, expect, it } from 'vitest';

import {
  CreatePostRequestSchema,
  MAX_CAPTION_LENGTH,
  MAX_UPLOAD_BYTES,
  PostSchema,
  SignMediaRequestSchema,
  SignMediaResponseSchema,
} from './index.ts';

const post = {
  _id: '665f1c2e8b3a4d0012345678',
  authorUid: 'uid-1',
  username: 'Alice',
  caption: 'A caption',
  mediaUrl: 'https://res.cloudinary.com/demo/image/upload/v1/a.png',
  createdAt: '2026-12-24T08:00:00.000Z',
};

describe('PostSchema', () => {
  it('accepts a canonical post', () => {
    expect(PostSchema.parse(post)).toEqual(post);
  });

  it.each([
    ['a numeric _id', { _id: 1 }],
    ['a missing author', { authorUid: undefined }],
    ['an empty caption', { caption: '   ' }],
    ['a javascript: URL', { mediaUrl: 'javascript:alert(1)' }],
    ['a plain http URL', { mediaUrl: 'http://res.cloudinary.com/a.png' }],
    ['a non-ISO timestamp', { createdAt: 'yesterday' }],
  ])('rejects %s', (_label, change) => {
    expect(PostSchema.safeParse({ ...post, ...change }).success).toBe(false);
  });
});

describe('CreatePostRequestSchema', () => {
  it('trims the caption', () => {
    expect(CreatePostRequestSchema.parse({ caption: ' hi ', publicId: 'a/b' }).caption).toBe('hi');
  });

  it.each([
    ['a client-supplied author', { caption: 'hi', publicId: 'a', authorUid: 'mallory' }],
    ['a client-supplied URL', { caption: 'hi', publicId: 'a', mediaUrl: 'https://evil.test/a.png' }],
    ['a missing publicId', { caption: 'hi' }],
    ['a long caption', { caption: 'x'.repeat(MAX_CAPTION_LENGTH + 1), publicId: 'a' }],
  ])('rejects %s', (_label, body) => {
    expect(CreatePostRequestSchema.safeParse(body).success).toBe(false);
  });
});

describe('SignMediaRequestSchema', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts %s up to exactly 5 MiB', (mimeType) => {
    expect(MAX_UPLOAD_BYTES).toBe(5_242_880);
    expect(SignMediaRequestSchema.safeParse({ mimeType, size: MAX_UPLOAD_BYTES }).success).toBe(true);
  });

  it.each([
    ['an empty file', { mimeType: 'image/png', size: 0 }],
    ['a negative size', { mimeType: 'image/png', size: -1 }],
    ['one byte too many', { mimeType: 'image/png', size: MAX_UPLOAD_BYTES + 1 }],
    ['a string size', { mimeType: 'image/png', size: '10' }],
    ['a GIF', { mimeType: 'image/gif', size: 10 }],
    ['an SVG', { mimeType: 'image/svg+xml', size: 10 }],
    ['an empty body', {}],
    ['a missing body', undefined],
  ])('rejects %s', (_label, body) => {
    expect(SignMediaRequestSchema.safeParse(body).success).toBe(false);
  });
});

describe('SignMediaResponseSchema', () => {
  const response = {
    uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload',
    fields: {
      api_key: '1',
      timestamp: '1700000000',
      signature: 'abc',
      public_id: 'evidence-feed/x/y',
      allowed_formats: 'jpg,png,webp',
      overwrite: 'false',
    },
    expiresAt: '2026-12-24T09:00:00.000Z',
  };

  it('accepts signed parameters', () => {
    expect(SignMediaResponseSchema.parse(response)).toEqual(response);
  });

  it('rejects another upload host and unexpected fields such as a secret', () => {
    expect(SignMediaResponseSchema.safeParse({ ...response, uploadUrl: 'https://evil.test/upload' }).success).toBe(false);
    expect(SignMediaResponseSchema.safeParse({ ...response, api_secret: 'oops' }).success).toBe(false);
  });
});
