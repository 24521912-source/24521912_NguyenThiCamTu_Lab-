import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'web',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true },
  // The development origin is listed in CORS_ORIGINS, so its port must not change silently.
  server: { host: '127.0.0.1', port: 5640, strictPort: true },
});
