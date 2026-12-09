import { defineConfig } from 'vite';

// The home page. In development its ./api goes to the platform server on 3390.
export default defineConfig({
  base: './',
  server: { host: '127.0.0.1', port: 8079, proxy: { '/api': 'http://127.0.0.1:3390' } },
});
