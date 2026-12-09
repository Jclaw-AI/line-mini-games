import type { WebSocket } from 'ws';
import { Flight, TICK } from '../src/flight.ts';
import type { Trap } from '../src/flight.ts';
import { coinsFor, mods, RACE_BONUS, verify } from './rules.ts';
import type { Store, User } from './store.ts';

/** Public rooms: up to four players, matched automatically, no codes. */
export const MAX_ROOM = 4;
export const COUNTDOWN_MS = 6000;
/** A race ends this long after the start even if someone never lands. */
export const LIVE_MS = 40_000;
/** Alone in a room this long, a practice scarecrow joins so the race still happens. */
export const BOT_AFTER_MS = 15_000;
const BOT_NAME = 'カカシ先輩';
const isBot = (id: string) => id.startsWith('bot:');
/** Sends nowhere: the bot has no socket. */
const NO_SOCKET = { readyState: 3, OPEN: 1, send() {}, close() {} } as unknown as WebSocket;

type Phase = 'lobby' | 'countdown' | 'live' | 'done';
interface Player {
  ws: WebSocket;
  user: User;
  trap: Trap['kind'] | null;
  /** Traps from the other players, fixed at the start. */
  traps: Trap[];
  result?: { distance: number; chains: number } | null;
  lastPos: number;
}
interface Room { id: number; phase: Phase; players: Map<string, Player>; startAt: number; timer?: NodeJS.Timeout; botTimer?: NodeJS.Timeout; botRun?: NodeJS.Timeout }

const send = (ws: WebSocket, msg: unknown) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg)); };
const num = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0;

/** Deterministic trap spots for a room, so every client sees the same placement. */
function trapSpot(roomId: number, slot: number, kind: Trap['kind']): { x: number; y: number } {
  let h = (roomId * 2654435761 + slot * 40503) >>> 0;
  const r = () => { h = (h * 1103515245 + 12345) >>> 0; return h / 2 ** 32; };
  return kind === 'crow' ? { x: Math.round(900 + r() * 3200), y: Math.round(170 + r() * 220) } : { x: Math.round(1200 + r() * 3300), y: 30 };
}

export class Races {
  private rooms: Room[] = [];
  private seq = 1;
  private byUser = new Map<string, Room>();
  /** @param lastRun when each player's last round (solo or race) was accepted, for the real-time check. */
  private readonly store: Store;
  private readonly lastRun: Map<string, number>;

  constructor(store: Store, lastRun: Map<string, number>) {
    this.store = store;
    this.lastRun = lastRun;
  }

  join(ws: WebSocket, user: User): void {
    this.leave(user.id);
    const now = Date.now();
    // Join a room that is still waiting, or counting down with time left to lay a trap.
    let room = this.rooms.find(r => r.players.size < MAX_ROOM && (r.phase === 'lobby' || (r.phase === 'countdown' && r.startAt - now > 1500)));
    if (!room) {
      room = { id: this.seq++, phase: 'lobby', players: new Map(), startAt: 0 };
      this.rooms.push(room);
    }
    room.players.set(user.id, { ws, user, trap: null, traps: [], lastPos: 0 });
    this.byUser.set(user.id, room);
    clearTimeout(room.botTimer);
    if (room.phase === 'lobby' && room.players.size === 1) room.botTimer = setTimeout(() => this.addBot(room), BOT_AFTER_MS);
    if (room.phase === 'lobby' && room.players.size >= 2) {
      room.phase = 'countdown';
      room.startAt = Date.now() + COUNTDOWN_MS;
      room.timer = setTimeout(() => this.start(room), COUNTDOWN_MS);
    }
    this.broadcastRoom(room);
  }

  /** Remove a player; with `ws`, only if that is still their current socket. */
  leave(userId: string, ws?: WebSocket): void {
    const room = this.byUser.get(userId);
    if (!room) return;
    const me = room.players.get(userId);
    if (ws && me && me.ws !== ws) return;
    this.byUser.delete(userId);
    // Someone who already landed keeps their place and bonus even if they leave before the others.
    if (room.phase === 'live' && me && me.result !== undefined) { this.maybeFinish(room); return; }
    room.players.delete(userId);
    // Only the scarecrow left: close the room.
    if ([...room.players.keys()].every(isBot)) {
      clearTimeout(room.timer); clearTimeout(room.botTimer); clearInterval(room.botRun);
      room.players.clear();
      this.rooms = this.rooms.filter(r => r !== room);
      return;
    }
    if (room.players.size === 0) {
      clearTimeout(room.timer);
      this.rooms = this.rooms.filter(r => r !== room);
      return;
    }
    if (room.phase === 'countdown' && room.players.size < 2) {
      clearTimeout(room.timer);
      room.phase = 'lobby';
      room.startAt = 0;
    }
    if (room.phase === 'live') this.maybeFinish(room);
    else this.broadcastRoom(room);
  }

  message(userId: string, msg: Record<string, unknown>, ws?: WebSocket): void {
    const room = this.byUser.get(userId);
    const me = room?.players.get(userId);
    if (!room || !me || (ws && me.ws !== ws)) return;
    switch (msg.t) {
      case 'trap':
        if (room.phase === 'countdown' && !me.trap && (msg.kind === 'crow' || msg.kind === 'vending')) {
          me.trap = msg.kind;
          this.broadcastRoom(room);
        }
        break;
      case 'pos': {
        const now = Date.now();
        if (room.phase !== 'live' || now - me.lastPos < 50) return;
        me.lastPos = now;
        const pos = { t: 'peer', id: userId, x: num(msg.x, 0, 20000), y: num(msg.y, 0, 5000), r: num(msg.r, -10, 10), ph: typeof msg.ph === 'string' ? msg.ph.slice(0, 8) : '' };
        for (const [id, p] of room.players) if (id !== userId) send(p.ws, pos);
        break;
      }
      case 'done': {
        if (room.phase !== 'live' || me.result !== undefined) return;
        const now = Date.now();
        // The race clock starts at startAt, so that is the floor for the real-time check.
        const r = verify(msg.taps, msg.angle, mods(me.user), me.traps, now - Math.max(room.startAt, this.lastRun.get(userId) ?? 0));
        me.result = r ? { distance: r.distance, chains: r.chains } : null;
        if (r) {
          this.lastRun.set(userId, now);
          this.store.addRun(userId, { distance: r.distance, chains: r.chains, coins: coinsFor(r, me.user.wear), victimId: null, mode: 'race', start: 'tokyo', heading: 5 });
        }
        this.maybeFinish(room);
        break;
      }
    }
  }

  /** A practice opponent for a lonely room. It lays a trap and really flies, on the server. */
  private addBot(room: Room): void {
    if (room.phase !== 'lobby' || room.players.size !== 1) return;
    const id = `bot:${room.id}`;
    const user = { id, provider: 'bot', name: BOT_NAME, picture: null, coins: 0, best: 0, owned: 1, wear: 0, streak: 0, last_day: null, m_day: null, m_done: 0 } as User;
    room.players.set(id, { ws: NO_SOCKET, user, trap: room.id % 2 ? 'crow' : 'vending', traps: [], lastPos: 0 });
    room.phase = 'countdown';
    room.startAt = Date.now() + COUNTDOWN_MS;
    room.timer = setTimeout(() => this.start(room), COUNTDOWN_MS);
    this.broadcastRoom(room);
  }

  /** Fly the scarecrow in real time and report its position like a player would. */
  private runBot(room: Room, bot: Player): void {
    const f = new Flight();
    f.traps = bot.traps;
    let h = room.id * 7919;
    const r = () => { h = (h * 1103515245 + 12345) >>> 0; return h / 2 ** 32; };
    f.tap();
    f.aim(32 + r() * 20);
    const press = 60 + Math.floor(r() * 120), release = press + 60 + Math.floor(r() * 70);
    let tick = 0;
    room.botRun = setInterval(() => {
      for (let i = 0; i < 6 && f.phase !== 'result'; i++, tick++) {
        if (tick === press || tick === release) f.tap();
        if (f.phase === 'flight' && !f.followed && f.just && r() < .5) f.tap();
        f.step(TICK);
      }
      const pos = { t: 'peer', id: bot.user.id, x: f.x, y: f.y, r: f.rot, ph: f.phase };
      for (const [pid, p] of room.players) if (pid !== bot.user.id) send(p.ws, pos);
      if (f.phase === 'result' || room.phase !== 'live') {
        clearInterval(room.botRun);
        if (room.phase === 'live' && bot.result === undefined) {
          bot.result = { distance: f.x / 100, chains: f.chains };
          this.maybeFinish(room);
        }
      }
    }, 50);
  }

  private start(room: Room): void {
    if (room.phase !== 'countdown') return;
    // Upgrades may have been bought since joining; replay with the levels the player has now.
    for (const p of room.players.values()) if (!isBot(p.user.id)) p.user = this.store.user(p.user.id) ?? p.user;
    room.phase = 'live';
    room.startAt = Date.now();
    const all: { by: string; trap: Trap }[] = [];
    let slot = 0;
    for (const p of room.players.values()) {
      if (p.trap) all.push({ by: p.user.id, trap: { kind: p.trap, ...trapSpot(room.id, slot, p.trap), owner: p.user.name } });
      slot++;
    }
    const players = this.roster(room);
    for (const p of room.players.values()) {
      // Your own trap only lands in the other players' streets.
      p.traps = all.filter(t => t.by !== p.user.id).map(t => t.trap);
      send(p.ws, { t: 'start', room: room.id, traps: p.traps, players });
    }
    room.timer = setTimeout(() => this.finish(room), LIVE_MS);
    for (const p of room.players.values()) if (isBot(p.user.id)) this.runBot(room, p);
  }

  private maybeFinish(room: Room): void {
    if (room.phase === 'live' && [...room.players.values()].every(p => p.result !== undefined)) this.finish(room);
  }

  private finish(room: Room): void {
    if (room.phase === 'done') return;
    clearTimeout(room.timer);
    clearInterval(room.botRun);
    room.phase = 'done';
    const rows = [...room.players.values()]
      .map(p => ({ id: p.user.id, name: p.user.name, picture: p.user.picture, distance: p.result?.distance ?? null }))
      .sort((a, b) => (b.distance ?? -1) - (a.distance ?? -1));
    const finished = rows.filter(r => r.distance !== null).length;
    const results = rows.map((r, i) => {
      const bonus = finished >= 2 && r.distance !== null && !isBot(r.id) ? RACE_BONUS[i] ?? 0 : 0;
      if (bonus) this.store.addCoins(r.id, bonus);
      return { ...r, place: i + 1, bonus };
    });
    for (const p of room.players.values()) {
      send(p.ws, { t: 'result', rows: results, user: isBot(p.user.id) ? null : this.store.user(p.user.id) });
      this.byUser.delete(p.user.id);
    }
    this.rooms = this.rooms.filter(r => r !== room);
  }

  private roster(room: Room) {
    return [...room.players.values()].map(p => ({ id: p.user.id, name: p.user.name, picture: p.user.picture, trap: p.trap }));
  }

  private broadcastRoom(room: Room): void {
    const msg = { t: 'room', room: room.id, phase: room.phase, max: MAX_ROOM, startIn: room.phase === 'countdown' ? Math.max(0, room.startAt - Date.now()) : null, players: this.roster(room) };
    for (const p of room.players.values()) send(p.ws, msg);
  }
}
