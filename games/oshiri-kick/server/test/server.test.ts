import { describe, expect, it } from 'vitest';
import { Flight, replay, TICK } from '../../src/flight.ts';
import type { Replay } from '../../src/flight.ts';
import { claims, FIND_ZONES, MISSION_COINS, MISSION_SWEEP, missionsFor, owns, STREAK_SHOE } from '../../src/gear.ts';
import { coinsFor, mods, verify } from '../rules.ts';
import { Store } from '../store.ts';

/** Play a round the way the client does: fixed ticks, taps logged by tick index. */
function play(angleAt: number, powerAt: number, followAt?: (f: Flight) => boolean) {
  const f = new Flight();
  const taps: number[] = [];
  let tick = 0;
  const tap = () => { taps.push(tick); f.tap(); };
  tap();
  for (; tick < 9000 && f.phase !== 'result'; ) {
    if (f.phase === 'angle' && tick === angleAt) tap();
    else if (f.phase === 'power' && tick === powerAt) tap();
    else if (f.phase === 'flight' && followAt?.(f)) tap();
    f.step(TICK);
    tick++;
  }
  return { f, taps };
}

describe('replay', () => {
  it('reproduces the client distance exactly from the tap log', () => {
    const { f, taps } = play(60, 140, g => !g.followed && g.vy <= 0 && g.just);
    const r = replay(taps, 30)!;
    expect(r).not.toBeNull();
    expect(r.distance).toBe(f.x / 100);
    expect(r.chains).toBe(f.chains);
    expect(r.distance).toBeGreaterThan(5);
  });

  it('replays the aimed angle', () => {
    const f = new Flight();
    const taps: number[] = [];
    let tick = 0;
    const tap = () => { taps.push(tick); f.tap(); };
    tap();
    for (; tick < 9000 && f.phase !== 'result'; ) {
      if (f.phase === 'angle' && tick === 30) f.aim(42.3);
      if (f.phase === 'angle' && tick === 50) tap();
      else if (f.phase === 'power' && tick === 120) tap();
      f.step(TICK); tick++;
    }
    expect(replay(taps, 42.3)!.distance).toBe(f.x / 100);
    expect(replay(taps, 30)!.distance).not.toBe(f.x / 100);
  });

  it('rejects malformed logs', () => {
    expect(replay([], 30)).toBeNull();
    expect(replay([1, 2, 3], 30)).toBeNull();
    expect(replay([0, 50, 20], 30)).toBeNull();
    expect(replay([0, 10.5, 30], 30)).toBeNull();
    expect(replay([0, 60, 140], 80)).toBeNull();
  });

  it('rejects a round submitted faster than it could be played', () => {
    const { taps } = play(60, 140);
    expect(verify(taps, 30, { shoe: 0, air: 0, aero: 0 }, [], 200)).toBeNull();
    expect(verify(taps, 30, { shoe: 0, air: 0, aero: 0 }, [], 60_000)).not.toBeNull();
  });

  it('sneaker upgrades raise the launch speed and air upgrades add follow-ups', () => {
    const launch = (shoe: number, air: number) => {
      const f = new Flight();
      f.mods = { shoe, air, aero: 0 };
      f.start(); f.angle = 40; f.tap(); f.power = 0.8; f.tap();
      return f;
    };
    expect(launch(5, 0).vx).toBeCloseTo(launch(0, 0).vx * 1.25);
    expect(launch(0, 2).followsLeft).toBe(3);
  });
});

describe('store', () => {
  it('credits coins, ranks the day and records kicks', () => {
    const s = new Store(':memory:');
    const a = s.login('guest', 'a'.repeat(16), 'Aki', null).user;
    const b = s.login('guest', 'b'.repeat(16), 'Ben', null).user;
    s.addRun(a.id, { distance: 30, chains: 2, coins: 40, victimId: b.id, mode: 'solo', start: 'shibuya', heading: 5 });
    s.addRun(a.id, { distance: 20, chains: 1, coins: 25, victimId: null, mode: 'solo', start: 'tokyo', heading: 4 });
    s.addRun(b.id, { distance: 12, chains: 0, coins: 12, victimId: null, mode: 'solo', start: 'tokyo', heading: 5 });
    expect(s.board().map(r => [r.name, r.distance, r.start, r.heading])).toEqual([['Aki', 30, 'shibuya', 5], ['Ben', 12, 'tokyo', 5]]);
    expect(s.place(b.id)).toBe(2);
    expect(s.kickedBy(b.id)).toEqual({ count: 1, top: { id: a.id, name: 'Aki', distance: 30, picture: null } });
    // 65 coins: not enough for the 100-coin slippers.
    expect(s.buy(a.id, 1)).toBeNull();
    s.addCoins(a.id, 40);
    const shod = s.buy(a.id, 1)!;
    expect([shod.coins, shod.wear, shod.owned]).toEqual([5, 1, 0b11]);
    expect(s.buy(a.id, 1)).toBeNull();
    expect(s.buy(a.id, 6)).toBeNull();
    expect(s.wear(a.id, 4)).toBeNull();
    expect(s.wear(a.id, 0)!.wear).toBe(0);
  });

  it('sessions survive only with the right token', () => {
    const s = new Store(':memory:');
    const { token, user } = s.login('guest', 'c'.repeat(16), 'Chie', null);
    expect(s.session(token)!.id).toBe(user.id);
    expect(s.session(token + 'x')).toBeNull();
    s.logout(token);
    expect(s.session(token)).toBeNull();
  });
});

describe('geography', async () => {
  const { destination, nearest, routeStops, startById } = await import('../../src/geo.ts');
  it('lands a 28 km southwest kick from Tokyo Station near Yokohama', () => {
    const p = destination(startById('tokyo')!, 5, 28);
    expect(nearest(p).place.names[1]).toMatch(/横浜|鶴見|二子玉川/);
  });
  it('puts real stations on the street in order', () => {
    const stops = routeStops(startById('tokyo')!, 5, 30);
    expect(stops[0].names[1]).toBe('東京駅');
    expect(stops.map(s => s.names[1])).toContain('品川');
    expect(stops.every((s, i) => i === 0 || s.x > stops[i - 1].x)).toBe(true);
  });
});

describe('contraptions and hidden moves', () => {
  const fly = (setup: (f: Flight) => void) => { const f = new Flight(); f.start(); f.props = []; setup(f); f.phase = 'flight'; return f; };
  it('a manhole springs the flyer up', () => {
    const f = fly(g => { g.props = [{ kind: 'manhole', x: 100, y: 6, used: false, variant: 0 }]; g.x = 60; g.y = 6; g.vx = 400; g.vy = -50; });
    for (let i = 0; i < 30 && !f.props[0].used; i++) f.step(TICK);
    expect(f.props[0].used).toBe(true);
    expect(f.vy).toBeGreaterThan(500);
  });
  it('a torii adds bonus coins', () => {
    const f = fly(g => { g.props = [{ kind: 'torii', x: 100, y: 70, used: false, variant: 0 }]; g.x = 60; g.y = 60; g.vx = 400; g.vy = 0; });
    for (let i = 0; i < 30; i++) f.step(TICK);
    expect(f.bonus).toBe(1);
  });
  it('a tap after the follow-up dives, and the dive rebounds on landing', () => {
    const f = fly(g => { g.followsLeft = 0; g.y = 200; g.vx = 500; g.vy = 100; });
    f.tap();
    expect(f.diving).toBe(true);
    for (let i = 0; i < 120 && f.diving; i++) f.step(TICK);
    expect(f.diving).toBe(false);
    expect(f.phase).toBe('flight');
    expect(f.vy).toBeGreaterThan(0);
  });
  it('a tap just before landing is a breakfall that skids farther', () => {
    const f = fly(g => { g.followsLeft = 0; g.springs = 5; g.y = 30; g.vx = 500; g.vy = -100; });
    f.tap();
    expect(f.rolled).toBe(true);
  });
});

describe('cast bodies', () => {
  it('a light passer-by launches faster than a heavy one, and the replay needs the right cast', () => {
    const speed = (cast: number) => { const f = new Flight(); f.cast = cast; f.start(); f.angle = 40; f.tap(); f.power = .8; f.tap(); return f.vx; };
    expect(speed(5)).toBeGreaterThan(speed(0));
    expect(speed(0)).toBeGreaterThan(speed(2));
    expect(replay([0, 60, 140], 30, undefined, [], 6)).toBeNull();
  });
});

describe('landing description', async () => {
  const { CITIES, destination, distanceKm, headingTo, startById, whereIs } = await import('../../src/geo.ts');
  it('says how far and which way when the nearest landmark is far off', () => {
    const o = startById('osakajo')!;
    const tokyo = CITIES.find(c => c.id === 'tokyo')!;
    const p = destination(o, headingTo(o, tokyo), 56.8);
    expect(whereIs(p).names[1]).toBe('奈良の東31km');
    expect(Math.round(distanceKm(p, tokyo))).toBe(347);
  });
  it('says "near" only within 8 km, and names the landmark itself within 3 km', () => {
    expect(whereIs(destination(startById('tokyo')!, 5, 28)).names[1]).toBe('横浜駅付近');
    expect(whereIs(startById('tokyo')!).at).toBe(true);
  });
});

describe('holding the charge too long', () => {
  it('the passer-by notices and the kick fires by itself, weaker; the replay agrees', () => {
    const f = new Flight();
    const taps: number[] = [];
    let tick = 0;
    const tap = () => { taps.push(tick); f.tap(); };
    tap();
    for (; tick < 9000 && f.phase !== 'result'; ) {
      if (f.phase === 'angle' && tick === 20) tap();
      f.step(TICK); tick++;
    }
    expect(taps.length).toBe(2);
    expect(f.noticed).toBe(true);
    expect(f.superKick).toBe(false);
    expect(replay(taps, 30)!.distance).toBe(f.x / 100);
  });
});

describe('rankings and friends', () => {
  it('ranks farthest, most kicks and most kicked, for everyone or just friends', () => {
    const s = new Store(':memory:');
    const [a, b, c] = ['aaaaaaaaaaaaaaaa', 'bbbbbbbbbbbbbbbb', 'cccccccccccccccc'].map((k, i) => s.login('guest', k, ['Aki', 'Ben', 'Chie'][i], null).user);
    const run = (u: string, d: number, victim: string | null = null) => s.addRun(u, { distance: d, chains: 0, coins: 0, victimId: victim, mode: 'solo', start: 'tokyo', heading: 5 });
    run(a.id, 30, b.id); run(a.id, 12, b.id); run(b.id, 40); run(c.id, 50, b.id);
    expect(s.rank('distance', 'all', 'today', a.id).rows.map(r => [r.name, r.value])).toEqual([['Chie', 50], ['Ben', 40], ['Aki', 30]]);
    expect(s.rank('kicks', 'all', 'today', null).rows[0]).toMatchObject({ name: 'Aki', value: 2, place: 1 });
    expect(s.rank('kicked', 'all', 'week', null).rows[0]).toMatchObject({ name: 'Ben', value: 3 });
    expect(s.rank('distance', 'friends', 'today', a.id).rows.map(r => r.name)).toEqual(['Aki']);
    expect(s.befriend(a.id, b.id)).toBe(true);
    expect(s.rank('distance', 'friends', 'today', a.id).rows.map(r => r.name)).toEqual(['Ben', 'Aki']);
    expect(s.rank('distance', 'friends', 'today', b.id).mine).toMatchObject({ name: 'Ben', place: 1 });
    expect(s.befriend(a.id, a.id)).toBe(false);
    expect(s.mostKicked()).toMatchObject({ name: 'Ben' });
  });
});

describe('review fixes', () => {
  it('only state-changing taps are logged, so heavy tapping still replays', () => {
    const f = new Flight();
    const taps: number[] = [];
    let tick = 0;
    const tap = () => { if (f.tap()) taps.push(tick); };
    tap();
    for (; tick < 9000 && f.phase !== 'result'; ) {
      if (f.phase === 'angle' && tick === 40) tap();
      else if (f.phase === 'power' && tick === 120) tap();
      else if (tick % 15 === 0) tap();
      f.step(TICK); tick++;
    }
    expect(taps.length).toBeLessThanOrEqual(24);
    expect(replay(taps, 30)!.distance).toBe(f.x / 100);
  });
  it('a forged no-op tap in the log is rejected', () => {
    expect(replay([0, 40, 120, 121], 30)).toBeNull();
  });
  it('the server picks the next passer-by and moves it on', () => {
    const s = new Store(':memory:');
    const u = s.login('guest', 'dddddddddddddddd', 'Dai', null).user;
    expect(s.nextCast(u.id)).toBe(0);
    s.advanceCast(u.id);
    expect(s.nextCast(u.id)).toBe(1);
  });
});

describe('reasons to come back', () => {
  const run = (over: Partial<Replay> = {}): Replay => ({ distance: 10, chains: 0, superKick: false, best: 'kick', ticks: 600, bonus: 0, godAngle: false, springs: 0, perfects: 0, ...over });

  it('the first round of each day moves the streak, and the seventh day gives the gift pair', () => {
    const s = new Store(':memory:');
    const a = s.login('guest', 'a'.repeat(16), 'Aki', null).user;
    const day = (n: number) => new Date(Date.UTC(2026, 10, n)).toISOString().slice(0, 10);
    expect(s.reward(a.id, run(), [], day(1))).toMatchObject({ first: true, streak: 1, gift: null });
    expect(s.reward(a.id, run(), [], day(1))).toMatchObject({ first: false, streak: 1 });
    for (let n = 2; n <= 6; n++) s.reward(a.id, run(), [], day(n));
    expect(s.reward(a.id, run(), [], day(7))).toMatchObject({ streak: 7, gift: STREAK_SHOE });
    expect(owns(s.user(a.id)!.owned, STREAK_SHOE)).toBe(true);
    // A missed day starts over.
    expect(s.reward(a.id, run(), [], day(9)).streak).toBe(1);
    expect(s.streakNow(s.user(a.id)!, day(11))).toBe(0);
  });

  it('each mission pays once a day, with a bonus for all three', () => {
    const s = new Store(':memory:');
    const a = s.login('guest', 'a'.repeat(16), 'Aki', null).user;
    const day = '2026-11-29';
    const all = run({ distance: 500, chains: 9, superKick: true, best: 'godlike', bonus: 3, springs: 5, perfects: 5 });
    expect(missionsFor(day)).toHaveLength(3);
    expect(missionsFor(day).map(m => m.names[0])).toEqual(missionsFor(day).map(m => m.names[0]));
    expect(s.reward(a.id, run(), [], day).missions).toEqual([]);
    const swept = s.reward(a.id, all, [], day);
    expect(swept.missions).toEqual([0, 1, 2]);
    expect(swept.extra).toBe(3 * MISSION_COINS + MISSION_SWEEP);
    expect(s.reward(a.id, all, [], day).extra).toBe(0);
    expect(s.reward(a.id, all, [], '2026-11-30').missions).toEqual([0, 1, 2]);
  });

  it('collection entries pay once, and a full row pays extra', () => {
    const s = new Store(':memory:');
    const a = s.login('guest', 'a'.repeat(16), 'Aki', null).user;
    expect(claims('paddy', ['ufo', 'ufo', 'dragon'], 3)).toEqual(['L:paddy:3', 'S:ufo']);
    expect(claims('street', null, 3)).toEqual([]);
    expect(s.reward(a.id, run(), claims('paddy', ['ufo'], 3), '2026-11-29').finds).toEqual(['L:paddy:3', 'S:ufo']);
    expect(s.reward(a.id, run(), claims('paddy', ['ufo'], 3), '2026-11-29').finds).toEqual([]);
    let last = { rows: 0 };
    for (const z of FIND_ZONES) last = s.reward(a.id, run(), claims(z, [], 3), '2026-11-29');
    expect(last.rows).toBe(1);
    expect(s.finds(a.id)).toHaveLength(7);
  });

  it('shoes change the kick the judges replay', () => {
    expect(mods({ wear: 2 }).spring).toBe(1);
    expect(coinsFor(run({ distance: 100 }), 5)).toBe(112);
    const f = new Flight();
    f.mods = mods({ wear: 3 });
    f.tap(); f.aim(32); f.tap();
    while (f.power < 0.85) f.step(TICK);
    f.tap();
    expect(f.superKick).toBe(true);
  });
});
