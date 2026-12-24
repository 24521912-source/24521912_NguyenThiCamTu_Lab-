import { defineConfig } from '@playwright/test';

const PORT = 4290;
const WEB_URL = `http://localhost:${PORT}`;

/** One server delivers the production build and the API, as the deployed service does. */
export default defineConfig({
  testDir: './tests/e2e',
  // The tests share one database.
  workers: 1,
  timeout: 60_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: WEB_URL,
    // Installed Chrome locally, the Playwright Chromium build in CI.
    channel: process.env.CI ? undefined : 'chrome',
    launchOptions: { args: ['--enable-features=WebMCPTesting,WebMCP'] },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm exec -w @s3t/web -- vite build --mode e2e --outDir dist-e2e && node tests/e2e/server.ts',
    url: `${WEB_URL}/api/health`,
    timeout: 180_000,
    // Placeholders replace every local .env value, so these tests never reach a real project.
    env: {
      PORT: String(PORT),
      CLIENT_ORIGIN: WEB_URL,
      VITE_API_BASE_URL: '',
      VITE_FIREBASE_API_KEY: 'e2e-api-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'e2e.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'e2e-project',
      VITE_FIREBASE_APP_ID: 'e2e-app-id',
      VITE_PUSHER_KEY: 'e2e-key',
      VITE_PUSHER_CLUSTER: 'mt1',
      VITE_SENTRY_DSN: 'http://public@sentry.invalid/1',
      VITE_SENTRY_ENVIRONMENT: 'e2e',
      VITE_SENTRY_RELEASE: '',
    },
  },
});
