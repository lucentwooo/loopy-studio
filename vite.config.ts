import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The API server's port: PORT if set (same variable the server reads), else the default.
const api = `http://127.0.0.1:${process.env.PORT || 48174}`;
export default defineConfig({
  root: 'web',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  server: { port: 5173, proxy: { '/api': { target: api, changeOrigin: true }, '/media': api, '^/p/': api } },
});
