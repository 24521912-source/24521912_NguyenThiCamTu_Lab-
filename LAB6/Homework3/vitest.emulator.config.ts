import { defineConfig } from 'vitest/config';

// Started by `npm run test:emulator`, which provides the Firestore emulator.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/emulator/**/*.test.ts'],
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
