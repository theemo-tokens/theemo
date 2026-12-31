import { fileURLToPath } from 'node:url';

import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  // relative asset urls, so the built SPA works under any mount path
  base: './',
  build: {
    outDir: fileURLToPath(new URL('../dist/debug-ui', import.meta.url)),
    emptyOutDir: true
  },
  plugins: [vue()],
  server: {
    port: 5174,
    proxy: {
      '/__connection.json': 'http://localhost:9876',
      '/__ws': { target: 'http://localhost:9876', ws: true }
    }
  }
});
