import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5273,
    strictPort: true,
    // JSON API only; media is uploaded straight to the storage provider.
    proxy: { '/api': 'http://127.0.0.1:4200' },
  },
});
