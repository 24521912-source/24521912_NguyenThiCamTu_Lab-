import { defineConfig } from 'vitest/config';

// These tests start a real mongod through mongodb-memory-server.
export default defineConfig({
  test: {
    include: ['tests/integration/**/*.test.ts'],
    restoreMocks: true,
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
