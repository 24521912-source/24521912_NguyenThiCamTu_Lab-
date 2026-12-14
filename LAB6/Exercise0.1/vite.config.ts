import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const mockPath = fileURLToPath(
  new URL(
    './tests/e2e/support/auth.mock.ts',
    import.meta.url,
  ),
);

export default defineConfig(({ command, mode }) => {
  const isE2E =
    command === 'serve' && mode === 'e2e';

  return {
    plugins: [react()],

    resolve: {
      alias: isE2E
        ? [
            {
              find: /^firebase\/auth$/,
              replacement: mockPath,
            },
            {
              find: /^\.\.\/config\/firebase$/,
              replacement: mockPath,
            },
          ]
        : [],
    },

    optimizeDeps: {
      exclude: isE2E
        ? ['firebase/auth']
        : [],
    },

    test: {
      environment: 'jsdom',

      setupFiles: ['./tests/setup.ts'],

      include: [
        'tests/**/*.test.{ts,tsx}',
      ],

      clearMocks: true,

      restoreMocks: true,
    },
  };
});