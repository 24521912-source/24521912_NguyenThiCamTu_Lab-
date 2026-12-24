import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { App } from './App.tsx';
import { DataStatus } from './components/DataStatus.tsx';
import { createDemoSource } from './data/providers/demo.ts';

async function renderDemo(scenario: string | null = null) {
  render(<App source={createDemoSource(scenario)} />);
  await screen.findByTestId('streak-count');
}

describe('App in demo mode', () => {
  it('shows the streak, position and movement derived from the records', async () => {
    await renderDemo();
    expect(screen.getByTestId('streak-count')).toHaveTextContent(/^4$/);
    expect(screen.getByTestId('rank')).toHaveTextContent('9th');
    expect(screen.getByText('Down 1 place, from 8th in the previous table.')).toBeInTheDocument();
  });

  it('labels the data as a sample and does not claim a live connection', async () => {
    await renderDemo();
    expect(screen.getByText('Demo mode. Local sample data, no live connection.')).toBeInTheDocument();
    expect(screen.getAllByText('Sample story')).toHaveLength(3);
  });

  it('marks the tracked team in the table with text', async () => {
    await renderDemo();
    const row = screen.getByRole('row', { name: /Man Dan FC/ });
    expect(within(row).getByText('Tracked team')).toBeInTheDocument();
    expect(within(row).getByText('Second from bottom')).toBeInTheDocument();
  });

  it('recalculates everything as updates and a correction arrive', async () => {
    await renderDemo();
    const play = screen.getByRole('button', { name: 'Play next update' });
    const summary = screen.getByTestId('summary');

    await userEvent.click(play);
    expect(summary).toHaveTextContent('Losing streak: 5. League position: 10th of 10.');
    expect(screen.getByText('Bottom of the table')).toBeInTheDocument();

    await userEvent.click(play);
    expect(summary).toHaveTextContent('Losing streak: 0. League position: 9th of 10.');
    expect(screen.getByRole('heading', { name: 'Drew 0–0 v Fenwick Albion (away)' })).toBeInTheDocument();

    await userEvent.click(play);
    expect(summary).toHaveTextContent('Losing streak: 0. League position: 7th of 10.');
    expect(screen.getAllByText('Sample story')).toHaveLength(6);
    expect(play).toHaveAttribute('aria-disabled', 'true');
    expect(play).toHaveFocus();
  });
});

describe('App states', () => {
  it('shows an empty state in every section when there are no records', async () => {
    render(<App source={createDemoSource('empty')} />);
    expect(await screen.findByText('No completed matches yet, so there is no streak to count.')).toBeInTheDocument();
    expect(screen.getByText('No completed matches yet.')).toBeInTheDocument();
    expect(screen.getByText('No league table has been published yet.')).toBeInTheDocument();
    expect(screen.getByText('No league table yet.')).toBeInTheDocument();
    expect(screen.getByText('No fan reactions to a completed match yet.')).toBeInTheDocument();
  });

  it('does not present missing data as an empty season while loading', () => {
    render(<App source={createDemoSource('loading')} />);
    expect(screen.getByText('Loading match data…')).toBeInTheDocument();
    expect(screen.queryByText(/No completed matches/)).not.toBeInTheDocument();
  });

  it('recovers from an error with the retry button', async () => {
    render(<App source={createDemoSource('error')} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('streak-count')).toHaveTextContent(/^4$/);
  });

  it('reports an ignored record without losing valid data', async () => {
    await renderDemo('invalid');
    expect(screen.getByText('1 record was ignored because the data was not valid.')).toBeInTheDocument();
    expect(screen.getByTestId('streak-count')).toHaveTextContent(/^4$/);
  });
});

describe('DataStatus', () => {
  it.each([
    ['connected', 'live', true, 'Connected. Updates appear automatically.'],
    ['connected', 'emulator', true, 'Connected to a local test database. Updates appear automatically.'],
    ['disconnected', 'live', true, 'Connection lost. Showing the last data received while reconnecting.'],
    ['disconnected', 'live', false, 'Cannot reach the match data service. Still trying to connect.'],
    ['error', 'live', true, 'Updates stopped. Showing the last data received.'],
    ['error', 'live', false, 'Match data could not be loaded.'],
  ] as const)('describes %s for a %s source (loaded: %s)', (status, kind, hasLoaded, message) => {
    render(<DataStatus status={status} kind={kind} hasLoaded={hasLoaded} rejectedCount={0} onRetry={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent(message);
  });
});
