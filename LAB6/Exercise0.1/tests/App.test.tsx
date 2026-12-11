import { StrictMode } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../src/App';

describe('App foundation', () => {
  it('renders the application heading', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', {
        name: 'Authentication Demo',
        level: 1,
      }),
    ).toBeInTheDocument();
  });

  it('renders the foundation status', () => {
    render(<App />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Application foundation is ready.',
    );
  });

  it('renders successfully inside StrictMode', () => {
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );

    expect(
      screen.getByRole('main'),
    ).toBeInTheDocument();

    expect(
      screen.getAllByRole('heading', { level: 1 }),
    ).toHaveLength(1);
  });
});