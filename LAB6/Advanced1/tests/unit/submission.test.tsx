// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Workspace } from '../../src/client/App.tsx';
import { transact } from '../../src/client/offline/database.ts';
import { listOperations } from '../../src/client/offline/queue.ts';
import type { ApiErrorCode } from '../../src/shared/mutation.schema.ts';
import type { CreatePostRequest } from '../../src/shared/post.schema.ts';
import { makePost } from './fixtures.ts';

const session = { uid: 'alice', email: 'alice@example.com', getToken: async () => 'token' };

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const apiError = (status: number, code: ApiErrorCode, message: string) => json(status, { error: { code, message } });
const stored = (request: CreatePostRequest) =>
  json(201, makePost(1, { ...request, id: `stored-${request.clientRequestId}` }));

/** Answers the POST requests; each test decides how and when. */
const respond = vi.fn<(request: CreatePostRequest) => Promise<Response>>();
const sentRequests = () => respond.mock.calls.map(([request]) => request);

beforeEach(async () => {
  await transact('readwrite', (store) => store.clear());
  respond.mockReset();
  vi.stubGlobal('fetch', async (_path: string, init: RequestInit) =>
    init.method === 'POST' ? respond(JSON.parse(String(init.body)) as CreatePostRequest) : json(200, []),
  );
});

afterEach(cleanup);

async function setup() {
  render(<Workspace session={session} tokenVersion={0} />);
  await screen.findByText(/Nothing here yet/);
  const user = userEvent.setup();
  return {
    user,
    write: async (text: string) => {
      await user.type(screen.getByLabelText('New post'), text);
      await user.click(screen.getByRole('button', { name: 'Post' }));
    },
  };
}

it('shows a pending card at once and turns it into one confirmed card', async () => {
  const response = Promise.withResolvers<Response>();
  respond.mockReturnValue(response.promise);
  const { write } = await setup();

  await write('Hello');
  const pending = await screen.findByRole('article', { name: 'Pending Sync: Hello' });
  expect(screen.getByRole('status').textContent).toBe('Pending Sync: 1 post. Sending…');

  await waitFor(() => expect(respond).toHaveBeenCalledTimes(1));
  response.resolve(stored(sentRequests()[0]!));
  const confirmed = await screen.findByRole('article', { name: 'Posted: Hello' });
  expect(confirmed).toBe(pending);
  expect(screen.getAllByRole('article')).toHaveLength(1);
  expect(screen.getByRole('status').textContent).toBe('Everything is synced');
  expect(screen.getByRole('heading', { name: 'Your posts (1)' })).toBeTruthy();
});

it('sends one request with one ID for a double click', async () => {
  const randomUUID = vi.spyOn(crypto, 'randomUUID');
  respond.mockImplementation(async (request) => stored(request));
  const { user } = await setup();

  await user.type(screen.getByLabelText('New post'), 'Hello');
  await user.dblClick(screen.getByRole('button', { name: 'Post' }));
  await screen.findByRole('article', { name: 'Posted: Hello' });

  expect(respond).toHaveBeenCalledTimes(1);
  expect(randomUUID).toHaveBeenCalledTimes(1);
});

it('sends one request for two submits in the same tick', async () => {
  respond.mockImplementation(async (request) => stored(request));
  const { user } = await setup();
  const field = screen.getByLabelText<HTMLTextAreaElement>('New post');

  await user.type(field, 'Hello');
  fireEvent.submit(field.form!);
  fireEvent.submit(field.form!);
  await screen.findByRole('article', { name: 'Posted: Hello' });

  expect(respond).toHaveBeenCalledTimes(1);
});

it('accepts a deliberate second post while the first is still in flight', async () => {
  const response = Promise.withResolvers<Response>();
  respond.mockReturnValueOnce(response.promise);
  respond.mockImplementation(async (request) => stored(request));
  const { write } = await setup();

  await write('Same text');
  await write('Same text');
  expect(await screen.findAllByRole('article', { name: 'Pending Sync: Same text' })).toHaveLength(2);

  response.resolve(stored(sentRequests()[0]!));
  await waitFor(() => expect(screen.getAllByRole('article', { name: 'Posted: Same text' })).toHaveLength(2));
  const [first, second] = sentRequests();
  expect(first?.clientRequestId).not.toBe(second?.clientRequestId);
});

it('keeps the ID and payload when a lost request is retried', async () => {
  respond.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  respond.mockImplementation(async (request) => stored(request));
  const { user, write } = await setup();

  await write('Hello');
  await user.click(await screen.findByRole('button', { name: 'Retry now' }));
  await screen.findByRole('article', { name: 'Posted: Hello' });

  const [first, second] = sentRequests();
  expect(second).toEqual(first);
});

it('marks a permanent rejection as not posted, with the reason and no retry', async () => {
  respond.mockResolvedValue(apiError(409, 'request_conflict', 'Already used.'));
  const { user, write } = await setup();

  await write('Hello');
  const card = await screen.findByRole('article', { name: 'Not posted: Hello' });
  expect(within(card).getByText('Already used.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Retry now' })).toBeNull();
  expect(screen.getByRole('heading', { name: 'Your posts (0)' })).toBeTruthy();

  await user.click(within(card).getByRole('button', { name: 'Dismiss' }));
  await waitFor(() => expect(screen.queryByRole('article')).toBeNull());
});

it('keeps a dismissed post away while another one is still being sent', async () => {
  respond.mockResolvedValueOnce(apiError(409, 'request_conflict', 'Already used.'));
  respond.mockReturnValue(new Promise(() => {}));
  const { user, write } = await setup();

  await write('Refused');
  await screen.findByRole('article', { name: 'Not posted: Refused' });
  await write('Slow');
  await user.click(await screen.findByRole('button', { name: 'Dismiss' }));

  await waitFor(() =>
    expect(screen.getAllByRole('article').map((card) => card.getAttribute('aria-label'))).toEqual([
      'Pending Sync: Slow',
    ]),
  );
});

it.each([
  ['a server error', async () => apiError(500, 'internal_error', 'Broken.')],
  ['an expired session', async () => apiError(401, 'expired_token', 'Expired.')],
  ['an unreadable success', async () => new Response('<html>', { status: 200 })],
])('keeps the post retryable after %s', async (_label, response) => {
  respond.mockImplementation(response);
  const { write } = await setup();

  await write('Hello');
  expect(await screen.findByRole('button', { name: 'Retry now' })).toBeTruthy();
  expect(screen.getByRole('article', { name: 'Pending Sync: Hello' })).toBeTruthy();
});

it('stores the post before sending it and removes it after confirmation', async () => {
  const queued: string[][] = [];
  respond.mockImplementation(async (request) => {
    queued.push((await listOperations('alice')).map((operation) => operation.clientRequestId));
    return stored(request);
  });
  const { write } = await setup();

  await write('Hello');
  await screen.findByRole('article', { name: 'Posted: Hello' });

  expect(queued).toEqual([[sentRequests()[0]?.clientRequestId]]);
  await waitFor(async () => expect(await listOperations('alice')).toEqual([]));
});

it('sends nothing and returns the text when the device cannot store the post', async () => {
  vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(() => {
    throw new DOMException('Quota exceeded', 'QuotaExceededError');
  });
  const { write } = await setup();

  await write('Hello');

  expect((await screen.findByRole('alert')).textContent).toContain('was not sent');
  expect(screen.getByLabelText<HTMLTextAreaElement>('New post').value).toBe('Hello');
  expect(respond).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.queryByRole('article')).toBeNull());
});

it('does not send a blank post', async () => {
  const { write } = await setup();
  await write('   ');

  expect(respond).not.toHaveBeenCalled();
  expect(screen.queryByRole('article')).toBeNull();
});
