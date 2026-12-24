import { demoRecords, demoUpdates } from '@s3t/contracts';
import type { Delta, Reaction, TrackerRecords } from '@s3t/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { COMMITTED_AT } from './fixtures.ts';
import { live } from './mocks.ts';
import { json, renderApp } from './render.tsx';

vi.mock('firebase/auth', () => import('./mocks.ts').then((m) => m.firebaseAuthMock));
vi.mock('../src/lib/pusher.ts', () => import('./mocks.ts').then((m) => m.pusherMock));

const deltas = ({ matches, standings, reactions }: TrackerRecords): Delta[] => [
  ...matches.map((record) => ({ entity: 'match' as const, committedAt: COMMITTED_AT, record })),
  ...standings.map((record) => ({ entity: 'standings' as const, committedAt: COMMITTED_AT, record })),
  ...reactions.map((record) => ({ entity: 'reaction' as const, committedAt: COMMITTED_AT, record })),
];
const [loss, correction, win] = demoUpdates.map(({ records }) => deltas(records)) as [Delta[], Delta[], Delta[]];
const streak = () => screen.getByTestId('streak-count').textContent;
const position = () => within(screen.getByRole('region', { name: 'League position' }));

it('shows the labelled demo season and its position', async () => {
  renderApp('/matchday');
  expect(await screen.findByText(/^Demo season/)).toBeVisible();
  expect(streak()).toBe('4');
  expect(position().getByText('9th')).toBeVisible();
  expect(position().getByText('Second from bottom')).toBeVisible();
  expect(position().getByText('▼ Down 1 place, from 8th in the previous table.')).toBeVisible();
});

it('applies live results, repeats and corrections without loading the snapshot again', async () => {
  const { fetchMock } = renderApp('/matchday');
  await screen.findByTestId('streak-count');
  const requests = fetchMock.mock.calls.length;

  live.emit(...loss, ...loss);
  await waitFor(() => expect(streak()).toBe('5'));
  expect(position().getByText('10th')).toBeVisible();
  expect(screen.getAllByText(/The driver has stopped asking/)).toHaveLength(1);

  live.emit(...correction);
  await waitFor(() => expect(streak()).toBe('0'));
  // The first version arrives again, late.
  live.emit(...loss, ...win);
  await waitFor(() => expect(position().getByText('7th')).toBeVisible());
  expect(streak()).toBe('0');
  expect(fetchMock.mock.calls).toHaveLength(requests);
});

it('catches up with one snapshot after a reconnect', async () => {
  let records = demoRecords;
  const { fetchMock } = renderApp('/matchday', { routes: { 'GET /api/v2/snapshot': () => json({ posts: [], reels: [], dossiers: [], petition: null, streaks: [], ...records }) } });
  await screen.findByTestId('streak-count');
  live.disconnect();
  records = demoUpdates[0]!.records;
  const before = fetchMock.mock.calls.length;
  live.connect();
  await waitFor(() => expect(streak()).toBe('5'));
  expect(fetchMock.mock.calls).toHaveLength(before + 1);
});

it('explains an empty season and a failed request', async () => {
  const { unmount } = renderApp('/matchday', { data: { matches: [], standings: [], reactions: [] } });
  expect(await screen.findByText(/so there is no streak to count/)).toBeVisible();
  expect(screen.queryByText(/^Demo season/)).not.toBeInTheDocument();
  unmount();

  renderApp('/matchday', { routes: { 'GET /api/v2/snapshot': () => json({ error: 'Down' }, 503) } });
  expect(await screen.findByText('Results will appear here once the data has loaded.')).toBeVisible();
  expect(screen.queryByTestId('streak-count')).not.toBeInTheDocument();
});

it('sends a reaction once, keeps the text after a failure and repeats the same request', async () => {
  const user = userEvent.setup();
  const bodies: { clientRequestId: string; matchId: string; text: string }[] = [];
  const { promise, resolve } = Promise.withResolvers<Response>();
  renderApp('/matchday', {
    user: 'alice',
    routes: {
      'POST /api/v2/reactions': ({ body }) => {
        bodies.push(body as (typeof bodies)[number]);
        return bodies.length === 1 ? json({ error: 'Down' }, 503) : promise;
      },
    },
  });
  const field = await screen.findByLabelText('Your reaction');
  const send = screen.getByRole('button', { name: 'Send reaction' });

  await user.click(send);
  expect(field).toHaveFocus();
  expect(field).toHaveAccessibleDescription('Write a reaction.');
  expect(bodies).toHaveLength(0);

  await user.type(field, 'Still here.');
  // A new result does not change the match that the user is writing about.
  live.emit(...loss);
  await waitFor(() => expect(streak()).toBe('5'));
  await user.click(send);
  expect(await screen.findByText(/^Not sent\. Down/)).toBeVisible();
  expect(field).toHaveValue('Still here.');

  await user.click(send);
  const feed = within(screen.getByRole('list', { name: 'Fan reactions' }));
  expect(await feed.findByText('Sending…')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Sending…' }));
  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toEqual(bodies[0]);
  expect(bodies[0]?.matchId).toBe('round-12');

  const record: Reaction = { id: 'r1', version: 1, matchId: 'round-12', authorName: 'alice', text: 'Still here.', createdAt: COMMITTED_AT, isDemo: false };
  resolve(json(record, 201));
  expect(await screen.findByText('Your reaction is published.')).toBeVisible();
  live.emit({ entity: 'reaction', committedAt: COMMITTED_AT, record });
  expect(feed.getAllByText('Still here.')).toHaveLength(1);
  expect(field).toHaveValue('');
});
