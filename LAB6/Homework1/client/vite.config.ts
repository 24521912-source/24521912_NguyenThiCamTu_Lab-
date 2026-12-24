import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // JSON API only; images are uploaded straight to the storage provider.
    proxy: { '/api': 'http://127.0.0.1:4100' },
  },
});
