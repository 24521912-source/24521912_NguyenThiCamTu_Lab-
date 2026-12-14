import { act, renderHook, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { Post } from '../src/features/feed/post.schema';
import { useSocialFeed } from '../src/features/feed/useSocialFeed';
import { createMockRealtimeHub, POST_INSERTED_EVENT, POSTS_CHANNEL } from '../src/services/realtime';
import type { RealtimeClient } from '../src/services/realtime';
import { makePost } from './fixtures';

const ids = (posts: Post[]) => posts.map((post) => post._id);

function setup(initial: Post[] | Promise<Post[]> = []) {
  const hub = createMockRealtimeHub();
  const connectRealtime = vi.fn(hub.connect);
  const loadPosts = vi.fn(() => Promise.resolve(initial));
  const rendered = renderHook(() => useSocialFeed({ loadPosts, connectRealtime }), { wrapper: StrictMode });
  const emit = (data: unknown) => act(() => hub.emit(POSTS_CHANNEL, POST_INSERTED_EVENT, data));
  return { hub, connectRealtime, loadPosts, emit, ...rendered };
}

describe('useSocialFeed realtime deltas', () => {
  it('prepends a valid inserted event without refetching the collection', async () => {
    const { result, emit, loadPosts } = setup([makePost('a')]);
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const loadCalls = loadPosts.mock.calls.length;

    emit(makePost('b'));

    expect(ids(result.current.posts)).toEqual(['b', 'a']);
    expect(loadPosts).toHaveBeenCalledTimes(loadCalls);
  });

  it('ignores duplicate ids and keeps the original entry', async () => {
    const { result, emit } = setup([makePost('a')]);
    await waitFor(() => expect(result.current.status).toBe('ready'));

    emit(makePost('a', { caption: 'replayed' }));
    emit(makePost('b'));
    emit(makePost('b', { caption: 'replayed' }));

    expect(ids(result.current.posts)).toEqual(['b', 'a']);
    expect(result.current.posts.map((post) => post.caption)).toEqual(['Caption b', 'Caption a']);
  });

  it.each([
    ['null', null],
    ['a string', 'inserted'],
    ['a post without _id', { ...makePost('x'), _id: undefined }],
    ['a post with a numeric _id', { ...makePost('x'), _id: 42 }],
    ['an invalid mediaUrl', makePost('x', { mediaUrl: 'nope' })],
  ])('ignores a malformed event: %s', async (_label, payload) => {
    const { result, emit } = setup([makePost('a')]);
    await waitFor(() => expect(result.current.status).toBe('ready'));

    expect(() => emit(payload)).not.toThrow();
    expect(ids(result.current.posts)).toEqual(['a']);
  });

  it('keeps every post from a rapid burst of events in order', async () => {
    const { result, emit } = setup();
    await waitFor(() => expect(result.current.status).toBe('ready'));

    act(() => {
      // Delivered within one act(): stale closures would lose posts here.
      for (let i = 0; i < 50; i += 1) {
        emit(makePost(`burst-${i}`));
      }
    });

    expect(result.current.posts).toHaveLength(50);
    expect(result.current.posts[0]?._id).toBe('burst-49');
  });

  it('keeps events received before a late initial response', async () => {
    let resolve!: (posts: Post[]) => void;
    const { result, emit } = setup(new Promise<Post[]>((res) => (resolve = res)));

    emit(makePost('early'));
    await act(async () => resolve([makePost('a'), makePost('early')]));

    expect(ids(result.current.posts)).toEqual(['early', 'a']);
  });

  it('deduplicates a post delivered by both the submit response and an event', async () => {
    const { result, emit } = setup([makePost('a')]);
    await waitFor(() => expect(result.current.status).toBe('ready'));

    act(() => result.current.addPost(makePost('mine')));
    emit(makePost('mine'));

    expect(ids(result.current.posts)).toEqual(['mine', 'a']);
  });

  it('leaves exactly one active subscription under StrictMode and releases it on unmount', async () => {
    const { hub, connectRealtime, unmount, result } = setup();
    await waitFor(() => expect(result.current.status).toBe('ready'));

    // StrictMode runs setup -> cleanup -> setup in development.
    expect(connectRealtime).toHaveBeenCalledTimes(2);
    expect(hub.activeConnectionCount()).toBe(1);
    expect(hub.activeListenerCount()).toBe(1);

    unmount();
    expect(hub.activeConnectionCount()).toBe(0);
    expect(hub.activeListenerCount()).toBe(0);
  });

  it('cleans up with unbind_all, unsubscribe and disconnect on the owned instance', () => {
    const channel = { bind: vi.fn(), unbind_all: vi.fn() };
    const client: RealtimeClient = { subscribe: vi.fn(() => channel), unsubscribe: vi.fn(), disconnect: vi.fn() };
    const loadPosts = vi.fn(() => new Promise<Post[]>(() => {}));
    const { unmount } = renderHook(() => useSocialFeed({ loadPosts, connectRealtime: () => client }));

    expect(client.subscribe).toHaveBeenCalledWith('posts');
    expect(channel.bind).toHaveBeenCalledWith('inserted', expect.any(Function));

    unmount();
    expect(channel.unbind_all).toHaveBeenCalledOnce();
    expect(client.unsubscribe).toHaveBeenCalledWith('posts');
    expect(client.disconnect).toHaveBeenCalledOnce();
  });

  it('does not reconnect when the feed state changes', async () => {
    const { result, emit, connectRealtime, rerender } = setup();
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const connects = connectRealtime.mock.calls.length;

    emit(makePost('a'));
    act(() => result.current.addPost(makePost('b')));
    rerender();

    expect(connectRealtime).toHaveBeenCalledTimes(connects);
  });
});
