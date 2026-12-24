import { describe, expect, it } from 'vitest';

import { ApiErrorSchema, MutationStateSchema } from '../../src/shared/mutation.schema.ts';
import {
  CreatePostRequestSchema,
  isEquivalentPayload,
  MAX_CONTENT_LENGTH,
  PostSchema,
} from '../../src/shared/post.schema.ts';
import { ChannelAuthRequestSchema, PostEventSchema, userChannel } from '../../src/shared/realtime.schema.ts';

const clientRequestId = '3f2b8c1e-6a4d-4e5f-9b7a-1c2d3e4f5a6b';
const post = {
  id: 'post-1',
  clientRequestId,
  ownerUid: 'alice',
  authorName: 'Alice',
  content: 'Hello',
  revision: 1,
  createdAt: '2026-12-24T10:00:00.000Z',
};

describe('create request', () => {
  it('normalizes content and the request ID', () => {
    expect(
      CreatePostRequestSchema.parse({ clientRequestId: clientRequestId.toUpperCase(), content: '  Hello \n' }),
    ).toEqual({ clientRequestId, content: 'Hello' });
  });

  it.each([
    ['a missing request ID', { content: 'Hello' }],
    ['a request ID that is not a UUID', { clientRequestId: 'abc', content: 'Hello' }],
    ['empty content', { clientRequestId, content: '' }],
    ['blank content', { clientRequestId, content: '  \n ' }],
    ['content that is too long', { clientRequestId, content: 'x'.repeat(MAX_CONTENT_LENGTH + 1) }],
    ['content that is not text', { clientRequestId, content: { $gt: '' } }],
    ['a client-supplied owner', { clientRequestId, content: 'Hello', ownerUid: 'mallory' }],
  ])('rejects %s', (_label, body) => {
    expect(CreatePostRequestSchema.safeParse(body).success).toBe(false);
  });
});

describe('canonical post', () => {
  it('has one shape for REST and realtime', () => {
    expect(PostSchema.parse(post)).toEqual(post);
    expect(PostEventSchema.parse(post)).toEqual(PostSchema.parse(post));
  });

  it.each(['id', 'clientRequestId', 'ownerUid', 'revision', 'createdAt'])('requires %s', (field) => {
    expect(PostSchema.safeParse({ ...post, [field]: undefined }).success).toBe(false);
  });
});

it('compares payloads after normalization', () => {
  const parse = (content: string) => CreatePostRequestSchema.parse({ clientRequestId, content });

  expect(isEquivalentPayload(parse('Hello'), parse(' Hello '))).toBe(true);
  expect(isEquivalentPayload(parse('Hello'), parse('hello'))).toBe(false);
});

it('defines the four mutation states', () => {
  expect(MutationStateSchema.options).toEqual(['pending', 'confirmed', 'retryable', 'failed']);
});

it('accepts only known error codes', () => {
  expect(ApiErrorSchema.safeParse({ error: { code: 'expired_token', message: 'x' } }).success).toBe(true);
  expect(ApiErrorSchema.safeParse({ error: { code: 'other', message: 'x' } }).success).toBe(false);
});

it('validates channel authorization requests', () => {
  const channel_name = userChannel('alice');

  expect(channel_name).toBe('private-user-alice');
  expect(ChannelAuthRequestSchema.safeParse({ socket_id: '12.34', channel_name }).success).toBe(true);
  expect(ChannelAuthRequestSchema.safeParse({ socket_id: '12.34:x', channel_name }).success).toBe(false);
});
