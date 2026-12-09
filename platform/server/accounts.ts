import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

/** What every game shares about a player: who they are and their coins. */
export interface CoreUser {
  id: string;
  provider: string;
  name: string;
  picture: string | null;
  coins: number;
}
export interface ScoreRow { id: string; name: string; picture: string | null; value: number; runs: number; place: number }

export const SESSION_DAYS = 30;

/** Calendar day in Japan; daily boards reset at midnight JST. */
export function today(now = Date.now()): string {
  return new Date(now + 9 * 3600_000).toISOString().slice(0, 10);
}
const digest = (token: string) => createHash('sha256').update(token).digest('base64url');

/**
 * The shared database: accounts, sessions, friends and a plain per-game score table.
 * Games keep their own state in their own tables in the same file (`db`), named `<game>_…`.
 */
export class Accounts {
  readonly db: DatabaseSync;

  constructor(dir: string) {
    if (dir !== ':memory:') mkdirSync(dir, { recursive: true });
    this.db = new DatabaseSync(dir === ':memory:' ? ':memory:' : join(dir, 'mini-games.db'));
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY, provider TEXT NOT NULL, subject TEXT NOT NULL,
        name TEXT NOT NULL, picture TEXT,
        coins INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL,
        UNIQUE (provider, subject));
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS friends (
        a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL, PRIMARY KEY (a, b));
      CREATE TABLE IF NOT EXISTS scores (
        id INTEGER PRIMARY KEY, game TEXT NOT NULL,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        day TEXT NOT NULL, value REAL NOT NULL, created_at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS scores_game_day ON scores (game, day, value DESC);
    `);
  }

  /** Create or refresh the account for an identity, and open a session for it. */
  /** `keepProfile`: this sign-in carries no name, so an existing account keeps the name and picture it has. */
  login(provider: string, subject: string, name: string, picture: string | null, keepProfile = false): { token: string; user: CoreUser } {
    const now = Date.now();
    this.db.prepare(`INSERT INTO users (id, provider, subject, name, picture, created_at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (provider, subject) DO ${keepProfile ? 'NOTHING' : 'UPDATE SET name = excluded.name, picture = excluded.picture'}`)
      .run(randomUUID(), provider, subject, name, picture, now);
    const { id } = this.db.prepare('SELECT id FROM users WHERE provider = ? AND subject = ?').get(provider, subject) as { id: string };
    const token = randomBytes(32).toString('base64url');
    this.db.prepare('DELETE FROM sessions WHERE expires < ?').run(now);
    this.db.prepare('INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)').run(digest(token), id, now + SESSION_DAYS * 86400_000);
    return { token, user: this.user(id)! };
  }

  logout(token: string): void {
    this.db.prepare('DELETE FROM sessions WHERE token = ?').run(digest(token));
  }

  session(token: string | undefined): CoreUser | null {
    if (!token || token.length > 100) return null;
    const row = this.db.prepare('SELECT user_id FROM sessions WHERE token = ? AND expires > ?').get(digest(token), Date.now()) as { user_id: string } | undefined;
    return row ? this.user(row.user_id) : null;
  }

  user(id: string): CoreUser | null {
    const row = this.db.prepare('SELECT id, provider, name, picture, coins FROM users WHERE id = ?').get(id);
    return (row as unknown as CoreUser | undefined) ?? null;
  }

  addCoins(userId: string, coins: number): void {
    this.db.prepare('UPDATE users SET coins = coins + ? WHERE id = ?').run(coins, userId);
  }

  /** Take coins if the balance covers it. The check and the debit are one statement. */
  spend(userId: string, price: number): boolean {
    if (!Number.isInteger(price) || price < 0) return false;
    return this.db.prepare('UPDATE users SET coins = coins - ? WHERE id = ? AND coins >= ?').run(price, userId, price).changes > 0;
  }

  /** Link two players both ways (opening a friend's share link does this). */
  befriend(a: string, b: string): boolean {
    if (a === b || !this.user(a) || !this.user(b)) return false;
    const now = Date.now();
    const add = this.db.prepare('INSERT OR IGNORE INTO friends (a, b, created_at) VALUES (?, ?, ?)');
    add.run(a, b, now); add.run(b, a, now);
    return true;
  }

  friendCount(userId: string): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM friends WHERE a = ?').get(userId) as { n: number }).n;
  }

  // --- Plain scores, for games that need nothing more than "highest wins" -----------------

  /** The score scale each game saves at, once it has said so with rescaleScores. */
  private scales = new Map<string, number>();

  /**
   * Bring a game's saved scores to scale `version`: every score saved at an older scale (1 unless
   * stated) is multiplied by `factor`, rounded. Each row keeps the scale it is at, so scores a
   * rolled-back release writes at the old scale are converted on the next start; call it on every start.
   */
  rescaleScores(game: string, version: number, factor: number): void {
    const columns = this.db.prepare('PRAGMA table_info(scores)').all() as { name: string }[];
    if (!columns.some(c => c.name === 'scale')) this.db.exec('ALTER TABLE scores ADD COLUMN scale INTEGER NOT NULL DEFAULT 1');
    this.db.prepare('UPDATE scores SET value = ROUND(value * ?), scale = ? WHERE game = ? AND scale < ?').run(factor, version, game, version);
    this.scales.set(game, version);
  }

  /** Record a verified score. Returns whether it beats the player's previous best in this game. */
  addScore(game: string, userId: string, value: number): { best: number; newBest: boolean } {
    const before = (this.db.prepare('SELECT MAX(value) AS v FROM scores WHERE game = ? AND user_id = ?').get(game, userId) as { v: number | null }).v;
    const now = Date.now();
    const scale = this.scales.get(game);
    if (scale === undefined) this.db.prepare('INSERT INTO scores (game, user_id, day, value, created_at) VALUES (?, ?, ?, ?, ?)').run(game, userId, today(now), value, now);
    else this.db.prepare('INSERT INTO scores (game, user_id, day, value, created_at, scale) VALUES (?, ?, ?, ?, ?, ?)').run(game, userId, today(now), value, now, scale);
    return { best: Math.max(before ?? -Infinity, value), newBest: before === null || value > before };
  }

  best(game: string, userId: string): number | null {
    return (this.db.prepare('SELECT MAX(value) AS v FROM scores WHERE game = ? AND user_id = ?').get(game, userId) as { v: number | null }).v;
  }

  /** Each player's best score in a game: everyone or the player plus friends, today or the last seven days (JST). */
  rank(game: string, scope: 'all' | 'friends', period: 'today' | 'week', me: string | null, limit = 50): { rows: ScoreRow[]; mine: ScoreRow | null } {
    const days = period === 'today' ? [today()] : Array.from({ length: 7 }, (_, i) => today(Date.now() - i * 86400_000));
    const circle = scope === 'friends' && me ? 'AND u.id IN (SELECT b FROM friends WHERE a = ? UNION SELECT ?)' : '';
    const circleArgs = scope === 'friends' && me ? [me, me] : [];
    const all = this.db.prepare(`SELECT u.id, u.name, u.picture, MAX(s.value) AS value, COUNT(*) AS runs
      FROM scores s JOIN users u ON u.id = s.user_id
      WHERE s.game = ? AND s.day IN (${days.map(() => '?').join(',')}) ${circle}
      GROUP BY u.id ORDER BY value DESC, u.id`).all(game, ...days, ...circleArgs) as unknown as ScoreRow[];
    all.forEach((row, i) => { row.place = i + 1; });
    return { rows: all.slice(0, limit), mine: me ? all.find(r => r.id === me) ?? null : null };
  }

  /** 1-based place on today's board for a game, or null with no score today. */
  place(game: string, userId: string, day = today()): number | null {
    const mine = this.db.prepare('SELECT MAX(value) AS v FROM scores WHERE game = ? AND user_id = ? AND day = ?').get(game, userId, day) as { v: number | null };
    if (mine.v === null) return null;
    const ahead = this.db.prepare('SELECT COUNT(*) AS n FROM (SELECT user_id, MAX(value) AS v FROM scores WHERE game = ? AND day = ? GROUP BY user_id) WHERE v > ?').get(game, day, mine.v) as { n: number };
    return ahead.n + 1;
  }
}

export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.normalize('NFKC').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 20);
  return name.length ? name : null;
}
