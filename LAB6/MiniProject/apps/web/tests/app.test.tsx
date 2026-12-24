import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { App } from '../src/App.tsx';

it('renders the product name', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1, name: 'S3T Pulse' })).toBeVisible();
});
