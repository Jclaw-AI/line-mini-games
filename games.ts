// Every game this server hosts. Add a game by importing its module here
// (node scripts/new-game.mjs <id> does it for you).
import type { GameModule } from './platform/server/game.ts';
import oshiriKick from './games/oshiri-kick/server/module.ts';

const games: readonly GameModule[] = [oshiriKick];
export default games;
