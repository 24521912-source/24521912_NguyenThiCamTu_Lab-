import * as Sentry from '@sentry/react';
import { afterEach, expect, it } from 'vitest';

import { initSentry } from './sentry.ts';

const env = (values: Partial<ImportMetaEnv>) => ({ MODE: 'test', ...values }) as ImportMetaEnv;

afterEach(async () => {
  await Sentry.close();
});

it('stays off without a DSN', () => {
  expect(initSentry(env({ VITE_SENTRY_DSN: ' ' }))).toBe(false);
  expect(Sentry.getClient()).toBeUndefined();
});

it('starts with private data collection and trace headers disabled', () => {
  expect(initSentry(env({ VITE_SENTRY_DSN: 'http://public@127.0.0.1:9/1' }))).toBe(true);
  expect(Sentry.getClient()?.getOptions()).toMatchObject({
    environment: 'test',
    tracePropagationTargets: [],
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
  });
  expect(Sentry.getClient()?.getIntegrationByName('WebVitals')).toBeDefined();
});
