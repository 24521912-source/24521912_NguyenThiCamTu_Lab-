import { describe, expect, it } from 'vitest';

import { parsePostList, PostSchema } from '../src/features/feed/post.schema';
import { makePost } from './fixtures';

describe('PostSchema', () => {
  it('accepts a valid post', () => {
    expect(PostSchema.safeParse(makePost('a')).success).toBe(true);
  });

  it.each([
    ['missing _id', { ...makePost('a'), _id: undefined }],
    ['empty _id', makePost('', {})],
    ['invalid mediaUrl', makePost('a', { mediaUrl: 'not a url' })],
    ['invalid createdAt', makePost('a', { createdAt: 'yesterday' })],
    ['non-object payload', 'inserted'],
    ['null payload', null],
  ])('rejects %s', (_label, payload) => {
    expect(PostSchema.safeParse(payload).success).toBe(false);
  });
});

describe('parsePostList', () => {
  it('drops invalid items and keeps valid ones in order', () => {
    const result = parsePostList([makePost('a'), { _id: 'broken' }, makePost('b')]);
    expect(result.map((post) => post._id)).toEqual(['a', 'b']);
  });

  it('rejects a non-array payload', () => {
    expect(() => parsePostList({ posts: [] })).toThrow('invalid post data');
  });
});
