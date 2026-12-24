import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { App, Dashboard } from './App.tsx';
import { DataStatus } from './components/DataStatus.tsx';
import { demoRecords } from './data/demoFixtures.ts';

describe('App', () => {
  it('shows the streak, position and movement derived from the demo records', () => {
    render(<App />);
    expect(screen.getByTestId('streak-count')).toHaveTextContent(/^4$/);
    expect(screen.getByTestId('rank')).toHaveTextContent('9th');
    expect(screen.getByText('Down 1 place, from 8th in the previous table.')).toBeInTheDocument();
  });

  it('labels the data as a sample and does not claim a live connection', () => {
    render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent('Demo mode. Local sample data, no live connection.');
    expect(screen.getAllByText('Sample story')).toHaveLength(3);
  });

  it('marks the tracked team in the table with text', () => {
    render(<App />);
    const row = screen.getByRole('row', { name: /Man Dan FC/ });
    expect(within(row).getByText('Tracked team')).toBeInTheDocument();
    expect(within(row).getByText('Second from bottom')).toBeInTheDocument();
  });
});

describe('Dashboard', () => {
  it('shows an empty state in every section when there are no records', () => {
    render(<Dashboard records={{ matches: [], standings: [], reactions: [] }} />);
    expect(screen.getByText('No completed matches yet, so there is no streak to count.')).toBeInTheDocument();
    expect(screen.getByText('No completed matches yet.')).toBeInTheDocument();
    expect(screen.getByText('No league table has been published yet.')).toBeInTheDocument();
    expect(screen.getByText('No league table yet.')).toBeInTheDocument();
    expect(screen.getByText('No fan reactions to a completed match yet.')).toBeInTheDocument();
  });

  it('hides stories about a match that is not completed', () => {
    const [story] = demoRecords.reactions;
    render(<Dashboard records={{ ...demoRecords, reactions: [{ ...story!, matchId: 'round-13' }] }} />);
    expect(screen.getByText('No fan reactions to a completed match yet.')).toBeInTheDocument();
  });
});

describe('DataStatus', () => {
  it.each([
    ['loading', 'Loading match data…'],
    ['connected', 'Connected. Updates appear automatically.'],
    ['disconnected', 'Connection lost. Showing the last data received while reconnecting.'],
    ['error', 'Match data could not be loaded.'],
  ] as const)('describes the %s state', (status, message) => {
    render(<DataStatus status={status} isLive rejectedCount={0} />);
    expect(screen.getByRole('status')).toHaveTextContent(message);
  });

  it('offers a retry after an error and reports ignored records', async () => {
    const onRetry = vi.fn();
    render(<DataStatus status="error" isLive rejectedCount={2} onRetry={onRetry} />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.getByText('2 records were ignored because the data was not valid.')).toBeInTheDocument();
  });
});
