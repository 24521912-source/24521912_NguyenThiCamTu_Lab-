import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from '../src/App';
import { createRealtimeSetup } from '../src/services/realtime';
import { makePost } from './fixtures';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('renders the heading, the mock-mode notice and the loaded feed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([makePost('a')])));
    render(<App realtime={createRealtimeSetup({ mode: 'mock' })} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Social Feed' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Mock mode' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'user_a' })).toBeInTheDocument();
  });

  it('shows a configuration error instead of connecting when Pusher config is incomplete', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([])));
    render(<App realtime={{ mode: 'invalid', message: 'VITE_PUSHER_CLUSTER is missing.' }} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Live updates are disabled. VITE_PUSHER_CLUSTER is missing.');
    expect(await screen.findByText('No posts yet.')).toBeInTheDocument();
  });
});
