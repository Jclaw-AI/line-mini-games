import { defineConfig } from 'vite';

// The platform server (npm run server, at the repository root) listens on 3390 and serves this
// game's API under /oshiri-kick/; vite proxies the dev page's ./api and ./ws there.
const mount = '/oshiri-kick';
export default defineConfig({
  base: './',
  server: {
    host: '127.0.0.1',
    port: 8080,
    proxy: {
      '/api': { target: 'http://127.0.0.1:3390', rewrite: path => mount + path },
      '/ws': { target: 'ws://127.0.0.1:3390', ws: true, rewrite: path => mount + path },
    },
  },
  test: {
    environment: 'node',
    include: ['src/test/**/*.{test,spec}.ts', 'server/test/**/*.test.ts'],
  },
});
