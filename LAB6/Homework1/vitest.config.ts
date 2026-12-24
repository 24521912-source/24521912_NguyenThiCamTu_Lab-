import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    clearMocks: true,
    restoreMocks: true,
    projects: [
      { extends: true, test: { name: 'contracts', include: ['packages/contracts/src/**/*.test.ts'] } },
      { extends: true, test: { name: 'server', include: ['server/src/tests/**/*.test.ts'] } },
      {
        extends: true,
        test: {
          name: 'client',
          environment: 'jsdom',
          include: ['client/src/tests/**/*.test.{ts,tsx}'],
          setupFiles: ['client/src/tests/setup.ts'],
        },
      },
    ],
  },
});
