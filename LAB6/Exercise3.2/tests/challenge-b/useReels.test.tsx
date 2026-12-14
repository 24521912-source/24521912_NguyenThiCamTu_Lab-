// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Reel, ReelChannel } from '../../src/challenge-b/reel.types.ts';
import { mergeReel, useReels, useReelsUnsafe } from '../../src/challenge-b/useReels.ts';

/** LOCAL EVENT FIXTURE: an in-memory stand-in for a Pusher channel. No network connection is made. */
function createLocalChannel() {
  const handlers = new Set<(reel: Reel) => void>();
  const channel: ReelChannel = {
    subscribe(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
  };
  const emit = (...reels: Reel[]) =>
    act(() => {
      for (const reel of reels) for (const handler of handlers) handler(reel);
    });
  return { channel, emit, listenerCount: () => handlers.size };
}

const a: Reel = { _id: 'a', caption: 'First' };
const b: Reel = { _id: 'b', caption: 'Second' };
const c: Reel = { _id: 'c', caption: 'Third' };
const ids = (reels: readonly Reel[]) => reels.map((reel) => reel._id);

describe('mergeReel', () => {
  it('prepends new reels and returns the same array for duplicates', () => {
    const prev = [a];
    expect(mergeReel(prev, b)).toEqual([b, a]);
    expect(mergeReel(prev, { ...a, caption: 'echo' })).toBe(prev);
  });
});

describe('useReelsUnsafe (planted defect reproduction)', () => {
  it('renders a duplicate card when the server echoes an optimistic post', () => {
    const { channel, emit } = createLocalChannel();
    const { result } = renderHook(() => useReelsUnsafe(channel));

    act(() => result.current.addOptimistic(a));
    emit(a);

    expect(ids(result.current.reels)).toEqual(['a', 'a']);
  });

  it('loses an optimistic update when two posts are batched against stale state', () => {
    const { channel } = createLocalChannel();
    const { result } = renderHook(() => useReelsUnsafe(channel, [a]));

    act(() => {
      result.current.addOptimistic(b);
      result.current.addOptimistic(c);
    });

    expect(ids(result.current.reels)).toEqual(['c', 'a']);
  });
});

describe('useReels', () => {
  it('keeps a single card when the server echoes an optimistic post', () => {
    const { channel, emit } = createLocalChannel();
    const { result } = renderHook(() => useReels(channel));

    act(() => result.current.addOptimistic(a));
    emit(a);

    expect(ids(result.current.reels)).toEqual(['a']);
  });

  it('ignores repeated events for the same _id', () => {
    const { channel, emit } = createLocalChannel();
    const { result } = renderHook(() => useReels(channel));

    emit(a, a, a);
    emit(a);

    expect(ids(result.current.reels)).toEqual(['a']);
  });

  it('handles reordered events and late echoes without losing or duplicating reels', () => {
    const { channel, emit } = createLocalChannel();
    const { result } = renderHook(() => useReels(channel));

    act(() => result.current.addOptimistic(c));
    emit(b);
    emit(a);
    emit(c, b);

    expect(ids(result.current.reels)).toEqual(['a', 'b', 'c']);
  });

  it('applies several events batched in one render against the latest state', () => {
    const { channel, emit } = createLocalChannel();
    const { result } = renderHook(() => useReels(channel, [a]));

    emit(b, c);

    expect(ids(result.current.reels)).toEqual(['c', 'b', 'a']);
  });

  it('keeps every optimistic update batched in one render', () => {
    const { channel } = createLocalChannel();
    const { result } = renderHook(() => useReels(channel, [a]));

    act(() => {
      result.current.addOptimistic(b);
      result.current.addOptimistic(c);
    });

    expect(ids(result.current.reels)).toEqual(['c', 'b', 'a']);
  });

  it('subscribes once and unsubscribes on unmount', () => {
    const { channel, listenerCount } = createLocalChannel();
    const { rerender, unmount } = renderHook(() => useReels(channel));

    rerender();
    rerender();
    expect(listenerCount()).toBe(1);

    unmount();
    expect(listenerCount()).toBe(0);
  });
});
