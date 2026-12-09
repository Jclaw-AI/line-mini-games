// Start the server with every game listed in games.ts at the repository root.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import games from '../../games.ts';

const env = process.env;
const PORT = Number(env.PORT ?? 3390);
// Guest sign-in exists for local testing; production turns it off unless asked.
const guest = env.ALLOW_GUEST ? env.ALLOW_GUEST === '1' : env.NODE_ENV !== 'production';
const lobbyDist = resolve(dirname(fileURLToPath(import.meta.url)), '../lobby/dist');
const { server } = createApp(games, { dataDir: env.DATA_DIR ?? 'data', guest, env, lobbyDist, revision: env.RELEASE_SHA || undefined });
server.listen(PORT, () => {
  console.log(`mini-games on :${PORT}: ${games.map(g => g.id).join(', ')}${guest ? ' (guest sign-in on)' : ''}`);
});
