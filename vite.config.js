import { defineConfig } from 'vite';
export default defineConfig({
  base: './', // so the build runs from any folder of any site
  build: { target: 'es2022', assetsInlineLimit: 0 },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
