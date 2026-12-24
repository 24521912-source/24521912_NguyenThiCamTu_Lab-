import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { live, unsubscribe } from './mocks.ts';
import { json, renderApp } from './render.tsx';

vi.mock('firebase/auth', () => import('./mocks.ts').then((m) => m.firebaseAuthMock));
vi.mock('../src/lib/pusher.ts', () => import('./mocks.ts').then((m) => m.pusherMock));
afterEach(() => vi.unstubAllGlobals());

const status = () => document.querySelector('.live-status');

describe('shell', () => {
  it('has the expected landmarks and moves focus to the content after navigation', async () => {
    renderApp();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main');

    await userEvent.click(screen.getByRole('link', { name: 'Man Dan FC' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Man Dan FC' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveFocus();
    expect(document.title).toBe('Man Dan FC | S3T Pulse');
  });

  it('closes the navigation drawer after a choice', async () => {
    renderApp();
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    const drawer = screen.getByRole('dialog', { name: 'Menu' });
    await userEvent.click(within(drawer).getByRole('link', { name: 'Handcam reels' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Handcam reels' })).toBeInTheDocument();
  });

  it('shows a page for unknown routes', () => {
    renderApp('/nothing-here');
    expect(screen.getByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument();
  });

  it('switches and remembers the theme', async () => {
    renderApp();
    const toggle = screen.getByRole('button', { name: 'Dark theme' });
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('s3t-theme')).toBe('dark');
  });
});

describe('account', () => {
  it('validates, signs in, moves focus and signs out', async () => {
    renderApp();
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
    const dialog = screen.getByRole('dialog', { name: 'Your account' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sign in' }));
    expect(within(dialog).getByLabelText('Email')).toHaveFocus();
    expect(within(dialog).getByLabelText('Email')).toHaveAccessibleDescription('Enter a valid email address.');

    await userEvent.type(within(dialog).getByLabelText('Email'), 'alice@example.com');
    await userEvent.type(within(dialog).getByLabelText('Password'), 'secret{Enter}');
    expect(await screen.findByText('alice@example.com')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toHaveFocus();

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the moderator role that the API reports', async () => {
    renderApp('/', { user: 'mod' });
    expect(await screen.findByText('Moderator')).toBeInTheDocument();
  });
});

describe('data loading', () => {
  it('offers a retry after a failure', async () => {
    let calls = 0;
    const { fetchMock } = renderApp('/', {
      routes: { 'GET /api/v2/snapshot': () => ((calls += 1), json({ error: 'Internal server error' }, 500)) },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error (HTTP 500).');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(calls).toBe(2));
    expect(fetchMock).toHaveBeenCalled();
  });

  it('rejects a response that breaks the contract', async () => {
    renderApp('/', { routes: { 'GET /api/v2/snapshot': () => json({ posts: 'nope' }) } });
    expect(await screen.findByRole('alert')).toHaveTextContent('The server returned unexpected data.');
  });

  it('loads the snapshot again after every subscription and reports the connection', async () => {
    const { fetchMock } = renderApp();
    const snapshots = () => fetchMock.mock.calls.filter(([url]) => url === '/api/v2/snapshot').length;
    live.connect();
    await waitFor(() => expect(status()).toHaveTextContent('Live.'));
    expect(snapshots()).toBe(2);
    live.disconnect();
    expect(status()).toHaveTextContent('Connection lost');
    live.connect();
    expect(snapshots()).toBe(3);
  });

  it('aborts its request and closes the live connection on unmount', () => {
    const { fetchMock, unmount } = renderApp('/', { routes: { 'GET /api/v2/snapshot': () => new Promise(() => {}) } });
    const signal = fetchMock.mock.calls.find(([url]) => url === '/api/v2/snapshot')?.[1]?.signal;
    expect(signal?.aborted).toBe(false);
    unmount();
    expect(signal?.aborted).toBe(true);
    expect(unsubscribe).toHaveBeenCalled();
  });
});
