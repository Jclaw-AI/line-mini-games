// おしりキック選手権 as a game on the mini-games platform: its rules, routes and race rooms.
// Sign-in, sessions, coins and friends come from the platform.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Call, GameModule, Services } from '../../../platform/server/game.ts';
import { Races } from './race.ts';
import { coinsFor, mods, verify } from './rules.ts';
import { Store, today } from './store.ts';
import type { User } from './store.ts';
import { claims } from '../src/gear.ts';
import { inJapan, startById } from '../src/geo.ts';
import { castFor } from '../src/flight.ts';

const here = dirname(fileURLToPath(import.meta.url));
let services: Services;
let store: Store;
let races: Races;
/** When each player's last round (solo or race) was accepted, for the real-time check. */
const lastRun = new Map<string, number>();

async function api(c: Call): Promise<boolean> {
  const { method, path } = c;
  if (method === 'GET' && path === '/board') {
    c.json(200, { day: today(), rows: store.board() });
    return true;
  }
  if (method === 'GET' && path === '/rank') {
    const kind = c.query.get('kind'), scope = c.query.get('scope'), period = c.query.get('period');
    if ((kind !== 'distance' && kind !== 'kicks' && kind !== 'kicked') || (scope !== 'all' && scope !== 'friends') || (period !== 'today' && period !== 'week')) { c.json(400, { error: 'bad_query' }); return true; }
    if (scope === 'friends' && !c.user) { c.json(401, { error: 'signed_out' }); return true; }
    c.json(200, store.rank(kind, scope, period, c.user?.id ?? null));
    return true;
  }
  if (method === 'GET' && path === '/spotlight') {
    // This week's most-kicked player, for the title screen.
    c.json(200, { kicked: store.mostKicked() });
    return true;
  }
  if (!c.user) return false;
  const me = store.user(c.user.id)!;

  if (method === 'GET' && path === '/me') {
    c.json(200, { user: services.publicUser(me), place: store.place(me.id), kickedBy: store.kickedBy(me.id), friends: store.friendCount(me.id) });
    return true;
  }
  if (method === 'POST' && path === '/runs') {
    const { taps, angle, victimId, start: startId, heading, from, zone, sights } = await c.body();
    // A relay leg starts where the last one landed, so it carries its own point (anywhere in Japan).
    const relayFrom = startId === 'relay' && from && typeof from === 'object'
      && typeof (from as { lat?: unknown }).lat === 'number' && typeof (from as { lng?: unknown }).lng === 'number'
      && inJapan(from as { lat: number; lng: number }) ? from as { lat: number; lng: number } : null;
    const start = startById(startId);
    if ((!start && !relayFrom) || !Number.isInteger(heading) || (heading as number) < 0 || (heading as number) > 7) { c.json(400, { error: 'bad_trip' }); return true; }
    const now = Date.now();
    // The server picks the passer-by: a rival's own body, otherwise the player's next in turn.
    const victim = typeof victimId === 'string' && victimId !== me.id ? store.user(victimId) : null;
    const cast = victim ? castFor(victim.id) : store.nextCast(me.id);
    const r = verify(taps, angle, mods(me), [], now - (lastRun.get(me.id) ?? 0), cast);
    if (!r) { c.json(422, { error: 'replay_rejected' }); return true; }
    lastRun.set(me.id, now);
    if (!victim) store.advanceCast(me.id);
    const rewards = store.reward(me.id, r, claims(zone, sights, cast));
    // The first round of the day pays double; missions and discoveries come on top.
    const coins = coinsFor(r, me.wear) * (rewards.first ? 2 : 1) + rewards.extra;
    const { user, newBest } = store.addRun(me.id, { distance: r.distance, chains: r.chains, coins, victimId: victim?.id ?? null, mode: 'solo', start: relayFrom ? 'relay' : start!.id, heading: heading as number, lat: relayFrom?.lat ?? null, lng: relayFrom?.lng ?? null });
    c.json(200, { distance: r.distance, chains: r.chains, coins, newBest, rewards, place: store.place(me.id), user: services.publicUser(user), cast, nextCast: store.nextCast(me.id) });
    return true;
  }
  if (method === 'POST' && path === '/shop') {
    const { shoe, wear } = await c.body();
    const id = typeof shoe === 'number' ? shoe : wear;
    if (!Number.isInteger(id)) { c.json(400, { error: 'bad_item' }); return true; }
    const user = typeof shoe === 'number' ? store.buy(me.id, id as number) : store.wear(me.id, id as number);
    if (!user) { c.json(409, { error: 'cannot_buy' }); return true; }
    c.json(200, { user: services.publicUser(user) });
    return true;
  }
  return false;
}

const game: GameModule = {
  id: 'oshiri-kick',
  title: ['Oshiri Kick Championship', 'おしりキック選手権', '踢屁股锦标赛'],
  blurb: [
    'Kick a passer-by from a real spot in Japan and see how far they fly.',
    'スマホに夢中な通行人を一発。日本のどこまで飛ぶかを競う。',
    '把低头看手机的路人一脚踢飞，看能飞到日本哪里。',
  ],
  dist: resolve(here, '../dist'),
  card(user) {
    const top = store.rank('distance', 'all', 'today', null, 1).rows[0];
    const best = user ? store.user(user.id)?.best ?? 0 : 0;
    return { top: top ? `${top.name} ${top.value.toFixed(1)} km` : null, mine: best > 0 ? `${best.toFixed(1)} km` : null };
  },
  init(s) {
    services = s;
    store = new Store(s.accounts);
    // The database from when this game ran alone, if it is still next to the new one.
    if (s.dataDir !== ':memory:' && store.importLegacy(join(s.dataDir, 'oshiri.db'))) console.log('oshiri-kick: imported oshiri.db');
    races = new Races(store, lastRun);
  },
  account(core) {
    const u = store.user(core.id)!;
    return { best: u.best, owned: u.owned, wear: u.wear, streak: store.streakNow(u), playedToday: u.last_day === today(), day: today(),
      missions: u.m_day === today() ? u.m_done : 0, finds: store.finds(u.id), nextCast: store.nextCast(u.id) };
  },
  api,
  socket(ws) {
    let user: User | null = null;
    ws.on('message', raw => {
      let msg: Record<string, unknown>;
      try { msg = JSON.parse(String(raw)); } catch { return; }
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'join') {
        user = store.session(typeof msg.token === 'string' ? msg.token : undefined);
        if (!user) return void ws.close(4401, 'signed_out');
        races.join(ws, user);
      } else if (msg.t === 'leave') {
        if (user) races.leave(user.id, ws);
      } else if (user) {
        races.message(user.id, msg, ws);
      }
    });
    // Only this socket's membership: the same player may already have rejoined from a new one.
    ws.on('close', () => { if (user) races.leave(user.id, ws); });
  },
};
export default game;
