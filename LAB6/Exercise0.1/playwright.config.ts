import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',

  fullyParallel: false,

  workers: 1,

  retries: 0,

  reporter: [
    ['list'],
    ['html', { open: 'never' }],
  ],

  use: {
    baseURL: 'http://127.0.0.1:4174',

    browserName: 'chromium',

    channel: 'chrome',

    headless: true,

    trace: 'retain-on-failure',

    screenshot: 'only-on-failure',

    video: 'retain-on-failure',
  },

  webServer: {
    command:
      'npm run dev -- --mode e2e --host 127.0.0.1 --port 4174 --strictPort',

    url: 'http://127.0.0.1:4174',

    reuseExistingServer: false,

    timeout: 120_000,
  },
});