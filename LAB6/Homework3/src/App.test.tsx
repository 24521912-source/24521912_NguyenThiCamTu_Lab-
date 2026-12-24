import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { App } from './App.tsx';

it('renders the dashboard heading', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1, name: 'Man Dan FC Streak Tracker' })).toBeInTheDocument();
});
