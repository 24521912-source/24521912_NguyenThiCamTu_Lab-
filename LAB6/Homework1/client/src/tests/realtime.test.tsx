import type { Post } from '@lab6-hw1/contracts';
import { act, renderHook, render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as postsApi from '../api/posts';
import { PostFeed } from '../components/PostFeed';
import { usePosts } from '../hooks/usePosts';
import { mergePosts } from '../lib/mergePosts';
import { makePost } from './fixtures';

/** In-memory replacement for pusher-js that records what is still connected. */
const pusher = vi.hoisted(() => {
  const open = new Set<object>();
  const subscribed: string[] = [];
  const state = { open, subscribed, connections: 0 };
  const handlers = new Set<[event: string, callback: (data: unknown) => void]>();
  class FakePusher {
    owned: [string, (data: unknown) => void][] = [];
    constructor() {
      state.connections += 1;
      open.add(this);
    }
    subscribe(channel: string) {
      subscribed.push(channel);
      return {
        bind: (event: string, callback: (data: unknown) => void) => {
          const handler: [string, (data: unknown) => void] = [event, callback];
          this.owned.push(handler);
          handlers.add(handler);
        },
        unbind_all: () => this.owned.forEach((handler) => handlers.delete(handler)),
      };
    }
    unsubscribe(channel: string) {
      subscribed.splice(subscribed.indexOf(channel), 1);
    }
    disconnect() {
      open.delete(this);
    }
  }
  return Object.assign(state, { handlers, FakePusher });
});
vi.mock('pusher-js', () => ({ default: pusher.FakePusher }));

async function emit(event: string, data?: unknown) {
  await waitFor(() => expect(pusher.open.size).toBe(1));
  await act(async () => [...pusher.handlers].forEach(([name, callback]) => name === event && callback(data)));
}
const ids = (posts: Post[]) => posts.map((post) => post._id);
const at = (id: string, minute: number) => makePost(id, { createdAt: `2026-12-24T08:0${minute}:00.000Z` });

beforeEach(() => {
  pusher.open.clear();
  pusher.subscribed.length = 0;
  pusher.connections = 0;
  pusher.handlers.clear();
  vi.stubEnv('VITE_PUSHER_KEY', 'public-key');
  vi.stubEnv('VITE_PUSHER_CLUSTER', 'ap1');
});

describe('mergePosts', () => {
  it('deduplicates by _id, keeps the first copy and sorts newest first', () => {
    const merged = mergePosts([at('b', 2)], [at('c', 3), { ...at('b', 2), caption: 'copy' }, at('a', 1), at('c', 3)]);
    expect(ids(merged)).toEqual(['c', 'b', 'a']);
    expect(merged[1]?.caption).toBe('Caption b');
  });

  it('returns the same array when nothing is new', () => {
    const current = [at('a', 1)];
    expect(mergePosts(current, [at('a', 1)])).toBe(current);
  });
});

describe('usePosts realtime', () => {
  it('adds each new post once without fetching the feed again', async () => {
    const fetchPosts = vi.spyOn(postsApi, 'fetchPosts').mockResolvedValue([at('a', 1)]);
    const { result } = renderHook(() => usePosts());
    await waitFor(() => expect(result.current.status.kind).toBe('ready'));

    await emit('inserted', at('b', 2));
    await emit('inserted', at('b', 2));
    await emit('inserted', at('a', 1));

    expect(ids(result.current.posts)).toEqual(['b', 'a']);
    expect(fetchPosts).toHaveBeenCalledTimes(1);
  });

  it.each([null, 'text', {}, { ...at('x', 1), _id: 7 }, { ...at('x', 1), mediaUrl: 'javascript:alert(1)' }])(
    'ignores the invalid payload %j',
    async (payload) => {
      vi.spyOn(postsApi, 'fetchPosts').mockResolvedValue([at('a', 1)]);
      const { result } = renderHook(() => usePosts());
      await waitFor(() => expect(result.current.status.kind).toBe('ready'));
      await emit('inserted', payload);
      expect(ids(result.current.posts)).toEqual(['a']);
    },
  );

  it('keeps an event that arrives before the initial response', async () => {
    let respond: (posts: Post[]) => void = () => {};
    vi.spyOn(postsApi, 'fetchPosts').mockReturnValue(new Promise((resolve) => (respond = resolve)));
    const { result } = renderHook(() => usePosts());

    await emit('inserted', at('new', 5));
    await act(async () => respond([at('a', 1)]));

    expect(ids(result.current.posts)).toEqual(['new', 'a']);
  });

  it('catches up after a (re)subscription, when events may have been missed', async () => {
    const fetchPosts = vi.spyOn(postsApi, 'fetchPosts').mockResolvedValueOnce([at('a', 1)]);
    const { result } = renderHook(() => usePosts());
    await waitFor(() => expect(result.current.status.kind).toBe('ready'));

    fetchPosts.mockResolvedValueOnce([at('missed', 2), at('a', 1)]);
    await emit('pusher:subscription_succeeded');
    await waitFor(() => expect(ids(result.current.posts)).toEqual(['missed', 'a']));
  });

  it('holds one connection in StrictMode and releases everything on unmount', async () => {
    vi.spyOn(postsApi, 'fetchPosts').mockResolvedValue([]);
    const { unmount, rerender } = renderHook(() => usePosts(), { wrapper: StrictMode });
    await emit('inserted', at('a', 1));
    rerender();

    expect(pusher.connections).toBe(1);
    expect(pusher.subscribed).toEqual(['posts']);
    expect(pusher.handlers.size).toBe(2);
    unmount();
    expect(pusher.open.size).toBe(0);
    expect(pusher.subscribed).toEqual([]);
    expect(pusher.handlers.size).toBe(0);
  });

  it('opens no connection when Pusher is not configured', async () => {
    vi.stubEnv('VITE_PUSHER_CLUSTER', '');
    vi.spyOn(postsApi, 'fetchPosts').mockResolvedValue([]);
    const { result } = renderHook(() => usePosts());
    await waitFor(() => expect(result.current.status.kind).toBe('ready'));
    expect(pusher.open.size).toBe(0);
  });
});

it('hides the pending post when its event arrives before the POST response', () => {
  const pending = {
    tempId: 't',
    publicId: 'evidence-feed/alice/mine',
    caption: 'Mine',
    previewUrl: 'blob:x',
    phase: 'saving' as const,
    progress: 100,
  };
  const feed = (posts: Post[]) => (
    <PostFeed posts={posts} pending={pending} status={{ kind: 'ready' }} onRetry={() => {}} />
  );

  const { rerender } = render(feed([makePost('other')]));
  expect(screen.getByText('Not published yet')).toBeInTheDocument();
  rerender(feed([makePost('mine'), makePost('other')]));
  expect(screen.queryByText('Not published yet')).not.toBeInTheDocument();
});
