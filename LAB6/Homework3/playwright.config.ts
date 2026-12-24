import { defineConfig, devices } from '@playwright/test';

const port = 4283;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // CI uses the bundled Chromium. Set PLAYWRIGHT_CHANNEL=chrome locally if that binary is blocked.
        channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
      },
    },
  ],
  webServer: {
    // Tests run against a production build in demo mode. These values win over any local .env file.
    command: `npx vite build --outDir dist-e2e --logLevel warn && npx vite preview --outDir dist-e2e --host 127.0.0.1 --port ${port} --strictPort`,
    env: {
      VITE_DATA_SOURCE: 'demo',
      // Not a real project. Every request to it is answered inside the test.
      VITE_SENTRY_DSN: 'http://public@sentry.invalid/1',
      VITE_SENTRY_ENVIRONMENT: 'e2e',
    },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
