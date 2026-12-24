import * as Sentry from '@sentry/react';
import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { CrashMessage } from '../src/observability/CrashMessage.tsx';
import { initSentry } from '../src/observability/sentry.ts';

const env = (values: Partial<ImportMetaEnv>) => ({ MODE: 'test', ...values }) as ImportMetaEnv;

afterEach(() => Sentry.close());

it('stays off without a DSN', () => {
  expect(initSentry(env({ VITE_SENTRY_DSN: ' ' }))).toBe(false);
  expect(Sentry.getClient()).toBeUndefined();
});

it('starts with private data collection and trace headers disabled', () => {
  expect(initSentry(env({ VITE_SENTRY_DSN: 'http://public@127.0.0.1:9/1' }))).toBe(true);
  const options = Sentry.getClient()!.getOptions();
  expect(options).toMatchObject({
    environment: 'test',
    tracePropagationTargets: [],
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
  });
  const keeps = (url: string) => options.beforeBreadcrumb!({ category: 'fetch', data: { url } }, {}) !== null;
  expect(keeps('/api/v2/posts')).toBe(true);
  expect(keeps('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=k')).toBe(false);
});

it('replaces a crashed page with a way to recover', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const Broken = () => {
    throw new Error('broken');
  };
  render(
    <Sentry.ErrorBoundary fallback={<CrashMessage />}>
      <Broken />
    </Sentry.ErrorBoundary>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('This page stopped working');
  expect(screen.getByRole('button', { name: 'Reload the page' })).toBeVisible();
});
