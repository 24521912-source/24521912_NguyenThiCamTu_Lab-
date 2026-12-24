import { defineConfig } from '@playwright/test';

import { AUTH_EMULATOR, PROJECT_ID, URL } from './tests/e2e/environment.ts';

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: URL, trace: 'retain-on-failure' },
  webServer: [
    {
      command: `npx --yes firebase-tools@16.0.1 emulators:start --only auth --project ${PROJECT_ID} --config tests/e2e/firebase.json`,
      url: `http://${AUTH_EMULATOR}`,
      timeout: 180_000,
    },
    {
      command: 'node --env-file=.env tests/e2e/server.ts',
      url: `${URL}/api/health`,
      env: { FIREBASE_AUTH_EMULATOR_HOST: AUTH_EMULATOR },
      timeout: 120_000,
    },
  ],
});
