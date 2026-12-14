import { describe, expect, it } from 'vitest';

import { mergeInitialPosts, prependPost } from '../src/features/feed/feedState';
import { makePost } from './fixtures';

const ids = (posts: { _id: string }[]) => posts.map((post) => post._id);

describe('prependPost', () => {
  it('prepends a new post', () => {
    expect(ids(prependPost([makePost('a')], makePost('b')))).toEqual(['b', 'a']);
  });

  it('ignores a duplicate _id and keeps the original entry', () => {
    const prev = [makePost('a', { caption: 'original' })];
    const next = prependPost(prev, makePost('a', { caption: 'replayed' }));

    expect(next).toBe(prev);
    expect(next[0]?.caption).toBe('original');
  });
});

describe('mergeInitialPosts', () => {
  it('keeps accepted posts ahead of a late initial response', () => {
    const accepted = [makePost('delta')];
    const merged = mergeInitialPosts(accepted, [makePost('a'), makePost('b')]);

    expect(ids(merged)).toEqual(['delta', 'a', 'b']);
  });

  it('deduplicates across accepted posts and within the initial collection', () => {
    const merged = mergeInitialPosts([makePost('a')], [makePost('a'), makePost('b'), makePost('b')]);

    expect(ids(merged)).toEqual(['a', 'b']);
  });

  it('returns the same array when nothing is new', () => {
    const prev = [makePost('a')];
    expect(mergeInitialPosts(prev, [makePost('a')])).toBe(prev);
  });
});
