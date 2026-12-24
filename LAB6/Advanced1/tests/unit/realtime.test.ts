// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { usePosts } from '../../src/client/hooks/usePosts.ts';
import { transact } from '../../src/client/offline/database.ts';
import { addOperation, listOperations, removeOperations } from '../../src/client/offline/queue.ts';
import type { CreatePostRequest, Post } from '../../src/shared/post.schema.ts';
import { makeOperation, makePost, uuid } from './fixtures.ts';

type Handler = (payload?: unknown) => void;
type Authorize = (
  params: { socketId: string; channelName: string },
  callback: (error: Error | null, data: unknown) => void,
) => void;

/** Deterministic stand-in for the provider connection; the application code is real. */
const { FakePusher } = vi.hoisted(() => {
  class Emitter {
    handlers = new Map<string, Set<Handler>>();
    name = '';
    bind(event: string, handler: Handler) {
      this.handlers.set(event, (this.handlers.get(event) ?? new Set()).add(handler));
    }
    unbind(event: string, handler: Handler) {
      this.handlers.get(event)?.delete(handler);
    }
    unbind_all() {
      this.handlers.clear();
    }
    emit(event: string, payload?: unknown) {
      this.handlers.get(event)?.forEach((handler) => handler(payload));
    }
    get size() {
      return [...this.handlers.values()].reduce((sum, set) => sum + set.size, 0);
    }
  }

  class FakePusher {
    static instances: FakePusher[] = [];
    connection = new Emitter();
    channel = new Emitter();
    unsubscribed: string[] = [];
    isDisconnected = false;
    authorize: Authorize;
    constructor(_key: string, options: { channelAuthorization: { customHandler: Authorize } }) {
      this.authorize = options.channelAuthorization.customHandler;
      FakePusher.instances.push(this);
    }
    subscribe(name: string) {
      this.channel.name = name;
      return this.channel;
    }
    unsubscribe(name: string) {
      this.unsubscribed.push(name);
    }
    disconnect() {
      this.isDisconnected = true;
    }
  }
  return { FakePusher };
});
vi.mock('pusher-js', () => ({ default: FakePusher }));

const makeSession = (uid: string) => ({ uid, email: null, getToken: async () => `${uid}-token` });
const alice = makeSession('alice');

const snapshot = vi.fn<() => Promise<Post[]>>();
const create = vi.fn<(request: CreatePostRequest) => Promise<Post>>();
const fetchMock = vi.fn<(path: string, init: RequestInit) => Promise<Response>>();

const pusher = () => FakePusher.instances.at(-1)!;
const emit = (event: string, payload?: unknown) => act(async () => pusher().channel.emit(event, payload));
const ids = (posts: readonly Post[]) => posts.map((post) => post.id);

async function mount(session = alice) {
  const view = renderHook(({ tokenVersion }) => usePosts(session, tokenVersion), {
    initialProps: { tokenVersion: 0 },
  });
  await vi.waitFor(() => expect(view.result.current.loadStatus.kind).toBe('ready'));
  return view;
}

beforeEach(async () => {
  await transact('readwrite', (store) => store.clear());
  FakePusher.instances = [];
  vi.stubEnv('VITE_PUSHER_KEY', 'test-key');
  vi.stubEnv('VITE_PUSHER_CLUSTER', 'mt1');
  snapshot.mockReset().mockResolvedValue([]);
  create.mockReset();
  fetchMock.mockReset().mockImplementation(async (path, init) => {
    if (path === '/api/realtime/auth') return Response.json({ auth: 'signed' });
    return Response.json(
      init.method === 'POST' ? await create(JSON.parse(String(init.body)) as CreatePostRequest) : await snapshot(),
    );
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => vi.unstubAllEnvs());

describe('subscription', () => {
  it("authorizes the user's own private channel through the API", async () => {
    const { unmount } = await mount();
    expect(pusher().channel.name).toBe('private-user-alice');

    const callback = vi.fn();
    pusher().authorize({ socketId: '1.2', channelName: 'private-user-alice' }, callback);
    await vi.waitFor(() => expect(callback).toHaveBeenCalledWith(null, { auth: 'signed' }));

    const [, init] = fetchMock.mock.calls.find(([path]) => path === '/api/realtime/auth')!;
    expect(init.headers).toMatchObject({ Authorization: 'Bearer alice-token' });
    expect(JSON.parse(String(init.body))).toEqual({ socket_id: '1.2', channel_name: 'private-user-alice' });
    unmount();
  });

  it('ignores invalid payloads and records of other users', async () => {
    const { result, unmount } = await mount();

    await emit('post.inserted', { ...makePost(1), revision: 'x' });
    await emit('post.inserted', makePost(2, { ownerUid: 'bob' }));
    await emit('post.inserted', makePost(3));

    expect(ids(result.current.state.posts)).toEqual(['post-3']);
    unmount();
  });

  it('removes every handler and disconnects on unmount', async () => {
    const { unmount } = await mount();
    unmount();

    expect(pusher().channel.size + pusher().connection.size).toBe(0);
    expect(pusher()).toMatchObject({ unsubscribed: ['private-user-alice'], isDisconnected: true });
  });

  it('loads missed posts after every reconnect', async () => {
    const { result, unmount } = await mount();
    await emit('pusher:subscription_succeeded');
    expect(result.current.isLive).toBe(true);

    await act(async () => pusher().connection.emit('state_change', { current: 'unavailable' }));
    expect(result.current.isLive).toBe(false);

    snapshot.mockResolvedValue([makePost(5)]);
    await emit('pusher:subscription_succeeded');
    await vi.waitFor(() => expect(ids(result.current.state.posts)).toEqual(['post-5']));
    unmount();
  });

  it('subscribes again with a fresh token after a refused channel, and only then', async () => {
    const { rerender, unmount } = await mount();

    rerender({ tokenVersion: 1 });
    expect(FakePusher.instances).toHaveLength(1);

    await emit('pusher:subscription_error');
    rerender({ tokenVersion: 2 });
    expect(FakePusher.instances).toHaveLength(2);
    expect(FakePusher.instances[0]?.isDisconnected).toBe(true);
    unmount();
  });

  it('starts empty for another account', async () => {
    const first = await mount();
    await emit('post.inserted', makePost(1));
    await addOperation(makeOperation(2, { state: 'failed' }));
    first.unmount();

    const second = await mount(makeSession('bob'));
    expect(pusher().channel.name).toBe('private-user-bob');
    expect(second.result.current.state).toEqual({ posts: [], operations: [] });
    second.unmount();
  });
});

describe('events and responses', () => {
  const canonical = ({ clientRequestId, content }: CreatePostRequest) =>
    makePost(1, { id: 'stored', clientRequestId, content });

  it('confirms a pending post by an event that arrives before the response', async () => {
    const response = Promise.withResolvers<Post>();
    create.mockReturnValue(response.promise);
    const { result, unmount } = await mount();

    await act(async () => result.current.submit('Hello'));
    await vi.waitFor(() => expect(create).toHaveBeenCalled());
    const post = canonical(create.mock.calls[0]![0]);

    await emit('post.inserted', post);
    expect(result.current.state).toEqual({ posts: [post], operations: [] });
    await vi.waitFor(async () => expect(await listOperations('alice')).toEqual([]));

    await act(async () => response.resolve(post));
    await vi.waitFor(() => expect(result.current.sync.status).toBe('idle'));
    expect(result.current.state).toEqual({ posts: [post], operations: [] });
    unmount();
  });

  it('is not changed by events that repeat or follow the response', async () => {
    create.mockImplementation(async (request) => canonical(request));
    const { result, unmount } = await mount();

    await act(async () => result.current.submit('Hello'));
    await vi.waitFor(() => expect(ids(result.current.state.posts)).toEqual(['stored']));
    const [post] = result.current.state.posts;

    await emit('post.inserted', post);
    await emit('post.inserted', post);
    expect(result.current.state).toEqual({ posts: [post], operations: [] });
    unmount();
  });

  it('applies change events by revision, in any order', async () => {
    const { result, unmount } = await mount();

    await emit('post.changed', makePost(1, { revision: 3, content: 'v3' }));
    await emit('post.changed', makePost(1, { revision: 2, content: 'v2' }));
    await emit('post.inserted', makePost(1));

    expect(result.current.state.posts).toEqual([makePost(1, { revision: 3, content: 'v3' })]);
    unmount();
  });
});

it('confirms a card that another tab has sent and removed from the shared queue', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  await addOperation(makeOperation(1));
  const { result, unmount } = await mount();
  await vi.waitFor(() => expect(result.current.sync.status).toBe('offline'));
  expect(result.current.state.operations).toHaveLength(1);

  // The other tab: same IndexedDB, same server.
  await removeOperations('alice', [uuid(1)]);
  snapshot.mockResolvedValue([makePost(1)]);
  await act(async () => result.current.sync.flush());

  await vi.waitFor(() => expect(result.current.state).toEqual({ posts: [makePost(1)], operations: [] }));
  expect(create).not.toHaveBeenCalled();
  unmount();
});
