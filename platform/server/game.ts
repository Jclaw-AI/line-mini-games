// The seam between the platform and a game. A game is a folder with a built client (`dist`)
// and, optionally, server-side rules. The platform serves it at /<id>/ and gives it accounts,
// LINE login, friends, coins and a leaderboard.
import type { WebSocket } from 'ws';
import type { Accounts, CoreUser } from './accounts.ts';

export type Names = readonly [en: string, ja: string, zh: string];

/** One API request to a game, already parsed. `path` is what follows /<id>/api. */
export interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  /** The signed-in player, or null. */
  user: CoreUser | null;
  token: string | undefined;
  body(): Promise<Record<string, unknown>>;
  json(status: number, body: unknown): void;
}

export interface Services {
  accounts: Accounts;
  /** Where the database lives (':memory:' in tests), for a game that needs files of its own. */
  dataDir: string;
  /** The account as clients see it: the shared fields plus this game's own (`GameModule.account`). */
  publicUser(user: CoreUser): Record<string, unknown>;
}

export interface GameModule {
  /** URL-safe id: the game lives at /<id>/ and its tables are named <id with _>_… */
  id: string;
  title: Names;
  blurb: Names;
  /** Absolute path of the built client. */
  dist: string;
  /** A picture for the home page, relative to `dist` (about 3:2, small). */
  cover?: string;
  /**
   * What the home page says under the title: today's leader and the visitor's own best, as
   * short ready-to-show text ("白 54.1 km"). Without it the platform reads its own score board.
   */
  card?(user: CoreUser | null): { top?: string | null; mine?: string | null };
  /** Called once at start-up. */
  init?(services: Services): void;
  /** Fields this game adds to the account sent to its client (best score, inventory…). */
  account?(user: CoreUser): Record<string, unknown>;
  /**
   * The simple path: check a submitted round and say what it scored. Return null to reject.
   * With this alone a game gets POST api/scores and GET api/rank from the platform.
   * `since` is the time in ms since this player's last accepted round.
   */
  verify?(user: CoreUser, round: Record<string, unknown>, since: number): { score: number; coins?: number } | null;
  /** The game's own routes. Return false to let the platform's built-in ones answer. */
  api?(call: Call): Promise<boolean> | boolean;
  /** A websocket opened at /<id>/ws. The game speaks its own protocol on it. */
  socket?(ws: WebSocket): void;
}
