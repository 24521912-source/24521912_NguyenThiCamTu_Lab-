import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const apiProxy = {
  '/api': {
    target: 'http://127.0.0.1:3012',
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react()],

  server: {
    host: '127.0.0.1',
    port: 5176,
    strictPort: true,
    proxy: apiProxy,
  },

  preview: {
    host: '127.0.0.1',
    port: 4176,
    strictPort: true,
    proxy: apiProxy,
  },

  test: {
    environment: 'node',
    include: ['tests/**/*.test.{js,jsx}'],
    clearMocks: true,
    restoreMocks: true,
  },
});