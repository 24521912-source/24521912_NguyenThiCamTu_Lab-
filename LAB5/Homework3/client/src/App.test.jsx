import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

import App from './App.jsx';

describe('App foundation', () => {
  it('renders the application title', () => {
    const html = renderToStaticMarkup(<App />);

    expect(html).toContain(
      'Multi-Room Real-Time Chat',
    );
  });

  it('renders the assignment information', () => {
    const html = renderToStaticMarkup(<App />);

    expect(html).toContain('Lab 5 Homework 3');
  });

  it('shows the initial API connection status', () => {
    const html = renderToStaticMarkup(<App />);

    expect(html).toContain(
      'Checking API connection...',
    );
  });

  it('provides an accessible status region', () => {
    const html = renderToStaticMarkup(<App />);

    expect(html).toContain('role="status"');
  });
});