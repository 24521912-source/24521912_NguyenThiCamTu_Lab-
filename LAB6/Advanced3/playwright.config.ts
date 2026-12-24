import { defineConfig } from '@playwright/test';
import { PREVIEW_ORIGIN } from './src/evidence/url-policy.ts';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  // Performance numbers need a quiet machine, so browsers run one at a time.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  // The same server that the preview container runs.
  webServer: { command: 'node preview/app/server.mjs', url: PREVIEW_ORIGIN, reuseExistingServer: !process.env.CI },
});
