// This game's server side. The platform gives it accounts, LINE login, friends, coins and a
// board; all the game has to say is what a submitted round is worth.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { GameModule } from '../../../platform/server/game.ts';
import { coinsFor, scoreFor } from '../src/rules.ts';

const game: GameModule = {
  id: '__GAME_ID__',
  title: ['Exactly Ten Seconds', 'ぴったり10秒', '正好十秒'],
  blurb: ['Stop the hidden clock at 10.00.', '隠れた時計を10.00秒で止める。', '在看不见的秒表走到 10.00 时按停。'],
  dist: resolve(dirname(fileURLToPath(import.meta.url)), '../dist'),
  /**
   * The server never trusts a score from the client: it takes what the player did and scores it
   * itself. Here that is one number, and the only check possible is that the round took as long
   * in real time as it claims. A game with more going on should send its inputs and replay them
   * (see games/oshiri-kick/server/rules.ts).
   */
  verify(_user, round, since) {
    const elapsed = round.elapsed;
    if (typeof elapsed !== 'number' || !Number.isFinite(elapsed) || elapsed < 0 || elapsed > 60_000) return null;
    if (since < elapsed * 0.9) return null;
    const score = scoreFor(elapsed);
    return { score, coins: coinsFor(score) };
  },
};
export default game;
