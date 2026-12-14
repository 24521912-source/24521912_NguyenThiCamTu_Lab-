import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

import { mockPostsApi } from './mock-api/mockPostsApi';

export default defineConfig({
  plugins: [react(), mockPostsApi()],

  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    clearMocks: true,
    restoreMocks: true,
  },
});
