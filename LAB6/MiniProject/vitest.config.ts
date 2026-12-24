import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    clearMocks: true,
    restoreMocks: true,
    projects: [
      { extends: true, test: { name: 'contracts', include: ['packages/contracts/src/**/*.test.ts'] } },
      // Forty conflicting transactions need more than the default 5 s on a busy machine. A test that times out
      // also leaves requests behind, which then write into the next test.
      { extends: true, test: { name: 'api', include: ['apps/api/tests/**/*.test.ts'], testTimeout: 60_000 } },
      {
        extends: true,
        // These tests start real server processes and a real headless browser.
        test: { name: 'audit', include: ['packages/{mcp-audit-server,audit-agent}/tests/**/*.test.ts'], testTimeout: 60_000, hookTimeout: 60_000 },
      },
      {
        extends: true,
        test: {
          name: 'web',
          environment: 'jsdom',
          include: ['apps/web/tests/**/*.test.{ts,tsx}'],
          setupFiles: ['apps/web/tests/setup.ts'],
        },
      },
    ],
  },
});
