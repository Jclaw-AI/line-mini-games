import { replay, roundCoins, TICK } from '../src/flight.ts';
import type { Mods, Replay, Trap } from '../src/flight.ts';
import { shoe } from '../src/gear.ts';

/** Coins for a verified round. Mirrors what the result card shows. */
export function coinsFor(r: Replay, wear = 0): number {
  return Math.floor(roundCoins(r) * shoe(wear).coins);
}

/** Bonus for race places 1-3 when at least two players finished. */
export const RACE_BONUS = [30, 15, 5];

/** What the player's worn shoes do in the simulation. */
export function mods(u: { wear: number }): Mods {
  return shoe(u.wear).mods;
}

/**
 * Re-run a submitted tap log. A round can't finish faster than its own simulated time,
 * so `since` (ms since the player's previous accepted round) must cover it.
 */
export function verify(taps: unknown, angle: unknown, m: Mods, traps: Trap[] = [], since = Infinity, cast: unknown = 0): Replay | null {
  if (!Array.isArray(taps) || typeof angle !== 'number' || typeof cast !== 'number') return null;
  const r = replay(taps as number[], angle, m, traps, cast);
  if (!r) return null;
  if (since < r.ticks * TICK * 1000 * 0.9) return null;
  return r;
}
