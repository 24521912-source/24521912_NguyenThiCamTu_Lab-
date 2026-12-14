import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import App from '../src/App';
import { makePost } from './fixtures';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('renders the heading and the loaded feed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([makePost('a')])));
    render(<App />);

    expect(screen.getByRole('heading', { level: 1, name: 'Social Feed' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'user_a' })).toBeInTheDocument();
  });
});
