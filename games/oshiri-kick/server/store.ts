import type { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { Accounts, today } from '../../../platform/server/accounts.ts';
import type { CoreUser } from '../../../platform/server/accounts.ts';
import type { Replay } from '../src/flight.ts';
import { FIND_COINS, FIND_ZONES, landKey, MISSION_COINS, MISSION_SWEEP, missionsFor, owns, ROW_COINS, SHOES, STREAK_SHOE } from '../src/gear.ts';

export { today };
/** A player as this game sees them: the shared account plus what they have done here. */
export interface User extends CoreUser {
  best: number;
  /** Bitmask of owned shoe ids, and the pair being worn. */
  owned: number;
  wear: number;
  /** Days played in a row, and the last JST day with a round. */
  streak: number;
  last_day: string | null;
  /** The day the mission mask belongs to, and which of the three are done. */
  m_day: string | null;
  m_done: number;
}
/** What a round earned on top of its own coins. */
export interface Rewards { first: boolean; streak: number; gift: number | null; missions: number[]; finds: string[]; rows: number; extra: number }
export interface RankRow { id: string; name: string; picture: string | null; value: number; runs: number; place: number }
export interface BoardRow { id: string; name: string; picture: string | null; distance: number; chains: number; start: string | null; heading: number | null; lat: number | null; lng: number | null }
/** `start` is a landmark id, or 'relay' with the relay leg's starting point in lat/lng. */
export interface RunInput { distance: number; chains: number; coins: number; victimId: string | null; mode: 'solo' | 'race'; start: string; heading: number; lat?: number | null; lng?: number | null }

const PLAYER = 'best, owned, wear, streak, last_day, m_day, m_done';

/**
 * This game's own records, in the platform's database: what each player owns and has done
 * (`oshiri_players`), every verified round (`oshiri_runs`) and the collection (`oshiri_finds`).
 * Identity, sessions, coins and friends belong to the platform (`Accounts`).
 */
export class Store {
  readonly db: DatabaseSync;
  readonly accounts: Accounts;

  /** @param accounts the platform's accounts; a directory (or ':memory:') makes a private one, for tests. */
  constructor(accounts: Accounts | string) {
    this.accounts = typeof accounts === 'string' ? new Accounts(accounts) : accounts;
    this.db = this.accounts.db;
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS oshiri_players (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        best REAL NOT NULL DEFAULT 0, owned INTEGER NOT NULL DEFAULT 1, wear INTEGER NOT NULL DEFAULT 0,
        streak INTEGER NOT NULL DEFAULT 0, last_day TEXT, m_day TEXT, m_done INTEGER NOT NULL DEFAULT 0,
        next_cast INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS oshiri_runs (
        id INTEGER PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        day TEXT NOT NULL, distance REAL NOT NULL, chains INTEGER NOT NULL, coins INTEGER NOT NULL,
        victim_id TEXT, mode TEXT NOT NULL, created_at INTEGER NOT NULL,
        start TEXT, heading INTEGER, lat REAL, lng REAL);
      CREATE INDEX IF NOT EXISTS oshiri_runs_day ON oshiri_runs (day, distance DESC);
      CREATE INDEX IF NOT EXISTS oshiri_runs_victim ON oshiri_runs (victim_id, day);
      CREATE TABLE IF NOT EXISTS oshiri_finds (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL,
        created_at INTEGER NOT NULL, PRIMARY KEY (user_id, key));
    `);
  }

  /**
   * Bring over the database this game had when it ran alone (`oshiri.db`): accounts, sessions,
   * friends, rounds and collections. Runs once, into an empty platform database.
   */
  importLegacy(file: string): boolean {
    if (!existsSync(file) || (this.db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n) return false;
    this.db.prepare('ATTACH DATABASE ? AS old').run(file);
    try {
      // Not this game's old database (or an empty file): leave it alone.
      const tables = (this.db.prepare("SELECT name FROM old.sqlite_master WHERE type = 'table'").all() as { name: string }[]).map(t => t.name);
      if (!['users', 'sessions', 'friends', 'runs', 'finds'].every(t => tables.includes(t))) return false;
      // All of it or none of it.
      this.db.exec(`BEGIN;
        INSERT INTO users (id, provider, subject, name, picture, coins, created_at) SELECT id, provider, subject, name, picture, coins, created_at FROM old.users;
        INSERT INTO sessions SELECT token, user_id, expires FROM old.sessions;
        INSERT INTO friends SELECT a, b, created_at FROM old.friends;
        INSERT INTO oshiri_players (user_id, best, owned, wear, streak, last_day, m_day, m_done, next_cast)
          SELECT id, best, owned, wear, streak, last_day, m_day, m_done, next_cast FROM old.users;
        INSERT INTO oshiri_runs (id, user_id, day, distance, chains, coins, victim_id, mode, created_at, start, heading, lat, lng)
          SELECT id, user_id, day, distance, chains, coins, victim_id, mode, created_at, start, heading, lat, lng FROM old.runs;
        INSERT INTO oshiri_finds SELECT user_id, key, created_at FROM old.finds;
        COMMIT;`);
    } catch (err) {
      try { this.db.exec('ROLLBACK'); } catch { /* nothing open */ }
      throw err;
    } finally {
      this.db.exec('DETACH DATABASE old');
    }
    return true;
  }

  /** Sign-in, sessions and friends are the platform's; these pass through so a session resolves to this game's player. */
  login(provider: string, subject: string, name: string, picture: string | null): { token: string; user: User } {
    const { token, user } = this.accounts.login(provider, subject, name, picture);
    return { token, user: this.user(user.id)! };
  }
  logout(token: string): void { this.accounts.logout(token); }
  session(token: string | undefined): User | null {
    const core = this.accounts.session(token);
    return core ? this.user(core.id) : null;
  }
  befriend(a: string, b: string): boolean { return this.accounts.befriend(a, b); }
  friendCount(userId: string): number { return this.accounts.friendCount(userId); }

  user(id: string): User | null {
    const core = this.accounts.user(id);
    if (!core) return null;
    // A player's row appears the first time this game meets them.
    this.db.prepare('INSERT OR IGNORE INTO oshiri_players (user_id) VALUES (?)').run(id);
    const mine = this.db.prepare(`SELECT ${PLAYER} FROM oshiri_players WHERE user_id = ?`).get(id) as unknown as Omit<User, keyof CoreUser>;
    return { ...core, ...mine };
  }

  /** Record a verified round, credit its coins and return the refreshed account. */
  addRun(userId: string, run: RunInput): { user: User; newBest: boolean } {
    const before = this.user(userId)!;
    const now = Date.now();
    this.db.prepare('INSERT INTO oshiri_runs (user_id, day, distance, chains, coins, victim_id, mode, created_at, start, heading, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(userId, today(now), run.distance, run.chains, run.coins, run.victimId, run.mode, now, run.start, run.heading, run.lat ?? null, run.lng ?? null);
    this.accounts.addCoins(userId, run.coins);
    this.db.prepare('UPDATE oshiri_players SET best = MAX(best, ?) WHERE user_id = ?').run(run.distance, userId);
    return { user: this.user(userId)!, newBest: run.distance > before.best };
  }

  addCoins(userId: string, coins: number): void {
    this.accounts.addCoins(userId, coins);
  }

  /** Buy a pair of shoes and put them on. Null when already owned, not for sale or unaffordable. */
  buy(userId: string, id: number): User | null {
    const user = this.user(userId);
    const price = SHOES[id]?.price;
    if (!user || price === null || price === undefined || owns(user.owned, id) || user.coins < price) return null;
    // Claim the pair first (the WHERE re-checks ownership, so two quick taps cannot buy twice), then pay;
    // if the coins are gone after all, hand the pair back.
    const claimed = this.db.prepare('UPDATE oshiri_players SET owned = owned | ? WHERE user_id = ? AND (owned & ?) = 0').run(1 << id, userId, 1 << id);
    if (!claimed.changes) return null;
    if (!this.accounts.spend(userId, price)) {
      this.db.prepare('UPDATE oshiri_players SET owned = owned & ~? WHERE user_id = ?').run(1 << id, userId);
      return null;
    }
    this.db.prepare('UPDATE oshiri_players SET wear = ? WHERE user_id = ?').run(id, userId);
    return this.user(userId);
  }

  /** Change into a pair the player owns. */
  wear(userId: string, id: number): User | null {
    const user = this.user(userId);
    if (!user || !SHOES[id] || !owns(user.owned, id)) return null;
    this.db.prepare('UPDATE oshiri_players SET wear = ? WHERE user_id = ?').run(id, userId);
    return this.user(userId);
  }

  /** Days in a row as of today: a streak that missed yesterday has lapsed. */
  streakNow(user: User, day = today()): number {
    return user.last_day === day || user.last_day === today(Date.parse(day) - 86400_000) ? user.streak : 0;
  }

  /**
   * Everything a verified solo round earns besides its own coins: the first round of the day
   * (which also moves the streak), today's missions, and new collection entries.
   */
  reward(userId: string, r: Replay, finds: string[], day = today()): Rewards {
    const u = this.user(userId)!;
    const first = u.last_day !== day;
    let streak = u.streak, gift: number | null = null, extra = 0;
    if (first) {
      streak = this.streakNow(u, day) + 1;
      this.db.prepare('UPDATE oshiri_players SET streak = ?, last_day = ? WHERE user_id = ?').run(streak, day, userId);
      if (streak % 7 === 0) {
        // A week without a gap: the gift pair, or coins once it is already owned.
        if (owns(u.owned, STREAK_SHOE)) extra += 200;
        else { gift = STREAK_SHOE; this.db.prepare('UPDATE oshiri_players SET owned = owned | ? WHERE user_id = ?').run(1 << STREAK_SHOE, userId); }
      }
    }
    let done = u.m_day === day ? u.m_done : 0;
    const missions: number[] = [];
    missionsFor(day).forEach((m, i) => { if (!(done & (1 << i)) && m.done(r)) { missions.push(i); done |= 1 << i; } });
    if (missions.length || u.m_day !== day) this.db.prepare('UPDATE oshiri_players SET m_day = ?, m_done = ? WHERE user_id = ?').run(day, done, userId);
    extra += missions.length * MISSION_COINS + (missions.length && done === 7 ? MISSION_SWEEP : 0);
    const fresh: string[] = [];
    let rows = 0;
    const add = this.db.prepare('INSERT OR IGNORE INTO oshiri_finds (user_id, key, created_at) VALUES (?, ?, ?)');
    for (const key of finds) {
      if (!add.run(userId, key, Date.now()).changes) continue;
      fresh.push(key);
      // A passer-by landed in all six kinds of ground: that row is complete.
      const cast = key.match(/^L:[a-z]+:(\d)$/)?.[1];
      if (cast && FIND_ZONES.every(z => this.db.prepare('SELECT 1 FROM oshiri_finds WHERE user_id = ? AND key = ?').get(userId, landKey(z, Number(cast))))) rows += 1;
    }
    extra += fresh.length * FIND_COINS + rows * ROW_COINS;
    return { first, streak, gift, missions, finds: fresh, rows, extra };
  }

  finds(userId: string): string[] {
    return (this.db.prepare('SELECT key FROM oshiri_finds WHERE user_id = ? ORDER BY created_at').all(userId) as { key: string }[]).map(f => f.key);
  }

  board(day = today(), limit = 50): BoardRow[] {
    // Each player's best run today, with where it started and which way it flew.
    return this.db.prepare(`SELECT u.id, u.name, u.picture, b.distance, b.chains, b.start, b.heading, b.lat, b.lng FROM (
        SELECT user_id, distance, chains, start, heading, lat, lng,
          ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY distance DESC, id) AS n
        FROM oshiri_runs WHERE day = ?) b
      JOIN users u ON u.id = b.user_id WHERE b.n = 1
      ORDER BY b.distance DESC LIMIT ?`).all(day, limit) as unknown as BoardRow[];
  }

  /** Which of the six passers-by this player kicks next (the server decides, so it can't be picked). */
  nextCast(userId: string): number {
    const row = this.db.prepare('SELECT next_cast FROM oshiri_players WHERE user_id = ?').get(userId) as { next_cast: number } | undefined;
    return row ? row.next_cast % 6 : 0;
  }

  advanceCast(userId: string): void {
    this.user(userId);
    this.db.prepare('UPDATE oshiri_players SET next_cast = (next_cast + 1) % 6 WHERE user_id = ?').run(userId);
  }

  /**
   * Leaderboards. kind: farthest kick, most kicks, or most kicked (the passer-by everyone picks).
   * scope: everyone, or the player plus their friends. period: today or the last seven days (JST).
   */
  rank(kind: 'distance' | 'kicks' | 'kicked', scope: 'all' | 'friends', period: 'today' | 'week', me: string | null, limit = 50): { rows: RankRow[]; mine: RankRow | null } {
    const days = period === 'today' ? [today()] : Array.from({ length: 7 }, (_, i) => today(Date.now() - i * 86400_000));
    const inDays = `r.day IN (${days.map(() => '?').join(',')})`;
    const circle = scope === 'friends' && me ? `AND u.id IN (SELECT b FROM friends WHERE a = ? UNION SELECT ?)` : '';
    const circleArgs = scope === 'friends' && me ? [me, me] : [];
    const by = kind === 'kicked' ? 'r.victim_id' : 'r.user_id';
    const value = kind === 'distance' ? 'MAX(r.distance)' : 'COUNT(*)';
    const extra = kind === 'kicked' ? 'AND r.victim_id IS NOT NULL' : '';
    const all = this.db.prepare(`SELECT u.id, u.name, u.picture, ${value} AS value, COUNT(*) AS runs
      FROM oshiri_runs r JOIN users u ON u.id = ${by}
      WHERE ${inDays} ${extra} ${circle}
      GROUP BY u.id ORDER BY value DESC, u.id`).all(...days, ...circleArgs) as unknown as RankRow[];
    all.forEach((row, i) => { row.place = i + 1; });
    return { rows: all.slice(0, limit), mine: me ? all.find(r => r.id === me) ?? null : null };
  }

  /** Who got kicked most this week, for the title screen. */
  mostKicked(): RankRow | null {
    return this.rank('kicked', 'all', 'week', null, 1).rows[0] ?? null;
  }

  /** 1-based place on today's board, or null if the player has no run today. */
  place(userId: string, day = today()): number | null {
    const mine = this.db.prepare('SELECT MAX(distance) AS d FROM oshiri_runs WHERE user_id = ? AND day = ?').get(userId, day) as { d: number | null };
    if (mine.d === null) return null;
    const ahead = this.db.prepare(`SELECT COUNT(*) AS n FROM (SELECT user_id, MAX(distance) AS d FROM oshiri_runs WHERE day = ? GROUP BY user_id) WHERE d > ?`).get(day, mine.d) as { n: number };
    return ahead.n + 1;
  }

  /** Who kicked this player today: how many people, and the longest kick. */
  kickedBy(userId: string, day = today()): { count: number; top: { id: string; name: string; distance: number; picture: string | null } | null } {
    const { n } = this.db.prepare('SELECT COUNT(DISTINCT user_id) AS n FROM oshiri_runs WHERE victim_id = ? AND day = ?').get(userId, day) as { n: number };
    const top = this.db.prepare(`SELECT u.id, u.name, u.picture, r.distance FROM oshiri_runs r JOIN users u ON u.id = r.user_id
      WHERE r.victim_id = ? AND r.day = ? ORDER BY r.distance DESC LIMIT 1`).get(userId, day) as { id: string; name: string; distance: number; picture: string | null } | undefined;
    return { count: n, top: top ?? null };
  }
}
