// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest';

import {
  cleanup,
  render,
  screen,
} from '@testing-library/react';

import '@testing-library/jest-dom/vitest';

import App from '../src/App.jsx';

afterEach(() => {
  cleanup();
});

describe('Application scaffold', () => {
  it('renders the application heading', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', {
        name: 'Evidence & Chat Copilot',
        level: 1,
      }),
    ).toBeInTheDocument();
  });

  it('displays the scaffold status', () => {
    render(<App />);

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent(
      'Application scaffold is ready.',
    );
  });

  it('provides a main content landmark', () => {
    render(<App />);

    expect(
      screen.getByRole('main'),
    ).toBeInTheDocument();
  });
});