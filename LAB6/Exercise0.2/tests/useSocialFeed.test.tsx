import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { Post } from '../src/features/feed/post.schema';
import { useSocialFeed } from '../src/features/feed/useSocialFeed';
import { makePost } from './fixtures';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const ids = (posts: Post[]) => posts.map((post) => post._id);

describe('useSocialFeed', () => {
  it('loads the initial posts', async () => {
    const loadPosts = vi.fn().mockResolvedValue([makePost('a'), makePost('b')]);
    const { result } = renderHook(() => useSocialFeed({ loadPosts }));

    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(ids(result.current.posts)).toEqual(['a', 'b']);
  });

  it('preserves a post accepted before a late initial response', async () => {
    const pending = deferred<Post[]>();
    const loadPosts = vi.fn(() => pending.promise);
    const { result } = renderHook(() => useSocialFeed({ loadPosts }));

    act(() => result.current.addPost(makePost('new')));
    await act(async () => pending.resolve([makePost('a'), makePost('new')]));

    expect(ids(result.current.posts)).toEqual(['new', 'a']);
  });

  it('ignores repeated additions of the same post', () => {
    const loadPosts = vi.fn(() => new Promise<Post[]>(() => {}));
    const { result } = renderHook(() => useSocialFeed({ loadPosts }));

    act(() => {
      result.current.addPost(makePost('x'));
      result.current.addPost(makePost('x'));
      result.current.addPost(makePost('y'));
    });

    expect(ids(result.current.posts)).toEqual(['y', 'x']);
  });

  it('reports a load error and retries', async () => {
    const loadPosts = vi
      .fn()
      .mockRejectedValueOnce(new Error('Failed to load posts (HTTP 500).'))
      .mockResolvedValueOnce([makePost('a')]);
    const { result } = renderHook(() => useSocialFeed({ loadPosts }));

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe('Failed to load posts (HTTP 500).');

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(ids(result.current.posts)).toEqual(['a']);
  });

  it('aborts the initial request on unmount', () => {
    let signal: AbortSignal | undefined;
    const loadPosts = vi.fn((s: AbortSignal) => {
      signal = s;
      return new Promise<Post[]>(() => {});
    });
    const { unmount } = renderHook(() => useSocialFeed({ loadPosts }));

    unmount();
    expect(signal?.aborted).toBe(true);
  });
});
