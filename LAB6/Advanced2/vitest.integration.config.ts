import { defineConfig } from 'vitest/config';

// These tests use the running database servers, but only databases named "..._test".
export default defineConfig({
  test: {
    include: ['tests/integration/**/*.test.ts'],
    globalSetup: 'tests/integration/globalSetup.ts',
    // The files share the test databases.
    fileParallelism: false,
    restoreMocks: true,
    hookTimeout: 60_000,
    testTimeout: 30_000,
  },
});
