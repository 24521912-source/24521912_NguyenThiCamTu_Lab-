import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from '../src/App';
import type { Post } from '../src/features/feed/post.schema';
import { createMockRealtimeHub, POST_INSERTED_EVENT, POSTS_CHANNEL } from '../src/services/realtime';
import type { RealtimeSetup } from '../src/services/realtime';
import { makePost } from './fixtures';

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderApp(created: Post = makePost('mine')) {
  const hub = createMockRealtimeHub();
  const connect = vi.fn(hub.connect);
  const realtime: RealtimeSetup = { mode: 'mock', connect, hub };

  const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
    Promise.resolve(
      init?.method === 'POST' ? Response.json(created, { status: 201 }) : Response.json([makePost('seed')]),
    ),
  );
  vi.stubGlobal('fetch', fetchMock);

  render(
    <StrictMode>
      <App realtime={realtime} />
    </StrictMode>,
  );

  const getCalls = () => fetchMock.mock.calls.filter(([, init]) => (init?.method ?? 'GET') === 'GET');
  const emit = (data: unknown) => act(() => hub.emit(POSTS_CHANNEL, POST_INSERTED_EVENT, data));
  const feedIds = () =>
    within(screen.getByRole('list', { name: 'Posts' }))
      .getAllByRole('article')
      .map((article) => within(article).getByRole('heading').textContent);

  return { hub, connect, fetchMock, getCalls, emit, feedIds };
}

describe('App integration', () => {
  it('submits native FormData, then deduplicates the matching realtime event', async () => {
    const user = userEvent.setup();
    const { fetchMock, emit, feedIds } = renderApp(makePost('mine'));
    await screen.findByRole('heading', { name: 'user_seed' });

    await user.type(screen.getByLabelText('Caption'), 'From the integration test');
    await user.upload(screen.getByLabelText('Image'), new File(['img'], 'photo.png', { type: 'image/png' }));
    await user.click(screen.getByRole('button', { name: 'Publish post' }));
    await screen.findByText('Post published.');

    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    const body = post?.[1]?.body;
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get('caption')).toBe('From the integration test');
    expect(new Headers(post?.[1]?.headers).has('Content-Type')).toBe(false);

    emit(makePost('mine'));
    expect(feedIds()).toEqual(['user_mine', 'user_seed']);
  });

  it('merges events without refetching and ignores malformed payloads', async () => {
    const { getCalls, emit, feedIds } = renderApp();
    await screen.findByRole('heading', { name: 'user_seed' });
    const loads = getCalls().length;

    emit(makePost('e1'));
    emit({ nope: true });
    emit(makePost('e2'));
    emit(makePost('e1'));

    expect(feedIds()).toEqual(['user_e2', 'user_e1', 'user_seed']);
    expect(getCalls()).toHaveLength(loads);
  });

  it('does not create new subscriptions while typing or when the feed changes', async () => {
    const user = userEvent.setup();
    const { hub, connect, emit } = renderApp();
    await screen.findByRole('heading', { name: 'user_seed' });
    const connects = connect.mock.calls.length;

    await user.type(screen.getByLabelText('Caption'), 'typing should not resubscribe');
    emit(makePost('e1'));

    expect(connect).toHaveBeenCalledTimes(connects);
    expect(hub.activeConnectionCount()).toBe(1);
    expect(hub.activeListenerCount()).toBe(1);
  });

  it('wires the mock-mode buttons to the transport', async () => {
    const user = userEvent.setup();
    const { feedIds } = renderApp();
    await screen.findByRole('heading', { name: 'user_seed' });

    await user.click(screen.getByRole('button', { name: 'Simulate incoming post' }));
    await user.click(screen.getByRole('button', { name: 'Resend last event' }));
    await user.click(screen.getByRole('button', { name: 'Send malformed event' }));

    await waitFor(() => expect(feedIds()).toEqual(['mock_event_bot', 'user_seed']));
  });
});
