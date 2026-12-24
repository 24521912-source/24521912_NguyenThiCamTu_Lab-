import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { BrowserTool, ToolClient } from '../src/webmcp/modelContext.ts';
import llmsTxt from '../public/llms.txt?raw';
import { COMMITTED_AT, petition, post } from './fixtures.ts';
import { setUser } from './mocks.ts';
import { json, renderApp } from './render.tsx';

vi.mock('firebase/auth', () => import('./mocks.ts').then((m) => m.firebaseAuthMock));
vi.mock('../src/lib/pusher.ts', () => import('./mocks.ts').then((m) => m.pusherMock));

/** Stands in for the browser's tool registry. The real one is checked in Chrome. */
const registry = new Map<string, BrowserTool>();
beforeEach(() => {
  const registerTool = async (tool: BrowserTool, { signal }: { signal: AbortSignal }) => {
    registry.set(tool.name, tool);
    signal.addEventListener('abort', () => registry.delete(tool.name));
  };
  Object.defineProperty(document, 'modelContext', { value: { registerTool }, configurable: true });
});
afterEach(() => Reflect.deleteProperty(document, 'modelContext'));

const reaction = { id: 'r1', version: 1, matchId: 'round-12', authorName: 'alice', text: 'Again.', createdAt: COMMITTED_AT, isDemo: false };
const signed = vi.fn(() => json({ petition: petition({ count: 1, version: 2 }), alreadySigned: false }));
const reacted = vi.fn<(request: { body: unknown }) => Response>(() => json(reaction, 201));
const routes = { 'POST /api/v2/petition/sign': signed, 'POST /api/v2/reactions': reacted };

async function start(user: string | null = 'alice', path = '/') {
  signed.mockClear();
  reacted.mockClear();
  const app = renderApp(path, { user, routes, data: { posts: [post('a', { caption: 'x'.repeat(300) }), post('b')] } });
  await waitFor(() => expect(app.fetchMock.mock.calls.some(([url]) => url.endsWith('/snapshot'))).toBe(true));
  if (path === '/') await screen.findByTestId('petition-count');
  return app;
}
function call(name: string, input: object = {}, client?: ToolClient): Promise<object> {
  let result!: Promise<object>;
  act(() => {
    result = registry.get(name)!.execute(input, client);
  });
  return result;
}
const dialog = async () => within(await screen.findByRole('dialog', { name: 'Allow this action?' }));

it('registers annotated tools, documents them and removes them with the page', async () => {
  const { unmount } = await start();
  expect([...registry.keys()].sort()).toEqual(['add_reaction', 'get_team_status', 'list_evidence', 'sign_petition']);
  for (const { name, description, inputSchema, annotations } of registry.values()) {
    expect(inputSchema).toMatchObject({ type: 'object', additionalProperties: false });
    expect(annotations.consequentialHint).toBe(!annotations.readOnlyHint);
    expect(description.length).toBeLessThan(500);
    expect(llmsTxt).toContain(`\`${name}\``);
  }
  unmount();
  expect(registry.size).toBe(0);
});

it('works without WebMCP', async () => {
  Reflect.deleteProperty(document, 'modelContext');
  await start();
  expect(registry.size).toBe(0);
});

it('answers read-only tools without asking and within the output budget', async () => {
  await start(null);
  expect(await call('get_team_status')).toMatchObject({ isDemo: true, losingStreak: { count: 4 }, position: { rank: 9, zone: 'second-from-bottom' } });
  const evidence = await call('list_evidence', { limit: 1 });
  expect(evidence).toMatchObject({ petition: { count: 0 }, posts: [{ id: 'b' }] });
  expect(JSON.stringify(await call('list_evidence')).length).toBeLessThan(1500);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('rejects invalid input and signed-out users before it asks', async () => {
  await start(null);
  expect(await call('sign_petition')).toMatchObject({ status: 'signed-out' });
  act(() => setUser('alice'));
  for (const [name, input] of [
    ['list_evidence', { limit: 50 }],
    ['sign_petition', { uid: 'bob-uid' }],
    ['add_reaction', { matchId: 'round-12', text: ' ' }],
    ['add_reaction', { matchId: 'round-12', text: 'Hi', authorName: 'bob' }],
    ['add_reaction', { matchId: 'round-14', text: 'Hi' }],
  ] as const) {
    expect(await call(name, input)).toMatchObject({ status: 'invalid' });
  }
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('sends exactly the approved values, once', async () => {
  await start();
  const result = call('add_reaction', { matchId: 'round-12', text: ' Again. ' });
  const consent = await dialog();
  expect(consent.getByText('Again.')).toBeVisible();
  expect(consent.getByText('Lost 0–1 v Greyport FC (home)')).toBeVisible();
  expect(consent.getByText('alice@example.com')).toBeVisible();
  expect(await call('sign_petition')).toMatchObject({ status: 'busy' });
  expect(reacted).not.toHaveBeenCalled();

  await userEvent.click(consent.getByRole('button', { name: 'Approve' }));
  expect(await result).toEqual({ status: 'published', id: 'r1' });
  expect(reacted).toHaveBeenCalledOnce();
  expect(reacted.mock.calls[0]?.[0].body).toMatchObject({ matchId: 'round-12', text: 'Again.' });
  expect(signed).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('sends nothing after a denial, a closed dialog, a cancelled call or an account change', async () => {
  await start();
  for (const button of ['Deny', 'Close']) {
    const result = call('sign_petition');
    await userEvent.click((await dialog()).getByRole('button', { name: button }));
    expect(await result).toMatchObject({ status: 'denied' });
  }

  const controller = new AbortController();
  const cancelled = call('sign_petition', {}, { signal: controller.signal });
  await dialog();
  act(() => controller.abort());
  expect(await cancelled).toMatchObject({ status: 'denied' });

  const changed = call('sign_petition');
  const consent = await dialog();
  act(() => setUser('bob'));
  await userEvent.click(consent.getByRole('button', { name: 'Approve' }));
  expect(await changed).toMatchObject({ status: 'denied' });
  expect(signed).not.toHaveBeenCalled();
});

it('runs its dialog through requestUserInteraction when the browser has it', async () => {
  await start();
  let interactions = 0;
  const requestUserInteraction = <T,>(callback: () => Promise<T>) => {
    interactions += 1;
    return callback();
  };
  const result = call('sign_petition', {}, { requestUserInteraction });
  await userEvent.click((await dialog()).getByRole('button', { name: 'Approve' }));
  expect(await result).toEqual({ status: 'signed', count: 1 });
  expect(interactions).toBe(1);
});

it('reports a refusal by the API although the user approved', async () => {
  await start();
  signed.mockReturnValueOnce(json({ error: 'Invalid or expired token' }, 401));
  const result = call('sign_petition');
  await userEvent.click((await dialog()).getByRole('button', { name: 'Approve' }));
  expect(await result).toEqual({ status: 'failed', error: 'Your session has expired. Sign in again.' });
});
