import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTokenBatcher } from '../web/src/stream/tokenBatcher.ts';

let frames: Map<number, () => void>;

const runFrame = () => {
  const due = [...frames.values()];
  frames.clear();
  for (const callback of due) callback();
};

beforeEach(() => {
  frames = new Map();
  let nextId = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) => {
    frames.set(nextId, callback);
    return nextId++;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
});

afterEach(() => vi.unstubAllGlobals());

describe('createTokenBatcher', () => {
  it('turns many chunks in one frame into one ordered flush', () => {
    const onFlush = vi.fn();
    const batcher = createTokenBatcher(onFlush);
    for (let index = 0; index < 100; index += 1) batcher.push(`${index} `);
    expect(frames.size).toBe(1);
    expect(onFlush).not.toHaveBeenCalled();
    runFrame();
    expect(onFlush.mock.calls).toEqual([[Array.from({ length: 100 }, (_, index) => `${index} `).join('')]]);
  });

  it('schedules a new frame for later chunks and none while idle', () => {
    const onFlush = vi.fn();
    const batcher = createTokenBatcher(onFlush);
    batcher.push('a');
    runFrame();
    expect(frames.size).toBe(0);
    batcher.push('b');
    runFrame();
    expect(onFlush.mock.calls).toEqual([['a'], ['b']]);
  });

  it('finish flushes the remaining text once and closes the batcher', () => {
    const onFlush = vi.fn();
    const batcher = createTokenBatcher(onFlush);
    batcher.push('a');
    batcher.push('b');
    batcher.finish();
    expect(onFlush.mock.calls).toEqual([['ab']]);
    expect(frames.size).toBe(0);
    batcher.push('late');
    batcher.finish();
    runFrame();
    expect(onFlush).toHaveBeenCalledOnce();
  });

  it('cancel removes the scheduled callback and ignores later chunks', () => {
    const onFlush = vi.fn();
    const batcher = createTokenBatcher(onFlush);
    batcher.push('a');
    batcher.cancel();
    expect(frames.size).toBe(0);
    batcher.push('late');
    batcher.finish();
    runFrame();
    expect(onFlush).not.toHaveBeenCalled();
  });
});
