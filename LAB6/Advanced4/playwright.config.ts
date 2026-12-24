import { defineConfig } from '@playwright/test';
import { API_USERS } from './e2e/fixtures.ts';

const ORIGIN = 'http://127.0.0.1:4650';

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  workers: 2,
  reporter: 'list',
  use: { baseURL: ORIGIN, browserName: 'chromium', trace: 'retain-on-failure' },
  // Measurements run separately, because other tests would disturb them.
  projects: [
    { name: 'e2e', testIgnore: 'performance.spec.ts' },
    { name: 'perf', testMatch: 'performance.spec.ts' },
  ],
  // Serves the production build from dist, so run "npm run build" first.
  webServer: {
    command: 'node server/index.ts',
    url: ORIGIN,
    reuseExistingServer: false,
    env: { PORT: '4650', PUBLIC_ORIGIN: ORIGIN, CORS_ORIGINS: '', API_USERS, HSTS_MODE: 'off', MEDIA_DIR: 'test-results/media' },
  },
});
