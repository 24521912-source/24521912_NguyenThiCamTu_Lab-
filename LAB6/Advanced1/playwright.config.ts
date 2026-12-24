import { defineConfig } from '@playwright/test';

import { API_URL, AUTH_EMULATOR, PROJECT_ID, PUSHER, WEB_PORT, WEB_URL, API_PORT } from './e2e/fixtures/environment.ts';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: WEB_URL, trace: 'retain-on-failure' },
  webServer: [
    {
      command: `npx --yes firebase-tools@16.0.1 emulators:start --only auth --project ${PROJECT_ID} --config e2e/fixtures/firebase.json`,
      url: `http://${AUTH_EMULATOR}`,
      timeout: 180_000,
    },
    {
      command: 'node e2e/fixtures/server.ts',
      url: `${API_URL}/api/health`,
      env: { FIREBASE_AUTH_EMULATOR_HOST: AUTH_EMULATOR },
      timeout: 120_000,
    },
    {
      command: `npx vite --port ${WEB_PORT}`,
      url: WEB_URL,
      // These values take precedence over a local .env file.
      env: {
        API_PROXY_TARGET: `http://127.0.0.1:${API_PORT}`,
        VITE_FIREBASE_API_KEY: 'e2e-api-key',
        VITE_FIREBASE_AUTH_DOMAIN: `${PROJECT_ID}.firebaseapp.com`,
        VITE_FIREBASE_PROJECT_ID: PROJECT_ID,
        VITE_FIREBASE_APP_ID: 'e2e-app-id',
        VITE_FIREBASE_AUTH_EMULATOR_URL: `http://${AUTH_EMULATOR}`,
        VITE_PUSHER_KEY: PUSHER.key,
        VITE_PUSHER_CLUSTER: PUSHER.cluster,
      },
      timeout: 120_000,
    },
  ],
});
