import { defineConfig } from 'vite';

// The platform server (npm run server, at the repository root) serves this game's API under
// /__GAME_ID__/; vite proxies the dev page's ./api and ./ws there. `base: './'` keeps every URL
// relative, so the build works wherever the platform mounts it.
const mount = '/__GAME_ID__';
export default defineConfig({
  base: './',
  server: {
    host: '127.0.0.1',
    port: 8081,
    proxy: {
      '/api': { target: 'http://127.0.0.1:3390', rewrite: path => mount + path },
      '/ws': { target: 'ws://127.0.0.1:3390', ws: true, rewrite: path => mount + path },
    },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'server/**/*.test.ts'] },
});
