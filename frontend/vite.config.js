import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Tailwind v4 uses its Vite plugin; do not inherit parent PostCSS configs.
  css: { postcss: { plugins: [] } },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    clearMocks: true,
  },
  server: {
    port: 5173,
    // Calls to /api/* go to the Express backend, so you don't need CORS in dev.
    proxy: { '/api': 'http://localhost:4000' },
  },
});
