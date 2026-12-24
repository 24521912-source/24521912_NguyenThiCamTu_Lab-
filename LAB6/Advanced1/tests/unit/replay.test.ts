// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiRequestError } from '../../src/client/api/posts.ts';
import type { ApiFailure } from '../../src/client/api/posts.ts';
import { useOfflineSync } from '../../src/client/hooks/useOfflineSync.ts';
import { transact } from '../../src/client/offline/database.ts';
import { addOperation, listOperations, removeOperations } from '../../src/client/offline/queue.ts';
import type { Operation } from '../../src/client/offline/queue.schema.ts';
import { createReplayEngine } from '../../src/client/offline/replay.ts';
import type { ReplayEngine, SyncStatus } from '../../src/client/offline/replay.ts';
import { MAX_AUTOMATIC_RETRIES, retryDelay } from '../../src/client/offline/retryPolicy.ts';
import type { Post } from '../../src/shared/post.schema.ts';
import { makeOperation, makePost, uuid } from './fixtures.ts';

const canonical = ({ clientRequestId, payload }: Operation): Post =>
  makePost(1, { id: `stored-${clientRequestId}`, clientRequestId, ...payload });
const failWith = (kind: ApiFailure) => async () => Promise.reject(new ApiRequestError(kind, kind));

let engine: ReplayEngine | undefined;

function start(send: (operation: Operation) => Promise<Post>) {
  const spy = vi.fn(send);
  const statuses: SyncStatus[] = [];
  const operations: Operation[] = [];
  const confirmed: Post[] = [];
  engine = createReplayEngine({
    ownerUid: 'alice',
    send: spy,
    onOperation: (operation) => operations.push(operation),
    onConfirmed: (post) => confirmed.push(post),
    onStatus: (status) => statuses.push(status),
  });
  return {
    engine,
    send: spy,
    operations,
    confirmed,
    settle: (status: SyncStatus) => vi.waitFor(() => expect(statuses.at(-1)).toBe(status)),
  };
}

beforeEach(() => transact('readwrite', (store) => store.clear()));

afterEach(() => {
  engine?.stop();
  vi.useRealTimers();
});

describe('replay', () => {
  it('sends the original IDs and payloads, oldest first, and empties the queue', async () => {
    await addOperation(makeOperation(2));
    await addOperation(makeOperation(1, { state: 'retryable', attempts: 4, lastError: 'Down' }));
    const { engine, send, confirmed, settle } = start(async (operation) => canonical(operation));

    engine.wake();
    await settle('idle');

    expect(send.mock.calls.map(([{ clientRequestId, payload }]) => ({ clientRequestId, payload }))).toEqual([
      { clientRequestId: uuid(1), payload: { content: 'Post 1' } },
      { clientRequestId: uuid(2), payload: { content: 'Post 2' } },
    ]);
    expect(confirmed.map((post) => post.clientRequestId)).toEqual([uuid(1), uuid(2)]);
    expect(await listOperations('alice')).toEqual([]);
  });

  it('runs one flush at a time and picks up work queued meanwhile', async () => {
    await addOperation(makeOperation(1));
    let active = 0;
    let highest = 0;
    const { engine, send, settle } = start(async (operation) => {
      highest = Math.max(highest, ++active);
      if (operation.clientRequestId === uuid(1)) {
        await addOperation(makeOperation(2));
        engine.wake();
        engine.wake();
      }
      active -= 1;
      return canonical(operation);
    });

    engine.wake();
    engine.wake();
    await settle('idle');

    expect(highest).toBe(1);
    expect(send.mock.calls.map(([operation]) => operation.clientRequestId)).toEqual([uuid(1), uuid(2)]);
  });

  it('recovers when the server stored the post but the response was lost', async () => {
    await addOperation(makeOperation(1));
    const database = new Map<string, Post>();
    const { engine, confirmed, settle } = start(async (operation) => {
      const isReplay = database.has(operation.clientRequestId);
      if (!isReplay) database.set(operation.clientRequestId, canonical(operation));
      if (!isReplay) throw new ApiRequestError('unreachable', 'Timeout');
      return database.get(operation.clientRequestId)!;
    });

    engine.wake();
    await settle('waiting');
    expect(await listOperations('alice')).toMatchObject([{ state: 'retryable', attempts: 1, lastError: 'Timeout' }]);

    engine.wake();
    await settle('idle');
    expect(database.size).toBe(1);
    expect(confirmed).toEqual([...database.values()]);
    expect(await listOperations('alice')).toEqual([]);
  });

  it('never sends the operations of another user', async () => {
    const bob = makeOperation(1, { ownerUid: 'bob' });
    await addOperation(bob);
    const { engine, send, settle } = start(async (operation) => canonical(operation));

    engine.wake();
    await settle('idle');

    expect(send).not.toHaveBeenCalled();
    expect(await listOperations('bob')).toEqual([bob]);
  });
});

describe('failures', () => {
  it('stops automatic retries at the limit and keeps the operation', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await addOperation(makeOperation(1));
    const { engine, send, settle } = start(failWith('unreachable'));

    engine.wake();
    for (let retry = 0; retry < MAX_AUTOMATIC_RETRIES; retry += 1) {
      await settle('waiting');
      expect(send).toHaveBeenCalledTimes(retry + 1);
      await vi.runOnlyPendingTimersAsync();
    }
    await settle('stalled');

    expect(vi.getTimerCount()).toBe(0);
    expect(send).toHaveBeenCalledTimes(MAX_AUTOMATIC_RETRIES + 1);
    expect(await listOperations('alice')).toMatchObject([{ state: 'retryable' }]);

    engine.wake();
    await settle('waiting');
    expect(send).toHaveBeenCalledTimes(MAX_AUTOMATIC_RETRIES + 2);
  });

  it('pauses after a 401 until there is a fresh session', async () => {
    await addOperation(makeOperation(1));
    await addOperation(makeOperation(2));
    const { engine, send, settle } = start(failWith('auth'));

    engine.wake();
    await settle('auth');
    engine.wake();
    expect(send).toHaveBeenCalledTimes(1);

    send.mockImplementation(async (operation) => canonical(operation));
    engine.wake(true);
    await settle('idle');
    expect(await listOperations('alice')).toEqual([]);
  });

  it('does not pause for a 401 that predates a renewed session', async () => {
    await addOperation(makeOperation(1));
    const { engine, send, settle } = start(async (operation) => {
      if (send.mock.calls.length > 1) return canonical(operation);
      engine.wake(true);
      throw new ApiRequestError('auth', 'Expired');
    });

    engine.wake();
    await settle('idle');
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('keeps a rejected operation as failed, never replays it and continues with the rest', async () => {
    await addOperation(makeOperation(1));
    await addOperation(makeOperation(2));
    const { engine, send, settle } = start(async (operation) => {
      if (operation.clientRequestId === uuid(1)) throw new ApiRequestError('rejected', 'Refused');
      return canonical(operation);
    });

    engine.wake();
    await settle('idle');
    engine.wake();
    await settle('idle');

    expect(send).toHaveBeenCalledTimes(2);
    expect(await listOperations('alice')).toMatchObject([
      { clientRequestId: uuid(1), state: 'failed', lastError: 'Refused' },
    ]);
  });

  it.each([
    ['server', 2],
    ['unreachable', 1],
  ] as const)('after a "%s" failure sends %i of 2 operations', async (kind, expected) => {
    await addOperation(makeOperation(1));
    await addOperation(makeOperation(2));
    const { engine, send, settle } = start(failWith(kind));

    engine.wake();
    await settle('waiting');
    expect(send).toHaveBeenCalledTimes(expected);
  });

  it('does not bring back an operation that was confirmed while its request failed', async () => {
    await addOperation(makeOperation(1));
    const { engine, operations, settle } = start(async () => {
      await removeOperations('alice', [uuid(1)]);
      throw new ApiRequestError('unreachable', 'Timeout');
    });

    engine.wake();
    await settle('idle');
    expect(await listOperations('alice')).toEqual([]);
    expect(operations.map((operation) => operation.state)).not.toContain('retryable');
  });

  it('sends nothing while the browser is offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await addOperation(makeOperation(1));
    const { engine, send, settle } = start(async (operation) => canonical(operation));

    engine.wake();
    await settle('offline');
    expect(send).not.toHaveBeenCalled();
  });
});

it('grows the delay exponentially up to a limit', () => {
  const delays = [1, 2, 3, 4, 5, 6, 7].map((failures) => retryDelay(failures, 1));

  expect(delays).toEqual([1_000, 2_000, 4_000, 8_000, 16_000, 30_000, null]);
  expect(retryDelay(1, 0)).toBe(500);
});

describe('useOfflineSync', () => {
  const session = { uid: 'alice', email: null, getToken: async () => 'token' };
  const onOperation = () => {};
  const onConfirmed = () => {};
  const mount = () =>
    renderHook(({ tokenVersion }) => useOfflineSync({ session, tokenVersion, onOperation, onConfirmed }), {
      initialProps: { tokenVersion: 0 },
    });

  it('replays on load, on "online" and after a token refresh', async () => {
    const fetchMock = vi.fn(async (_path: string, init: RequestInit) =>
      Response.json(canonical({ ...makeOperation(1), ...(JSON.parse(String(init.body)) as Partial<Operation>) })),
    );
    vi.stubGlobal('fetch', fetchMock);
    const drained = (calls: number) =>
      vi.waitFor(async () => {
        expect(fetchMock).toHaveBeenCalledTimes(calls);
        expect(await listOperations('alice')).toEqual([]);
      });

    await addOperation(makeOperation(1));
    const { rerender, unmount } = mount();
    await drained(1);

    await addOperation(makeOperation(2));
    window.dispatchEvent(new Event('online'));
    await drained(2);

    await addOperation(makeOperation(3));
    rerender({ tokenVersion: 1 });
    await drained(3);
    unmount();
  });

  it('removes its listener and its retry timer on unmount', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const fetchMock = vi.fn(async () => Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('fetch', fetchMock);
    await addOperation(makeOperation(1));

    const { result, unmount } = mount();
    await vi.waitFor(() => expect(result.current.status).toBe('waiting'));
    unmount();

    expect(vi.getTimerCount()).toBe(0);
    window.dispatchEvent(new Event('online'));
    await listOperations('alice');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
