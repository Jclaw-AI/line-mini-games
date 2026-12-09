export const GRAVITY = 650;

// Compressed southbound rail route, retaining the relative spacing of the stops.
export const STEPS: { x: number; names: [string, string, string] }[] = [
  { x: 0, names: ['Tokyo', '東京', '东京'] },
  { x: 620, names: ['Shimbashi', '新橋', '新桥'] },
  { x: 1450, names: ['Tamachi', '田町', '田町'] },
  { x: 2170, names: ['Shinagawa', '品川', '品川'] },
  { x: 2940, names: ['Oimachi', '大井町', '大井町'] },
  { x: 3650, names: ['Omori', '大森', '大森'] },
  { x: 4610, names: ['Kamata', '蒲田', '蒲田'] },
];

export function meters(x: number): number {
  return x / 100;
}

export type Phase = 'title' | 'angle' | 'power' | 'flight' | 'skid' | 'dizzy' | 'result';
export type Kind = 'awning' | 'balloon' | 'firework' | 'crow' | 'vending' | 'person' | 'manhole' | 'koinobori' | 'torii';
export interface Prop {
  x: number;
  /** Altitude of the contact center above the standing anchor. */
  y: number;
  kind: Kind;
  used: boolean;
  variant: number;
  /** Display name of the race player who laid this trap. */
  owner?: string;
}

/**
 * Bodies of the six passers-by. Weight changes the flight: light ones launch faster, heavy ones
 * shrug off crows and knock chains harder. Height catches the carp-streamer wind.
 */
export const CAST_STATS: readonly { height: number; weight: number }[] = [
  { height: 172, weight: 70 }, { height: 165, weight: 78 }, { height: 181, weight: 142 },
  { height: 158, weight: 52 }, { height: 176, weight: 64 }, { height: 168, weight: 47 },
];

/** Shop upgrades. The server owns the levels; the client only mirrors them. */
export interface Mods {
  /** Sneaker level: each step adds 5% launch speed. */
  shoe: number;
  /** Air level: each step adds one more follow-up kick. */
  air: number;
  /** Aero level: crows brake less and the skid runs longer. */
  aero: number;
  /** Extra timed bounces (spring boots). */
  spring?: number;
  /** Wider Super Kick window (safety boots). */
  sweet?: number;
}
export const NO_MODS: Mods = { shoe: 0, air: 0, aero: 0 };
export type Trap = { kind: 'crow' | 'vending'; x: number; y: number; owner?: string };

type FlightEvent = { kind: string; x: number; y: number };

const ROUTE: ReadonlyArray<readonly [Kind, number, number, number?]> = [
  ['person', 250, 22, 1],
  ['awning', 390, 130],
  ['balloon', 690, 260],
  ['crow', 1160, 185],
  ['person', 1380, 22, 2],
  ['person', 1550, 22, 3],
  ['person', 1720, 22, 4],
  ['vending', 1930, 30],
  ['balloon', 2290, 315, 1],
  ['crow', 2850, 390, 1],
  ['firework', 3550, 455],
  ['person', 3980, 22, 5],
  ['person', 4160, 22, 0],
  ['firework', 4840, 200, 1],
  ['vending', 5380, 30, 1],
  // Contraptions: manhole trampolines, carp streamers that carry you, torii gates that bless you with coins.
  ['manhole', 820, 6],
  ['torii', 1080, 70],
  ['koinobori', 1500, 230],
  ['manhole', 2600, 6, 1],
  ['torii', 2960, 70, 1],
  ['koinobori', 3300, 300, 1],
];

// Half extents in feet-anchor space (not the full visual sprite bounds).
const CONTACT: Record<Kind, readonly [number, number]> = {
  awning: [46, 24], balloon: [29, 32], firework: [48, 65],
  crow: [34, 30], vending: [33, 48], person: [28, 34],
  manhole: [40, 14], koinobori: [52, 24], torii: [30, 70],
};
const MAX_STEP = 1 / 120;
/** Seconds of charging before the passer-by notices and the kick fires by itself. */
export const NOTICE_TIME = 3;
const MAX_FLIGHT = 24;
/** Timed bounces per flight; each one springs a little lower than the last. */
export const MAX_SPRINGS = 5;
/** Tap this long before touching down to bounce; inside PERFECT_WINDOW it is a perfect one. */
export const SPRING_WINDOW = 0.26;
export const PERFECT_WINDOW = 0.11;
const SKID_DRAG = 1050;
const DIZZY_TIME = 1.25;
const TWO_PI = 2 * Math.PI;
const EPS = 1e-9;

export function clampAngle(n: number): number {
  return Number.isFinite(n) ? Math.round(Math.max(15, Math.min(75, n)) * 10) / 10 : 30;
}

function clampLevel(n: number, max: number): number {
  return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.floor(n))) : 0;
}

/** Integer hash, so the far route is identical in every JavaScript engine. */
function mix(i: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

// Past the hand-placed street the route goes on for 420 km: people and manholes to bounce off,
// and things in the air, so every landing has a chance of meeting something.
const FAR_GROUND: readonly Kind[] = ['person', 'person', 'manhole', 'person', 'person', 'person', 'manhole'];
const FAR_AIR: readonly Kind[] = ['balloon', 'crow', 'koinobori', 'firework', 'balloon', 'torii'];
const FAR: ReadonlyArray<readonly [Kind, number, number, number]> = (() => {
  const out: [Kind, number, number, number][] = [];
  for (let i = 0, x = 5700; x < 42000; i++) {
    const kind = FAR_GROUND[i % FAR_GROUND.length];
    out.push([kind, Math.round(x), kind === 'manhole' ? 6 : kind === 'vending' ? 30 : 22, i % 6]);
    x += 300 + Math.round(mix(i) * 160);
  }
  for (let i = 0, x = 6100; x < 42000; i++) {
    const kind = FAR_AIR[i % FAR_AIR.length];
    out.push([kind, Math.round(x), kind === 'torii' ? 70 : 170 + Math.round(mix(i + 500) * 260), i % 2]);
    x += 700 + Math.round(mix(i + 900) * 500);
  }
  return out;
})();

function route(): Prop[] {
  return ROUTE.concat(FAR).map(([kind, x, y, variant = 0]) => ({ kind, x, y, used: false, variant }));
}

function triangle(time: number, riseTime: number): number {
  return 1 - Math.abs((time / riseTime % 2) - 1);
}

/**
 * The charge: it rushes up and then hovers near the top, so the sweet spot is a window a thumb
 * can hit (about 0.2 s either side of the peak) rather than an instant. Peaks at 0.85 s, then sinks.
 */
function charge(time: number): number {
  return 1 - (1 - triangle(time, 0.85)) ** 1.6;
}
/** The leg's swing from the wind-up to the rear: the hit freeze starts with it. */
export const SWING = 0.1;

// First intersection of the short movement segment with an axis-aligned contact box.
function contactFraction(prop: Prop, x: number, y: number, dx: number, dy: number): number {
  const [w, h] = CONTACT[prop.kind];
  let enter = 0;
  let exit = 1;
  for (const [delta, movement, half] of [[prop.x - x, dx, w], [prop.y - y, dy, h]]) {
    if (Math.abs(movement) < EPS) {
      if (Math.abs(delta) > half) return Infinity;
    } else {
      const a = (delta - half) / movement;
      const b = (delta + half) / movement;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
      if (enter > exit) return Infinity;
    }
  }
  return enter;
}

export class Flight {
  phase: Phase = 'title';
  /** Simulation seconds in the current phase; does not advance during hit-stop. */
  time = 0;
  /** Total real elapsed seconds, including hit-stop, across rounds. */
  clock = 0;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  /** Forward tumble in radians, with 0 the neutral facing pose. */
  rot = 0;
  angle = 30;
  /** Angle a new round starts at; the client keeps the player's last aim here. */
  aimDefault = 30;
  /** Normalized launch power, from 0 to 1. */
  power = 0;
  superKick = false;
  /** Follow-up kicks still available this flight. */
  followsLeft = 1;
  mods: Mods = NO_MODS;
  /** Extra props for the next round (race traps). */
  traps: Trap[] = [];
  /** Which passer-by (0-5) is being kicked; set before the round starts. */
  cast = 0;
  /** Best kick grade this round: kick < follow < butt < just < super < godlike. */
  topHit = 'kick';
  /** Torii gates passed this round; each pays bonus coins. */
  bonus = 0;
  /** Hidden moves: a hip-drop dive (bounces on landing) and a breakfall roll (longer skid). */
  /** Timed bounces used, and whether one is armed for the coming touchdown (2 = perfect). */
  springs = 0;
  perfects = 0;
  armed = 0;
  /** Untimed skips along the ground so far. */
  skips = 0;
  diving = false;
  dived = false;
  rolled = false;
  /** Secret: exactly 45° at nearly full power. */
  godAngle = false;
  /** The passer-by turned round because the charge was held too long. */
  noticed = false;
  hitStop = 0;
  slowMo = 0;
  round = 0;
  chains = 0;
  props = route();
  /** Drain with splice(0) after handling input and stepping. */
  events: FlightEvent[] = [];

  private get body(): { height: number; weight: number } {
    return CAST_STATS[((Math.trunc(this.cast) % 6) + 6) % 6];
  }

  get followed(): boolean {
    return this.followsLeft <= 0;
  }

  get just(): boolean {
    return this.phase === 'flight' && Math.abs(this.vy) <= 0.10 * GRAVITY;
  }

  get rear(): boolean {
    return this.phase === 'flight' && Math.cos(this.rot) <= -0.68;
  }

  /** Seconds until the ground on the current arc. */
  get fall(): number {
    return (this.vy + Math.sqrt(this.vy ** 2 + 2 * GRAVITY * this.y)) / GRAVITY;
  }

  /** Coming down with a timed bounce still on offer. */
  get canSpring(): boolean {
    return this.phase === 'flight' && this.followed && this.vy < 0 && this.vx > 120 && !this.armed && !this.diving && this.springs < MAX_SPRINGS + clampLevel(this.mods.spring ?? 0, 2);
  }

  get ring(): number {
    return this.phase === 'flight' ? 1 + Math.abs(this.vy) / GRAVITY : 1;
  }

  start(): void {
    if (this.phase === 'result') this.round = (this.round + 1) % 6;
    this.x = this.y = this.vx = this.vy = this.rot = 0;
    this.angle = clampAngle(this.aimDefault);
    this.power = 0;
    this.superKick = false;
    this.topHit = 'kick';
    this.bonus = 0;
    this.diving = this.dived = this.rolled = this.godAngle = this.noticed = false;
    this.followsLeft = 1 + clampLevel(this.mods.air, 2);
    this.hitStop = this.slowMo = this.chains = 0;
    this.springs = this.perfects = this.armed = this.skips = 0;
    this.props = route().concat(this.traps.map(t => ({ kind: t.kind, x: t.x, y: t.y, used: false, variant: 1, owner: t.owner })));
    this.events.length = 0;
    this.enter('angle');
  }

  /** Returns whether the tap changed anything; only those taps go in the replay log. */
  tap(): boolean {
    switch (this.phase) {
      case 'title':
      case 'result':
        this.start();
        return true;
      case 'angle':
        this.enter('power');
        return true;
      case 'power':
        this.kick();
        return true;
      case 'flight': {
        if (this.hitStop > EPS) return false;
        if (this.followsLeft <= 0 || this.vx <= 0) return this.secret();
        const just = this.just;
        const rear = this.rear;
        // Only the first follow-up lands with full force; extra ones (rocket geta) are half as strong.
        const extra = this.followsLeft < 1 + clampLevel(this.mods.air, 2);
        this.followsLeft -= 1;
        const boost = (rear ? 1.3 : 1) * (extra ? 0.5 : 1);
        this.vx = Math.max(this.vx, 340) + (just ? 310 : 210) * boost;
        this.vy = Math.max(0, this.vy) * 0.25 + (just ? 605 : 360) * boost;
        this.impact(just && rear ? 0.085 : 0.045, just ? 0.16 : 0);
        this.emit(just && rear ? 'godlike' : just ? 'just' : rear ? 'butt' : 'follow');
        return true;
      }
      default:
        return false;
    }
  }

  step(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.clock += dt;
    let remaining = dt;
    while (remaining > EPS) {
      if (this.hitStop > 0) {
        const paused = Math.min(this.hitStop, remaining);
        this.hitStop = this.hitStop - paused > EPS ? this.hitStop - paused : 0;
        remaining -= paused;
        continue;
      }
      const slowed = this.slowMo > 0;
      const rate = slowed ? 0.4 : 1;
      const budget = slowed ? Math.min(remaining, this.slowMo) : remaining;
      const simulated = this.advance(budget * rate);
      const elapsed = simulated / rate;
      if (slowed) {
        this.slowMo = this.slowMo - elapsed > EPS ? this.slowMo - elapsed : 0;
      }
      remaining -= elapsed;
    }
  }

  /** The kick itself: launch speed from power, angle, upgrades and the passer-by's weight. */
  private kick(): void {
    const sweet = clampLevel(this.mods.sweet ?? 0, 1);
    this.superKick = !this.noticed && this.angle >= 35 - 5 * sweet && this.angle <= 50 + 5 * sweet && this.power > 0.9 - 0.1 * sweet;
    this.godAngle = !this.noticed && Math.abs(this.angle - 45) <= 0.5 && this.power > 0.95;
    const radians = this.angle * Math.PI / 180;
    const speed = (300 + 650 * this.power) * (this.superKick ? 1.1 : 1) * (this.godAngle ? 1.05 : 1) * (1 + 0.05 * clampLevel(this.mods.shoe, 5)) * (70 / this.body.weight) ** 0.25;
    this.vx = Math.cos(radians) * speed;
    this.vy = Math.sin(radians) * speed;
    this.rot = -0.25;
    this.enter('flight');
    // Every kick lands with a freeze that grows with power; a super kick also slows time.
    if (this.superKick) this.impact(SWING + 0.10, 0.30);
    // Long enough to see the leg connect: 60 ms for a tap, up to 140 ms at full power.
    // Long enough to read the gag frame: the rear caved in, the eyes out on stalks.
    else this.impact(SWING + 0.16 + 0.10 * this.power);
    this.emit(this.superKick ? 'super' : 'kick');
    if (this.godAngle) this.emit('godangle');
  }

  /** Set the kick angle while aiming or charging. Kept to a tenth of a degree so the log replays exactly. */
  aim(degrees: number): void {
    if (this.phase === 'angle' || this.phase === 'power') this.angle = clampAngle(degrees);
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.time = 0;
  }

  private emit(kind: string, x = this.x, y = this.y): void {
    if ((RANK[kind] ?? -1) > RANK[this.topHit]) this.topHit = kind;
    this.events.push({ kind, x, y });
  }

  private impact(stop: number, slow = 0): void {
    this.hitStop = Math.max(this.hitStop, stop);
    this.slowMo = Math.max(this.slowMo, slow);
  }

  private advance(dt: number): number {
    switch (this.phase) {
      case 'angle':
        this.time += dt;
        // The player sets the angle directly (drag or arrow keys); it doesn't swing.
        return dt;
      case 'power': {
        // Holding too long: the passer-by turns round, and the kick goes off flustered at 70%.
        const left = NOTICE_TIME - this.time;
        if (left <= dt) {
          this.time = NOTICE_TIME;
          this.power = charge(this.time) * 0.7;
          this.noticed = true;
          this.emit('noticed');
          this.kick();
          return Math.max(0, left);
        }
        this.time += dt;
        this.power = charge(this.time);
        return dt;
      }
      case 'flight':
        return this.fly(dt);
      case 'skid': {
        const drag = SKID_DRAG * (1 - 0.08 * clampLevel(this.mods.aero, 3)) * (this.rolled ? 0.55 : 1);
        const duration = Math.max(0.34 - this.time, this.vx / drag);
        const elapsed = Math.min(dt, duration);
        const moving = Math.min(elapsed, this.vx / drag);
        this.x += this.vx * moving - 0.5 * drag * moving ** 2;
        this.vx = Math.max(0, this.vx - drag * moving);
        this.time += elapsed;
        if (elapsed >= duration - EPS) {
          this.vx = 0;
          this.enter('dizzy');
          this.emit('dizzy');
        }
        return elapsed;
      }
      case 'dizzy': {
        const elapsed = Math.min(dt, Math.max(0, DIZZY_TIME - this.time));
        this.time += elapsed;
        if (this.time >= DIZZY_TIME - EPS) {
          this.enter('result');
          this.emit('result');
        }
        return elapsed;
      }
      default:
        this.time += dt;
        return dt;
    }
  }

  private fly(dt: number): number {
    const toGround = (this.vy + Math.sqrt(this.vy ** 2 + 2 * GRAVITY * this.y)) / GRAVITY;
    const toEnd = Math.max(0, MAX_FLIGHT - this.time);
    const slice = Math.min(dt, MAX_STEP, toGround, toEnd);
    const dx = this.vx * slice;
    const dy = this.vy * slice - 0.5 * GRAVITY * slice ** 2;
    let contact: Prop | undefined;
    let fraction = Infinity;
    for (const prop of this.props) {
      if (prop.used) continue;
      const entry = contactFraction(prop, this.x, this.y, dx, dy);
      if (entry < fraction) {
        fraction = entry;
        contact = prop;
      }
    }

    const elapsed = contact ? slice * fraction : slice;
    this.time += elapsed;
    this.x += this.vx * elapsed;
    this.y = Math.max(0, this.y + this.vy * elapsed - 0.5 * GRAVITY * elapsed ** 2);
    this.vy -= GRAVITY * elapsed;
    this.rot = (this.rot + 2.8 * elapsed) % TWO_PI;
    if (contact && this.time < MAX_FLIGHT - EPS) {
      this.collide(contact);
    } else if (slice >= toGround - EPS || slice >= toEnd - EPS) {
      this.land();
    }
    return elapsed;
  }

  private collide(prop: Prop): void {
    prop.used = true;
    this.armed = 0;
    this.emit(prop.kind, prop.x, prop.y);
    switch (prop.kind) {
      case 'awning':
        this.vx *= 0.87;
        this.vy = Math.max(420, this.vy);
        this.impact(0.045);
        break;
      case 'balloon':
        this.vy = Math.max(285, this.vy + 190);
        break;
      case 'firework':
        this.vx = Math.min(1450, this.vx + 280);
        this.vy = Math.max(650, this.vy + 290);
        this.impact(0.065, 0.12);
        break;
      case 'crow':
        // Heavy bodies barely notice a crow.
        this.vx *= Math.min(0.95, 0.62 + 0.08 * clampLevel(this.mods.aero, 3) + Math.max(0, this.body.weight - 70) / 300);
        this.vy -= 90;
        break;
      case 'vending':
        this.vx = 0;
        this.vy = Math.min(0, this.vy);
        this.impact(0.085);
        break;
      case 'manhole':
        this.vy = Math.max(560, Math.abs(this.vy) * 0.9 + 200);
        this.vx *= 1.02;
        this.impact(0.04);
        break;
      case 'koinobori':
        this.vx += 160 * this.body.height / 170;
        this.vy = Math.max(this.vy, 180);
        this.impact(0.02, 0.08);
        break;
      case 'torii':
        this.bonus += 1;
        break;
      case 'person':
        this.chains += 1;
        this.vx *= 0.96;
        this.vy = Math.max(205, this.vy + 95) * (this.body.weight > 100 ? 1.25 : 1);
        this.impact(0.025);
        break;
    }
  }

  /** Taps after the follow-ups are spent: a hip-drop when high, a breakfall roll just before landing. */
  private secret(): boolean {
    // Tapped just before touching down: the landing becomes a bounce.
    if (this.canSpring && this.fall <= SPRING_WINDOW) {
      this.armed = this.fall <= PERFECT_WINDOW ? 2 : 1;
      this.emit('armed');
      return true;
    }
    // One hip-drop per flight; otherwise every rebound would allow another.
    if (!this.dived && this.y > 80) {
      this.diving = this.dived = true;
      this.vy = Math.min(this.vy, -720);
      this.vx *= 0.92;
      this.impact(0.03);
      this.emit('dive');
      return true;
    }
    if (!this.rolled && this.vy < 0 && this.y < 45) {
      this.rolled = true;
      this.emit('roll');
      return true;
    }
    return false;
  }

  private land(): void {
    const last = this.time >= MAX_FLIGHT - EPS;
    if (this.armed && !last) {
      const perfect = this.armed === 2;
      const n = this.springs++;
      if (perfect) this.perfects += 1;
      this.armed = 0;
      this.diving = false;
      this.y = 0;
      // Spring boots also send every bounce a little higher.
      this.vy = Math.max(-this.vy * 0.5, (perfect ? 600 : 470) * 0.84 ** n * (1 + 0.12 * clampLevel(this.mods.spring ?? 0, 2)));
      this.vx *= perfect ? 0.97 : 0.9;
      this.impact(perfect ? 0.06 : 0.04);
      this.emit(perfect ? 'spring' : 'hop');
      return;
    }
    if (this.diving) {
      // The hip-drop hits the ground and rebounds once, keeping its speed.
      this.diving = false;
      this.y = 0;
      this.vy = 520;
      this.vx = Math.max(this.vx, 360) * 1.05;
      this.impact(0.05);
      this.emit('bounce');
      return;
    }
    // Coming in fast and flat, they skip along the ground like a stone before the skid.
    if (!last && this.skips < 3 && -this.vy > 300 && this.vx > 240) {
      this.skips += 1;
      this.y = 0;
      this.vy *= -0.4;
      this.vx *= 0.78;
      this.impact(0.03);
      this.emit('skip');
      return;
    }
    this.y = this.vy = this.rot = 0;
    this.vx = Math.min(this.vx, 640);
    this.enter('skid');
    this.emit('land');
  }
}

/** Fixed simulation step. Client and server both advance in these steps, so a tap log replays exactly. */
export const TICK = 1 / 120;
/** Longest round a replay will run: 60 s of aiming plus the flight. */
// Aiming has no time limit in solo play, so allow a long wait; replaying idle ticks is cheap.
export const MAX_TICKS = 120 * 600;

export interface Replay { distance: number; chains: number; superKick: boolean; best: string; ticks: number; bonus: number; godAngle: boolean; springs: number; perfects: number }

/**
 * Re-run a round from its tap log: taps[i] is the tick index at which the i-th tap happened,
 * counted from the tap that started the round (always 0). Returns null for a malformed log.
 */
export function replay(taps: readonly number[], angle: number, mods: Mods = NO_MODS, traps: Trap[] = [], cast = 0): Replay | null {
  if (!Number.isInteger(cast) || cast < 0 || cast > 5) return null;
  if (!Array.isArray(taps) || taps.length < 2 || taps.length > 24 || taps[0] !== 0) return null;
  if (typeof angle !== 'number' || !Number.isFinite(angle) || angle < 15 || angle > 75) return null;
  for (let i = 0; i < taps.length; i++) {
    const t = taps[i];
    if (!Number.isInteger(t) || t < 0 || t > MAX_TICKS || (i > 0 && t < taps[i - 1])) return null;
  }
  const f = new Flight();
  f.mods = mods;
  f.traps = traps;
  f.cast = cast;
  let j = 0;
  for (let i = 0; i <= MAX_TICKS; i++) {
    while (j < taps.length && taps[j] === i) {
      if (j > 0 && (f.phase === 'title' || f.phase === 'result')) return null;
      // Only the angle at the moment of the kick matters; the player may keep adjusting while charging.
      if (f.phase === 'angle' || f.phase === 'power') f.aim(angle);
      // The client only logs taps that did something, so a no-op here means a forged log.
      if (!f.tap()) return null;
      j++;
    }
    f.events.length = 0;
    if (f.phase === 'result') return j === taps.length ? { distance: meters(f.x), chains: f.chains, superKick: f.superKick, best: f.topHit, ticks: i, bonus: f.bonus, godAngle: f.godAngle, springs: f.springs, perfects: f.perfects } : null;
    f.step(TICK);
  }
  return null;
}
const RANK: Record<string, number> = { kick: 0, follow: 1, butt: 2, just: 3, super: 4, godlike: 5 };

/** Body type (0-5) for a real player standing in as the passer-by: stable per player id. */
export function castFor(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 6;
}

/** Coins for a round. The server pays this; the result card shows the same number. */
export function roundCoins(r: { distance: number; chains: number; superKick: boolean; best: string; bonus?: number; godAngle?: boolean }): number {
  const raw = Math.floor(r.distance) + r.chains * 5 + (r.superKick ? 10 : 0) + (r.best === 'godlike' ? 10 : 0) + (r.bonus ?? 0) * 5 + (r.godAngle ? 15 : 0);
  // 10–100 a round, like every game on the site (shoes and daily rewards come on top).
  return Math.min(100, Math.max(10, Math.round(raw * 0.75)));
}
