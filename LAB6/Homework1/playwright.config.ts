import { defineConfig } from '@playwright/test';

const API_URL = 'http://127.0.0.1:4190';
const WEB_URL = 'http://localhost:5190';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: WEB_URL,
    // Installed Chrome locally, the Playwright Chromium build in CI.
    channel: process.env.CI ? undefined : 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node --import tsx e2e/server.ts',
      url: `${API_URL}/api/health`,
      env: { PORT: '4190', CLIENT_ORIGIN: WEB_URL },
      timeout: 120_000,
    },
    {
      command: 'npm run dev -w client -- --port 5190',
      url: WEB_URL,
      // Placeholders override any local .env, so these tests never reach a real project.
      env: {
        VITE_API_BASE_URL: API_URL,
        VITE_FIREBASE_API_KEY: 'e2e-api-key',
        VITE_FIREBASE_AUTH_DOMAIN: 'e2e.firebaseapp.com',
        VITE_FIREBASE_PROJECT_ID: 'e2e-project',
        VITE_FIREBASE_APP_ID: 'e2e-app-id',
        VITE_PUSHER_KEY: 'e2e-key',
        VITE_PUSHER_CLUSTER: 'mt1',
      },
      timeout: 120_000,
    },
  ],
});
