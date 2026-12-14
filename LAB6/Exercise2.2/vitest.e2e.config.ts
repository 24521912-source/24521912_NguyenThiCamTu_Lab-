import { defineConfig } from 'vitest/config';

// Live end-to-end tests: real Playwright MCP and Chrome DevTools MCP against the local fixture.
export default defineConfig({
  test: {
    include: ['tests/e2e/**/*.test.ts'],
    testTimeout: 120_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
