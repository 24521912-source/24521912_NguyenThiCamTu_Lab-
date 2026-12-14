// @vitest-environment jsdom
// StrictMode is enabled with `reactStrictMode: true`: a `wrapper: StrictMode` around renderHook
// was observed not to re-run effects with React 19.3, which would make these checks vacuous.
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createLocalEventSource } from '../../src/challenge-d/eventSource.ts';
import { useEventCounter, useEventCounterUnsafe } from '../../src/challenge-d/useEventCounter.ts';


function emitTimes(source: ReturnType<typeof createLocalEventSource>, times: number) {
  act(() => {
    for (let i = 0; i < times; i += 1) source.emit();
  });
}

describe('useEventCounterUnsafe (planted defect reproduction)', () => {
  it('gets stuck at 1 because the listener reads stale state', () => {
    const source = createLocalEventSource();
    const { result } = renderHook(() => useEventCounterUnsafe(source));

    emitTimes(source, 3);

    expect(result.current).toBe(1);
  });

  it('leaks listeners under StrictMode and after unmount', () => {
    const source = createLocalEventSource();
    const { unmount } = renderHook(() => useEventCounterUnsafe(source), { reactStrictMode: true });

    expect(source.listenerCount()).toBe(2);
    unmount();
    expect(source.listenerCount()).toBe(2);
  });
});

describe('useEventCounter', () => {
  it('counts repeated events, including several in one batch', () => {
    const source = createLocalEventSource();
    const { result } = renderHook(() => useEventCounter(source));

    emitTimes(source, 3);
    expect(result.current).toBe(3);

    emitTimes(source, 1);
    expect(result.current).toBe(4);
  });

  it('keeps exactly one subscription across rerenders and StrictMode remounts', () => {
    const source = createLocalEventSource();
    const { result, rerender } = renderHook(() => useEventCounter(source), { reactStrictMode: true });

    rerender();
    rerender();
    expect(source.listenerCount()).toBe(1);

    emitTimes(source, 2);
    expect(result.current).toBe(2);
  });

  it('removes its listener on unmount', () => {
    const source = createLocalEventSource();
    const { unmount } = renderHook(() => useEventCounter(source));

    unmount();

    expect(source.listenerCount()).toBe(0);
    expect(() => source.emit()).not.toThrow();
  });

  it('moves the subscription when the source changes', () => {
    const first = createLocalEventSource();
    const second = createLocalEventSource();
    const { result, rerender } = renderHook(({ source }) => useEventCounter(source), { initialProps: { source: first } });

    rerender({ source: second });
    expect(first.listenerCount()).toBe(0);
    expect(second.listenerCount()).toBe(1);

    emitTimes(first, 2);
    emitTimes(second, 1);
    expect(result.current).toBe(1);
  });
});
