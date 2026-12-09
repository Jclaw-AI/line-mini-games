/// <reference types="vite/client" />
import { drawItem, drawPerson, drawShoe } from './cast';
import type { PersonOptions } from './cast';
import { GRAVITY, NOTICE_TIME, PERFECT_WINDOW, SPRING_WINDOW, SWING } from './flight';
import type { Names } from './geo';
import type { Flight, Phase } from './flight';
import { drawProp, drawRoute, TOWN_END, zoneAt } from './route';
import type { Zone } from './route';
import { BOUNCE_CALLS, BOUNCED, drawLanding, drawShot, SEA, STUCK, drawSight, LANDED, SCREAMS, SIGHT_WORDS, sightFor } from './gags';
import type { SightKind } from './gags';

type Pen = CanvasRenderingContext2D;
type Event = { kind: string; x: number; y: number };
type View = Parameters<typeof drawRoute>[1];
type Copy = readonly [string, string, string];
type Stamp = { x: number; y: number; rot: number; time: number };
type Hit = Event & { age: number; strength: number; color: string; words?: Copy };
type Launched = { x: number; y: number; vx: number; vy: number; variant: number; age: number };
type Sight = { kind: SightKind; x: number; y: number; age: number };
type Dot = { x: number; y: number; vx: number; vy: number; size: number; age: number; life: number; color: string; dust: boolean };

const INK = '#281f25';
/** The passer-by's rear, where the kick lands: the aim arrow starts here and the mouse aims from here. */
const AIM_X = 8, AIM_Y = -40;
const PAPER = '#fff2d4';
const RED = '#bd3831';
const GOLD = '#edb958';
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
import { display } from './typeface';
const FOLLOW = new Set(['follow', 'butt', 'just', 'godlike']);
const FEEDBACK: Record<string, { strength: number; color: string; words: Copy }> = {
  kick: { strength: 8, color: GOLD, words: ['THWACK!', 'バシッ！', '砰！'] },
  super: { strength: 21, color: RED, words: ['SUPER KICK!', 'スーパーキック！', '超级踢！'] },
  godlike: { strength: 24, color: '#ffd365', words: ['GODLIKE!', '神キック！', '神级一踢！'] },
  just: { strength: 13, color: GOLD, words: ['JUST!', 'ジャスト！', '完美！'] },
  butt: { strength: 12, color: RED, words: ['DIRECT HIT!', 'おしり直撃！', '正中目标！'] },
  follow: { strength: 8, color: '#ed9862', words: ['DOUBLE KICK!', '追いキック！', '空中补踢！'] },
  awning: { strength: 7, color: '#ed9862', words: ['BOING!', 'ボヨン！', '弹！'] },
  balloon: { strength: 5, color: '#e6796b', words: ['POP!', 'パンッ！', '啪！'] },
  firework: { strength: 15, color: GOLD, words: ['KABOOM!', 'ドカン！', '轰！'] },
  crow: { strength: 6, color: '#b1a0bc', words: ['CAW!', 'カー！', '嘎！'] },
  vending: { strength: 14, color: '#92b5b6', words: ['CLANG!', 'ガンッ！', '哐！'] },
  person: { strength: 8, color: '#efac66', words: ['CHAIN!', '連鎖！', '连击！'] },
  land: { strength: 10, color: '#d6a378', words: ['SKRRR!', 'ズザァ！', '嚓——！'] },
  manhole: { strength: 12, color: GOLD, words: ['BOING!', 'ポーン！', '嘭！'] },
  koinobori: { strength: 7, color: '#c64b3c', words: ['WHOOSH!', 'ヒュオッ！', '呼——！'] },
  torii: { strength: 4, color: '#c23a1f', words: ['BLESSED +5', 'ご利益 +5', '保佑 +5'] },
  noticed: { strength: 9, color: '#92b5b6', words: ['SPOTTED!', 'バレた！', '被发现了！'] },
  dive: { strength: 10, color: RED, words: ['HIP DROP!', 'ヒップドロップ！', '臀部重击！'] },
  bounce: { strength: 16, color: GOLD, words: ['REBOUND!', 'バウンド！', '反弹！'] },
  spring: { strength: 15, color: GOLD, words: ['NICE BOUNCE!', 'ナイスバウンド！', '漂亮弹起！'] },
  hop: { strength: 9, color: '#ed9862', words: ['BOING!', 'ぼよん！', '弹！'] },
  skip: { strength: 6, color: '#d6a378', words: ['SKIP!', 'ぴょんっ', '蹦！'] },
  roll: { strength: 6, color: '#92b5b6', words: ['BREAKFALL!', '受け身！', '受身翻滚！'] },
  godangle: { strength: 18, color: GOLD, words: ['GOD ANGLE!', '神角度！', '神之角度！'] },
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
/**
 * Screen height for a physics height. Near the street things sit at true height; above 1.5 km
 * the sky is stretched 4x so a big kick reads as a climb into the clouds. Props use the same
 * mapping, so contacts still line up on screen.
 */
const SKY_FLOOR = 150;
const lift = (y: number) => y < SKY_FLOOR ? y : SKY_FLOOR + (y - SKY_FLOOR) * 4;
const smooth = (from: number, to: number, dt: number, rate: number) => to + (from - to) * Math.exp(-dt * rate);
const pickLang = (lang: number) => lang === 1 || lang === 2 ? lang : 0;
function noise(i: number): number {
  const n = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  return n - Math.floor(n);
}

function polygon(c: Pen, points: number[], fill: string, stroke?: string, width = 1): void {
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}

function line(c: Pen, x: number, y: number, xx: number, yy: number, color: string, width: number): void {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(xx, yy);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function oval(c: Pen, x: number, y: number, rx: number, ry: number, color: string): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fillStyle = color;
  c.fill();
}

function lettering(c: Pen, text: string, x: number, y: number, size: number, max: number, fill = PAPER, edge = INK, italic = true): void {
  c.font = `900 ${size}px ${display()}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = Math.max(2, size * .11);
  c.strokeStyle = edge;
  c.strokeText(text, x, y, max);
  c.fillStyle = fill;
  c.fillText(text, x, y, max);
}

// Ink wedges radiate from the contact point, leaving the center clear for the cast.
function rays(c: Pen, x: number, y: number, w: number, h: number, count: number, strong: boolean): void {
  const reach = Math.hypot(w, h);
  const s = Math.min(w, h);
  for (let i = 0; i < count; i++) {
    const a = TAU * (i + noise(i) * .8) / count;
    const start = s * (.32 + noise(i + 17) * .48);
    const thick = (noise(i + 4) * .016 + .001) * (i % 4 ? .36 : 1);
    const point = (r: number, angle: number) => [x + r * Math.cos(angle), y + r * Math.sin(angle)];
    polygon(c, [...point(start, a), ...point(reach, a - thick), ...point(reach, a + thick)],
      strong ? (i % 6 === 0 ? RED : INK) : (i % 6 === 0 ? '#9f3934bb' : '#281f259e'));
  }
}

function starburst(c: Pen, x: number, y: number, r: number, color: string): void {
  const points: number[] = [];
  for (let i = 0; i < 24; i++) {
    const a = TAU * i / 24;
    const range = r * (i % 2 ? .43 : .74 + noise(i + 15) * .34);
    points.push(x + Math.cos(a) * range, y + Math.sin(a) * range);
  }
  polygon(c, points, color, INK, Math.max(1, r * .043));
}

function speech(c: Pen, x: number, y: number, s: number, words: string): void {
  c.save();
  c.translate(x, y);
  c.rotate(-.13);
  c.scale(s, s);
  oval(c, 4, 4, 63, 25, INK);
  c.beginPath();
  c.moveTo(40, 18);
  c.quadraticCurveTo(33, 34, 62, 44);
  c.quadraticCurveTo(24, 40, 14, 23);
  c.ellipse(0, 0, 63, 25, 0, Math.acos(14 / 63), TAU + Math.acos(40 / 63));
  c.closePath();
  c.fillStyle = '#fff7e5';
  c.strokeStyle = INK;
  c.lineWidth = 2.5;
  c.fill(); c.stroke();
  c.fillStyle = INK;
  c.font = `900 18px ${display()}`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(words, 0, 0, 106);
  c.restore();
}

function station(c: Pen, x: number, y: number, name: string, label: string): void {
  c.save();
  c.translate(x, y);
  c.font = `800 13px ${display()}`;
  const width = Math.max(86, c.measureText(name).width + 28);
  const color = '#536a64';
  for (const dx of [-width * .32, width * .32]) {
    line(c, dx, -28, dx, 0, INK, 4);
    line(c, dx + .7, -28, dx + .7, -1, '#a89172', 1.2);
  }
  c.fillStyle = INK; c.fillRect(-width / 2 + 3, -55, width, 30);
  c.fillStyle = PAPER; c.fillRect(-width / 2, -58, width, 30);
  c.strokeStyle = INK; c.lineWidth = 1.7; c.strokeRect(-width / 2, -58, width, 30);
  c.fillStyle = color; c.fillRect(-width / 2 + 1, -35, width - 2, 6);
  c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `800 13px ${display()}`; c.fillText(name, 0, -46, width - 10);
  // The distance line sits inside the green stripe; it never runs past the sign's edges.
  c.fillStyle = PAPER; c.font = '700 4.5px ui-monospace, Menlo, monospace';
  c.fillText(`●  ${label}  ›`, 0, -32, width - 8);
  c.restore();
}

export interface Ghost { x: number; y: number; r: number; tx: number; ty: number; tr: number; name: string; variant: number; seen: number }

export class Arena {
  /** Signs along the street: real stations and landmarks on the flight line (x = km × 100). */
  stops: { x: number; names: Names }[] = [];
  /** The stock passer-by's comic name and body stats, shown while aiming. */
  castName: string | null = null;
  castLine = '';
  /** A real player standing in as the passer-by: their name tag and drawing variant. */
  victim: { name: string; variant: number } | null = null;
  /** Other race players, drawn faintly in the same street. */
  readonly ghosts = new Map<string, Ghost>();
  private view?: View;
  /** The direction dots show only while the player is adjusting the angle, then fade. */
  private aimShownUntil = 0;
  /** The pair of shoes the kicker wears (gear.ts id); -1 = the stock red sneakers. */
  shoe = -1;
  /** First few kicks: the scene shows how to hold, charge and let go. */
  novice = false;
  showAim(): void { this.aimShownUntil = this.time + .7; }
  /** Post-kick stamp: how good the angle and the power were, for about a second. */
  private grade: { angle: number; power: number } | null = null;
  setGrade(angle: number, power: number): void { this.grade = { angle, power }; }
  /** Called when the flyer passes a real station (main plays a ding). */
  onPass?: () => void;
  /** Zoom at street level; when the camera pulls back, the cast is drawn larger by base / zoom. */
  private baseZ = 1;
  /** Camera punch-in after a hit, 0..1, decays quickly. */
  private punch = 0;
  private lang = 0;
  private passed = 0;
  private banner: { text: string; age: number } | null = null;
  /** Profile pictures: the player's on the kicker, a rival's on the passer-by. */
  private faces: { kicker: HTMLImageElement | null; victim: HTMLImageElement | null } = { kicker: null, victim: null };
  private faceUrls = { kicker: '', victim: '' };
  private readonly c: Pen;
  /**
   * An optional painted backdrop for the opening shopping street. None ships with this repository:
   * the street is drawn in code. To add one, load an image you have the rights to here
   * (for example public/assets/market.png); drawRoute blends it in once it has loaded.
   */
  private readonly market: HTMLImageElement | null = null;
  private phase?: Phase;
  private time = 0;
  private zoom = 0;
  private center = 0;
  private lift = 0;
  private width = 0;
  private height = 0;
  private hits: Hit[] = [];
  private launched: Launched[] = [];
  /** Kick effects: shockwave rings, the leg's motion smear, and the passer-by's phone flying off. */
  private shocks: { x: number; y: number; age: number; size: number }[] = [];
  private smear: { x: number; y: number; age: number; power: number } | null = null;
  private phone: { x: number; y: number; vx: number; vy: number; rot: number; age: number } | null = null;
  /** The kick's aftermath at the take-off spot: how the kicker reacts, the shoes left behind. */
  private kick: { power: number; cramp: boolean; age: number; variant: number } | null = null;
  private wasCramp = false;
  /** Between letting go and the hit: the leg swings through, and the hit's effects wait for it. */
  private swing: { e: Event; age: number; power: number; smeared: boolean } | null = null;
  /** The foot lands: main plays the hit now, not at the release. */
  onContact?: (kind: string) => void;
  /** The view as last drawn, so the cuts around the kick become quick moves instead of jumps. */
  private shown: { z: number; left: number; ground: number } | null = null;
  /** Charging without a finger held down (a quick tap started it): the next tap kicks. */
  tapMode = false;
  /** Things met in the air: they wait ahead on the flight path and say one line as you pass. */
  private sights: Sight[] = [];
  private seen = new Set<string>();
  /** Live commentary strip at the bottom. */
  private caption: { text: string; age: number } | null = null;
  /** Where the flyer came down, once they stop: the landing gag for that kind of ground. */
  private landing: Zone | null = null;
  private puffAt = 0;
  /** Dust rolling out along the ground from a take-off, a bounce or a landing. */
  private waves: { x: number; age: number; size: number }[] = [];
  /** The glint at the top of a very high arc. */
  private twinkle: { x: number; y: number; age: number } | null = null;
  private sweetAt = -9;
  private wasSweet = false;
  private lastY = 0;
  private boomed = false;
  private emberAt = 0;
  /** Seconds since the last ground bounce, for the squash; and timed bounces made this session. */
  private squash = 9;
  private taught = 0;
  private wasRising = false;
  /** Moments main turns into sound: 'freeze', 'weak', 'drop', 'apex', 'sight:crow', 'land:paddy'... */
  onGag?: (kind: string) => void;
  say(text: string): void { this.caption = { text, age: 0 }; }
  private dots: Dot[] = [];
  private trail: Stamp[] = [];
  private trailAt = 0;
  private dustAt = 0;
  private seed = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('A 2D canvas context is required.');
    this.c = context;
  }

  setFaces(kicker: string | null, victim: string | null): void {
    const load = (url: string | null) => {
      if (!url || !url.startsWith('https://')) return null;
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = url;
      return img;
    };
    if ((kicker ?? '') !== this.faceUrls.kicker) { this.faceUrls.kicker = kicker ?? ''; this.faces.kicker = load(kicker); }
    if ((victim ?? '') !== this.faceUrls.victim) { this.faceUrls.victim = victim ?? ''; this.faces.victim = load(victim); }
  }

  private face(who: 'kicker' | 'victim'): HTMLImageElement | null {
    const img = this.faces[who];
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  }

  reset(): void {
    this.phase = undefined;
    this.time = this.zoom = this.center = this.lift = 0;
    this.clearEffects();
  }

  private clearEffects(): void {
    this.hits.length = this.launched.length = this.dots.length = this.trail.length = this.shocks.length = 0;
    this.smear = this.phone = this.kick = this.caption = this.landing = null;
    this.swing = null;
    this.waves.length = 0; this.twinkle = null; this.boomed = this.wasSweet = false; this.lastY = 0;
    this.sights.length = 0; this.seen.clear();
    this.wasRising = false;
    this.trailAt = this.dustAt = this.seed = this.puffAt = 0;
  }

  effect(e: Event, f: Flight, landed = false): void {
    if (!Object.hasOwn(FEEDBACK, e.kind)) return;
    if ((e.kind === 'kick' || e.kind === 'super') && !landed) {
      this.swing = { e, age: 0, power: e.kind === 'super' ? 1 : f.power, smeared: false };
      return;
    }
    const base = FEEDBACK[e.kind];
    // A harder kick shakes harder.
    const style = e.kind === 'kick' ? { ...base, strength: base.strength * (.8 + 1.8 * f.power) } : base;
    const weak = e.kind === 'kick' && f.power < .25;
    const bounced = e.kind === 'spring' || e.kind === 'hop' || e.kind === 'skip';
    // Past the street, an untimed bounce sounds like the ground it hit.
    const ground = bounced && e.x > TOWN_END ? zoneAt(e.x).kind : null;
    this.hits.push({ ...e, ...style, age: 0, ...(weak ? { words: ['pat.', 'ぺちっ', '啪叽…'] as Copy } : ground && e.kind !== 'spring' ? { words: BOUNCED[ground] } : {}) });
    if (bounced || e.kind === 'land' || e.kind === 'bounce') this.waves.push({ x: e.x, age: 0, size: e.kind === 'spring' || e.kind === 'bounce' ? 1.3 : e.kind === 'land' ? 1.1 : .8 });
    if (bounced) {
      this.onGag?.(`bounce:${ground ?? 'street'}`);
      this.squash = 0;
      if (ground === 'river' || ground === 'paddy' || ground === 'coast') this.burst(e.x, 4, 8, '#9cc3d0', false);
      if (e.kind !== 'skip') { this.say(BOUNCE_CALLS[Math.min(f.springs, BOUNCE_CALLS.length) - 1][this.lang]); this.taught += 1; }
    }
    const punch: Record<string, number> = { spring: .8, hop: .55, skip: .4, kick: .55 + .45 * f.power, super: 1, godlike: 1, just: .7, butt: .7, follow: .5, manhole: .6, bounce: .8, firework: .7, dive: .5, godangle: 1 };
    if (punch[e.kind]) this.punch = Math.max(this.punch, punch[e.kind]);
    const altitude = e.kind === 'land' ? 4 : FOLLOW.has(e.kind) || e.kind === 'kick' || e.kind === 'super' ? lift(e.y) + 38 : lift(e.y);
    this.burst(e.x, altitude, style.strength, style.color, e.kind === 'land');
    if (e.kind === 'kick' || e.kind === 'super') {
      // The hit: a shockwave on the rear, the leg's smear, and the phone knocked out of their hand.
      const p = e.kind === 'super' ? 1 : f.power;
      this.shocks.push({ x: e.x, y: lift(e.y) + 40, age: 0, size: .6 + p });
      this.smear = { x: e.x, y: lift(e.y) + 40, age: 0, power: p };
      // The item hangs in the air for a beat before it remembers to fall.
      this.phone = { x: e.x + 30, y: lift(e.y) + 58, vx: -20 - 40 * p, vy: 120 + 120 * p, rot: 0, age: 0 };
      this.kick = { power: p, cramp: this.wasCramp && e.kind === 'kick', age: 0, variant: f.cast };
      this.waves.push({ x: e.x - 30, age: 0, size: .6 + p });
      this.onGag?.(weak ? 'weak' : 'freeze');
      const L = this.lang;
      if (weak) this.say(['Uh… was that a kick?', 'えー…今のはキックですか？', '呃……刚才那算踢吗？'][L]);
      else if (p > .9) this.say(['A monster kick! Gone!', '飛んだぁ！これは大きい！', '飞出去了！这一脚够狠！'][L]);
    } else if (FOLLOW.has(e.kind) || bounced || e.kind === 'manhole' || e.kind === 'bounce' || e.kind === 'firework') {
      this.shocks.push({ x: e.x, y: lift(e.y) + 40, age: 0, size: .7 });
    }
    if (e.kind === 'person') {
      const prop = f.props.find(p => p.kind === 'person' && p.x === e.x && p.y === e.y);
      this.launched.push({ x: e.x, y: 0, age: 0, variant: prop?.variant ?? 0,
        vx: clamp(130 + f.vx * .28, 160, 430), vy: clamp(290 + f.vy * .27, 275, 480) });
    }
  }

  private burst(x: number, y: number, strength: number, color: string, dust: boolean): void {
    const count = Math.min(43, Math.ceil(strength * 2));
    for (let i = 0; i < count; i++) {
      const n = this.seed++;
      const a = noise(n + 18) * TAU;
      const speed = 44 + noise(n) * (dust ? 150 : strength * 18);
      this.dots.push({ x, y, vx: dust ? -speed : Math.cos(a) * speed, vy: dust ? Math.abs(Math.sin(a)) * speed * .46 : Math.sin(a) * speed,
        size: 1.4 + noise(n + 36) * (dust ? 8 : 4.5), age: 0, life: .18 + noise(n + 57) * .49,
        color: i % 5 === 0 ? INK : i % 3 === 0 ? PAPER : color, dust });
    }
    if (this.dots.length > 320) this.dots.splice(0, this.dots.length - 320);
  }

  private advance(f: Flight, dt: number): void {
    this.time += dt;
    if (this.swing) {
      const s = this.swing;
      s.age += dt;
      if (!s.smeared && s.age >= SWING * .5) { s.smeared = true; this.smear = { x: s.e.x, y: lift(s.e.y) + 40, age: 0, power: s.power }; }
      if (s.age >= SWING) { this.swing = null; this.effect(s.e, f, true); this.onContact?.(s.e.kind); }
    }
    for (const hit of this.hits) hit.age += dt;
    this.hits = this.hits.filter(hit => hit.age < .8);
    for (const dot of this.dots) {
      dot.age += dt;
      dot.x += dot.vx * dt;
      dot.y = Math.max(0, dot.y + dot.vy * dt);
      dot.vy -= dt * (dot.dust ? 108 : 380);
    }
    this.dots = this.dots.filter(dot => dot.age < dot.life);
    for (const actor of this.launched) actor.age += dt;
    for (const s of this.shocks) s.age += dt;
    this.shocks = this.shocks.filter(s => s.age < .45);
    if (this.smear && (this.smear.age += dt) > .22) this.smear = null;
    if (this.phone) {
      const p = this.phone;
      p.age += dt;
      if (p.age < .2) { p.x += p.vx * dt; p.y += p.vy * dt; p.rot += 3 * dt; }
      else if (p.age > .75) {
        if (p.vy > 0) { p.vy = 0; this.onGag?.('drop'); }
        p.y += p.vy * dt; p.vy -= GRAVITY * .8 * dt; p.rot += 9 * dt;
      } else p.rot += Math.sin(p.age * 30) * dt;
      if (p.y < 8) { this.burst(p.x, 2, 3, '#d9ad82', true); this.phone = null; }
    }
    if (this.kick) this.kick.age += dt;
    if (f.hitStop <= 0) this.squash += dt;
    if (this.caption && (this.caption.age += dt) > 2.4) this.caption = null;
    for (const s of this.sights) s.age += dt;
    this.sights = this.sights.filter(s => s.age < 5);
    if (f.phase === 'power') this.wasCramp = Math.floor(f.time / .85) % 2 === 1;
    for (const w of this.waves) w.age += dt;
    this.waves = this.waves.filter(w => w.age < .6);
    if (this.twinkle && (this.twinkle.age += dt) > .7) this.twinkle = null;
    if (f.phase === 'power') {
      // The moment the charge is ripe: one glint, so the eye knows when to let go.
      const sweet = f.power > .9 && f.time < .85;
      if (sweet && !this.wasSweet) { this.sweetAt = this.time; this.onGag?.('sweet'); }
      this.wasSweet = sweet;
      // Grit lifts off the pavement around the planted foot, faster as the power builds.
      if (this.time >= this.dustAt) {
        const n = this.seed++;
        this.dots.push({ x: -120 + noise(n) * 70, y: 2, vx: (noise(n + 3) - .5) * 40, vy: 40 + 90 * f.power * noise(n + 7),
          size: 1.6 + 2.4 * f.power * noise(n + 9), age: 0, life: .4 + .2 * f.power, color: n % 2 ? '#d9ad82' : '#8a7068', dust: true });
        this.dustAt = this.time + .1 - .07 * f.power;
      }
    } else this.wasSweet = false;
    if (f.phase === 'flight' && f.hitStop <= 0) {
      // Punching through a cloud layer, either way: a ring of puffs.
      for (const level of [330, 900]) {
        if ((this.lastY - level) * (f.y - level) < 0 && this.lastY > 0) {
          for (let i = 0; i < 12; i++) {
            const n = this.seed++, a = TAU * i / 12;
            this.dots.push({ x: f.x + Math.cos(a) * 20, y: lift(f.y) + 40 + Math.sin(a) * 14, vx: Math.cos(a) * (90 + noise(n) * 80) + f.vx * .2, vy: Math.sin(a) * 70,
              size: 5 + noise(n + 2) * 6, age: 0, life: .55, color: '#fff6df', dust: true });
          }
          this.shocks.push({ x: f.x, y: lift(f.y) + 40, age: 0, size: 1.2 });
          this.onGag?.('cloud');
        }
      }
      this.lastY = f.y;
      // Fast enough to leave a shock ring behind, once per flight.
      if (!this.boomed && f.time > .3 && Math.hypot(f.vx, f.vy) > 1050) {
        this.boomed = true;
        this.shocks.push({ x: f.x, y: lift(f.y) + 40, age: 0, size: 2 });
        this.punch = Math.max(this.punch, .45);
        this.onGag?.('boom');
      }
      // Falling fast: embers streaming off behind.
      if (f.vy < -620 && this.time >= this.emberAt) {
        const n = this.seed++;
        this.dots.push({ x: f.x - 8 + noise(n) * 16, y: lift(f.y) + 50 + noise(n + 1) * 20, vx: -f.vx * .15, vy: 160 + noise(n + 2) * 120,
          size: 2 + noise(n + 4) * 2.5, age: 0, life: .35, color: n % 2 ? '#f28a2e' : GOLD, dust: false });
        this.emberAt = this.time + .03;
      }
    }
    if (f.phase === 'flight') {
      // Smoke from the seat of the trousers on the way up.
      if (f.vy > 140 && f.hitStop <= 0 && this.time >= this.puffAt) {
        const n = this.seed++;
        this.dots.push({ x: f.x - 14, y: lift(f.y) + 34, vx: -40 - noise(n) * 50, vy: 20 - noise(n + 5) * 40,
          size: 3 + noise(n + 9) * 4, age: 0, life: .45, color: n % 3 ? '#e9e1d6' : '#b9aeb0', dust: true });
        this.puffAt = this.time + .045;
      }
      // The top of the arc: one line of commentary, and the long falling whistle starts.
      const rising = f.vy > 0;
      if (this.wasRising && !rising && f.y > 150 && !this.seen.has('apex')) {
        this.seen.add('apex');
        const km = (f.y / 100).toFixed(1);
        this.say([`Top of the arc: ${km} km up`, `最高点！高度${km}km！`, `最高点！高度${km}公里！`][this.lang]);
        if (f.y > 500) this.twinkle = { x: f.x, y: lift(f.y), age: 0 };
        this.onGag?.('apex');
      }
      this.wasRising = rising;
      for (const [key, kind, floor] of [['crow', 'crow', 120], ['plane', 'plane', 500], ['ufo', 'ufo', 1200]] as const) {
        if (f.y > floor && rising && !this.seen.has(key)) this.meet(kind, f);
      }
      if (f.time > 4 && f.y > 80 && !this.seen.has('kite')) this.meet('kite', f);
    }
    if ((f.phase === 'dizzy' || f.phase === 'result') && !this.landing && f.x > TOWN_END && !this.seen.has('landed')) {
      this.seen.add('landed');
      this.landing = zoneAt(f.x).kind;
      this.say(LANDED[this.landing][this.lang]);
      this.onGag?.(`land:${this.landing}`);
      this.burst(f.x, 4, 9, this.landing === 'river' || this.landing === 'paddy' ? '#9cc3d0' : '#d9ad82', false);
    }
    this.launched = this.launched.filter(actor => actor.age < 2 * actor.vy / GRAVITY + .3);
    this.trail = this.trail.filter(mark => this.time - mark.time < .21);
    if (f.phase === 'flight' && Math.hypot(f.vx, f.vy) > 350 && this.time >= this.trailAt) {
      const previous = this.trail[this.trail.length - 1];
      if (!previous || Math.hypot(f.x - previous.x, lift(f.y) - previous.y) > 8) {
        this.trail.push({ x: f.x, y: lift(f.y), rot: f.rot, time: this.time });
      }
      this.trailAt = this.time + .032;
    }
    if (f.phase === 'skid' && f.vx > 75 && this.time >= this.dustAt) {
      this.burst(f.x - 18, 2, 2.5, '#d9ad82', true);
      this.dustAt = this.time + .042;
    }
  }

  private camera(f: Flight, w: number, h: number, dt: number, opening: boolean, snap: boolean): View {
    const title = f.phase === 'title';
    // Tall phone screens: raise the ground and zoom in, so the cast fills the width instead of
    // standing small under a tall empty sky.
    const portrait = h > w * 1.15;
    // The street sits low so the cast and scenery fill the screen; nothing needs the strip below.
    // While aiming on a phone the street sits higher: the pair stand mid-screen, and the strip under
    // their feet (where the thumb is) carries the start sign and the power bar instead of hiding them.
    const groundY = h * (portrait ? (opening && !title ? .77 : .87) : .86);
    const base = Math.min(portrait ? 1.7 : 1.4, w / (portrait ? 235 : 285), h / 206);
    // While charging, the camera slowly pushes in on the pair: you feel the power build.
    // Tall screens are narrow: push in less there, or the wound-up leg leaves the frame.
    // Tall screens are narrow: there the shot widens a little instead, so the wound-up leg on the
    // left and the aim line on the right both stay in frame.
    const push = f.phase !== 'power' ? 1 : portrait ? .9 + .04 * f.power : 1 + .14 * f.power + .04 * Math.min(1, f.time / NOTICE_TIME);
    const openingZoom = Math.min(w / (title ? 420 : portrait ? 310 : 360), h / (title ? 250 : 222)) * push;
    const speed = Math.hypot(f.vx, f.vy);
    const airy = f.phase === 'flight';
    // The HUD floats over the top of the screen, so keep the flyer below roughly the top third.
    const fit = (groundY - h * .38) / (lift(f.y) + 45);
    this.baseZ = base;
    // After the impact beat, pull far back with speed and height so the town shrinks into a
    // miniature below: 10 km should look like 10 km. The cast keeps its size (see hero()).
    const ramp = airy ? Math.min(1, Math.max(0, f.time - .12) / .45) : 0;
    const targetZ = opening ? openingZoom : airy
      // Near the street, keep the ground in frame; high up, let it fall away below the screen.
      ? Math.max(base * .22, Math.min(lift(f.y) < SKY_FLOOR ? fit : Infinity, base / (1 + ramp * (speed / 800 + lift(f.y) / 700)))) : base;
    // Portrait aiming: centre on the pair and the dial to their right, so nothing is clipped.
    // As the camera pushes in while charging, it slides toward the kicker so both stay in frame.
    const targetX = opening ? (portrait && !title ? (f.phase === 'power' ? -28 : 24) : (w / 2 - w * (title ? .61 : .52)) / targetZ - 200 * (push - 1))
      : f.x + Math.min(w * (portrait ? .2 : .21) / targetZ, Math.max(0, f.vx) * .19);
    // Leave room where the flight is heading: sky above on the way up, ground below on the way down.
    const rise = clamp(f.vy / 500, -1, 1);
    const screenY = airy ? (portrait ? .5 + .12 * rise : .52 + .06 * rise) : .52;
    const targetLift = opening ? 0 : Math.max(0, lift(f.y) - (groundY - h * screenY) / targetZ);
    if (snap) {
      this.zoom = targetZ; this.center = targetX; this.lift = targetLift;
    } else {
      this.zoom = smooth(this.zoom, targetZ, dt, 6.5);
      this.center = smooth(this.center, targetX, dt, 8.5);
      this.lift = smooth(this.lift, targetLift, dt, 8);
    }
    const z = this.zoom;
    if (!opening) {
      // Keep the feet (and a head margin) inside the frame even on a narrow screen or a fast bounce.
      this.center = clamp(this.center, f.x - w * .25 / z, f.x + w * .32 / z);
      this.lift = clamp(this.lift, Math.max(0, lift(f.y) + (h * .46 - groundY) / z), lift(f.y));
    }
    return { w, h, left: this.center - w / (2 * z), ground: groundY + this.lift * z, z, time: this.time };
  }

  update(f: Flight, dt: number, best: number, lang: number): void {
    const c = this.c;
    if (!c) return;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    const elapsed = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    const step = Math.min(elapsed, .1);
    const locale = pickLang(lang);
    const opening = f.phase === 'title' || f.phase === 'angle' || f.phase === 'power';
    const newOpening = (f.phase === 'title' || f.phase === 'angle') && f.phase !== this.phase;
    if (newOpening) this.clearEffects();
    const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    const bw = Math.max(1, Math.round(w * dpr)), bh = Math.max(1, Math.round(h * dpr));
    if (this.canvas.width !== bw) this.canvas.width = bw;
    if (this.canvas.height !== bh) this.canvas.height = bh;
    const resized = w !== this.width || h !== this.height;
    this.width = w; this.height = h;
    this.advance(f, elapsed);
    const v = this.camera(f, w, h, step, opening, !this.zoom || newOpening || (opening && resized));
    this.lang = locale;
    this.punch = Math.max(0, this.punch - elapsed * 2.6);
    const frozen = f.phase === 'flight' && f.hitStop > 0 && f.time < .03 && (!this.swing || this.swing.age > SWING * .4);
    if (frozen) {
      // The gag frame: cut in tight on the pair, foot in rear, and hold.
      const z2 = Math.min(w / 200, h / 260);
      v.z = z2; v.left = f.x - 46 - w / (2 * z2); v.ground = h * (h > w * 1.15 ? .68 : .82);
    } else if (!opening && this.punch > 0) {
      // Zoom in around the flyer for a beat, then ease back out.
      const p = this.punch ** 2 * .5;
      const fy = lift(f.y) + 40;
      // Right after take-off, zoom on the contact between the kicker and the rear, not the flyer alone.
      const fx = f.phase === 'flight' && f.time < .2 ? f.x - 75 : f.x;
      const sx = (fx - v.left) * v.z, sy = v.ground - fy * v.z;
      const z2 = v.z * (1 + p);
      v.left = fx - sx / z2;
      v.ground = sy + fy * z2;
      v.z = z2;
    }
    // Around the kick the camera changes shot three times (aim, close-up, chase). Each change is
    // eased over a few frames; the easing lets go as the flight gets under way.
    const sinceKick = this.swing ? this.swing.age : this.kick && !opening ? this.kick.age + SWING : 9;
    if (this.shown && sinceKick < .9 && elapsed > 0) {
      const r = 1 - Math.exp(-elapsed * (24 + sinceKick * sinceKick * 400));
      v.z = this.shown.z + (v.z - this.shown.z) * r;
      v.left = this.shown.left + (v.left - this.shown.left) * r;
      v.ground = this.shown.ground + (v.ground - this.shown.ground) * r;
    }
    this.shown = { z: v.z, left: v.left, ground: v.ground };
    this.view = v;
    if (f.phase === 'angle') { this.passed = 0; this.banner = null; }
    if (this.banner) { this.banner.age += elapsed; if (this.banner.age > 1.4) this.banner = null; }
    // Announce each real station the flyer passes.
    while (this.passed + 1 < this.stops.length && f.x >= this.stops[this.passed + 1].x && f.phase !== 'title') {
      this.passed++;
      const stop = this.stops[this.passed];
      if (!/ km$/.test(stop.names[0])) {
        this.banner = { text: [`Passed ${stop.names[0]}!`, `${stop.names[1]} 通過！`, `飞过${stop.names[2]}！`][locale], age: 0 };
        this.onPass?.();
        const local = sightFor(stop.names[1]);
        if (local && f.phase === 'flight') this.meet(local, f);
      }
    }
    this.phase = f.phase;
    const shake = this.hits.reduce((a, hit) => Math.max(a, hit.strength * Math.max(0, 1 - hit.age / .32) ** 2), 0);
    const intensity = shake * clamp(w / 620, .52, 1);
    const dx = Math.sin(this.time * 103) * intensity;
    const dy = Math.cos(this.time * 131) * intensity * .62;
    v.left -= dx / v.z;
    v.ground += dy;

    c.setTransform(bw / w, 0, 0, bh / h, 0, 0);
    drawRoute(c, v, this.market);
    if (f.phase === 'title') this.titleInk(v);
    c.save();
    c.translate(-v.left * v.z, v.ground);
    c.scale(v.z, v.z);
    c.lineCap = c.lineJoin = 'round';
    this.routeDetails(v, f, best, locale, opening);
    if (opening) this.openingCast(f, v, locale);
    else this.action(f, v);
    c.restore();
    if (!opening) this.hitOverlay(f, v, locale);
    else { this.chargeFx(f, v); this.deck(f, v, locale); this.coach(f, v, locale); }

  }

  private routeDetails(v: View, f: Flight, best: number, lang: number, opening: boolean): void {
    const c = this.c;
    const right = v.left + v.w / v.z;
    const visible = (x: number) => x >= v.left - 130 && x <= right + 130;
    if (v.ground > -20 && v.ground < v.h + 90 * v.z) {
      for (const [i, stop] of this.stops.entries()) {
        // While aiming, the start sign stands behind the kicker so it never covers the fan.
        const x = opening && i === 0 ? stop.x - 175 : stop.x;
        if (!visible(x)) continue;
        // Before the kick, a sign half off the screen only reads as a cut-off word; the start is named
        // in full elsewhere (the venue line on the title, the deck while aiming).
        if (opening && (x - 60 < v.left || x + 60 > right)) continue;
        // Signs grow as the camera pulls back so their names stay readable from the sky.
        const k = this.hero(.5);
        c.save(); c.translate(x, 0); c.scale(k, k);
        station(c, 0, 0, stop.names[lang], i === 0 ? 'START' : `${(stop.x / 100).toFixed(1)} km`);
        c.restore();
      }
    }
    if (best > 0 && Number.isFinite(best) && visible(best * 100)) {
      const x = best * 100;
      polygon(c, [x - 2, 1, x + 2, 1, x + 12, 43, x + 4, 43], RED);
      line(c, x - 1, 2, x + 5, 42, PAPER, .9);
      if (v.ground + 16 * v.z < v.h) {
        c.save();
        c.translate(clamp(x + 56, v.left + 48, right - 48), 26);
        c.fillStyle = RED; c.fillRect(-47, -9, 94, 17);
        c.strokeStyle = INK; c.lineWidth = 1.4; c.strokeRect(-47, -9, 94, 17);
        c.font = `800 9px ${display()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = PAPER;
        c.fillText(`${['BEST', '最高', '最佳'][lang]}  ${best.toFixed(2)} ${lang === 2 ? '公里' : 'km'}`, 0, 0, 88);
        c.restore();
      }
    }
    if (f.phase !== 'title') {
      for (const p of f.props) {
        const sy = v.ground - lift(p.y) * v.z;
        if (visible(p.x) && sy > -85 * v.z && (p.kind === 'awning' || sy < v.h + 135 * v.z)) {
          const k = this.hero(.35);
          c.save(); c.translate(p.x, -lift(p.y)); c.scale(k, k); c.translate(-p.x, p.y);
          drawProp(c, p, this.time);
          c.restore();
        }
      }
    }
  }

  private titleInk(v: View): void {
    const c = this.c;
    const x = -30 * v.z - v.left * v.z;
    const y = v.ground - 95 * v.z;
    const wash = c.createRadialGradient(x, y, 0, x, y, v.h * .67);
    wash.addColorStop(0, '#fff9e9e8');
    wash.addColorStop(.56, '#fff1d2a9');
    wash.addColorStop(1, '#fff1d200');
    c.fillStyle = wash; c.fillRect(0, 0, v.w, v.h);
    rays(c, x, y, v.w, v.h, 114, false);
    c.fillStyle = '#65383177';
    c.beginPath();
    const pitch = Math.max(4, Math.min(v.w, v.h) / 62);
    for (let i = 0; i < 21; i++) for (let j = 0; j < 17; j++) {
      if (i + j > 22) continue;
      const r = (1 - (i + j) / 24) * pitch * .23;
      const xx = v.w - (i + 1) * pitch, yy = (j + 1) * pitch;
      c.moveTo(xx + r, yy); c.arc(xx, yy, r, 0, TAU);
    }
    c.fill();
  }

  private openingCast(f: Flight, v: View, lang: number): void {
    const c = this.c;
    const title = f.phase === 'title';
    const wind = f.phase === 'power' ? f.power : 0;
    const t = this.time;
    if (title) {
      oval(c, -107, 2, 51, 7, '#55403a55');
      oval(c, 8, 2, 43, 5, '#55403a33');
      drawPerson(c, -108, 0, { pose: 'kick', kicker: true, shoe: this.shoe, scale: 1.55, time: t, face: this.face('kicker') });
      starburst(c, -18, -111, 32, GOLD);
      drawPerson(c, 18, -22 + Math.sin(t * 3) * 2, { pose: 'fly', scale: 1.48, time: .16 + t * .08, rot: .35, variant: this.variant(f) });
      speech(c, -139, -177, .79, ['Heads up!', 'いくぞ！', '看招！'][lang]);
      c.save();
      c.translate(112, -189);
      c.rotate(-.13);
      lettering(c, ['WHAM!', 'ドカッ！', '砰！'][lang], 3, 5, 34, 143, INK, PAPER);
      lettering(c, ['WHAM!', 'ドカッ！', '砰！'][lang], 0, 0, 34, 143, GOLD);
      c.restore();
      return;
    }
    oval(c, -82, 2, 37, 5, '#55403a55');
    oval(c, 0, 2, 27, 4, '#55403a50');
    // Charging: the kicker winds the leg back as power rises. Past the peak the leg cramps and
    // shakes and power falls; that is why the bar swings. Hold too long and the passer-by turns round.
    const charging = f.phase === 'power';
    const rising = charging && Math.floor(f.time / .85) % 2 === 0;
    const cramp = charging && !rising;
    const shake = cramp ? Math.sin(t * 70) * 2.6 : 0;
    const suspicion = charging ? f.time / NOTICE_TIME : 0;
    // Body language is the angle gauge: aiming high, the kicker leans back further.
    const lean = (f.angle - 45) / 30 * .3;
    drawPerson(c, -81 - 10 * wind + shake, 0, { pose: 'idle', kicker: true, shoe: this.shoe, scale: 1.23, time: t + wind * .5, rot: -.14 - wind * .3 - lean + shake * .01, wind, face: this.face('kicker') });
    if (wind > .6) {
      // Straining: steam off the head.
      for (let i = 0; i < 3; i++) {
        const k = (t * 1.6 + i / 3) % 1;
        c.save(); c.globalAlpha = (1 - k) * (wind - .6) / .4;
        oval(c, -74 - 18 * wind + i * 9 - 8, -112 - k * 26, 4 + k * 5, 3 + k * 4, '#fff7e5');
        c.restore();
      }
    }
    // The passer-by's rear senses something: one cold drop of sweat.
    if (charging && suspicion > .15 && suspicion <= .8) {
      const k = (t * 1.1) % 1;
      c.save(); c.globalAlpha = 1 - k * k;
      polygon(c, [-17, -52 + k * 16, -20, -45 + k * 16, -17, -42 + k * 16, -14, -45 + k * 16], '#8fc4dc', INK, .8);
      c.restore();
    }
    drawPerson(c, suspicion > .8 ? -4 : 0, 0, { pose: 'phone', scale: 1.14, time: t, variant: this.variant(f), face: this.victim ? this.face('victim') : null, rot: suspicion > .8 ? -.12 : 0 });
    if (charging) {
      if (rising && wind > .86) lettering(c, ['NOW!', '今だ！', '就是现在！'][lang], -96, -128, 24, 120, GOLD, INK, true);
      if (cramp) {
        lettering(c, ['CRAMP!', '足がつる！', '腿抽筋了！'][lang], -96, -128, 18, 120, PAPER, INK, true);
        for (let i = 0; i < 3; i++) oval(c, -60 + i * 9, -120 + ((t * 40 + i * 13) % 26), 2.4, 3.6, '#7fb3c8');
      }
      // The passer-by starts to sense it: a question mark, then a startled one.
      if (suspicion > .45) lettering(c, suspicion > .8 ? '！？' : '？', 30, -176, suspicion > .8 ? 30 : 22, 60, suspicion > .8 ? RED : PAPER, INK, false);
    }
    // Where the kick will send them: always on show, brighter while it is being changed.
    if (f.phase !== 'title') this.aimDots(f, Math.max(charging ? 1 : .8, Math.min(1, (this.aimShownUntil - this.time) / .3)));
    // Name and body card over the passer-by while aiming.
    const name = this.victim?.name ?? this.castName;
    if (name) this.nameTag(name, -26, -206, 1);
    if (this.castLine && f.phase === 'angle') this.statTag(this.castLine, -26, -182);
    if (f.phase === 'power' && wind > .84) {
      c.save();
      c.globalAlpha = (wind - .84) / .16;
      for (let i = 0; i < 5; i++) line(c, -147 - i * 3, -13 - i * 9, -130 - i * 4, -9 - i * 8, RED, 1.6);
      c.restore();
    }
  }

  /**
   * Kick angle for a mouse pointing at (px, py) in canvas CSS pixels: the direction from the
   * gauge's pivot, so the needle points straight at the cursor. Null before the first frame.
   */
  aimAt(px: number, py: number): number | null {
    const v = this.view;
    if (!v) return null;
    const ox = (AIM_X - v.left) * v.z, oy = v.ground + AIM_Y * v.z;
    const dx = Math.abs(px - ox), dy = oy - py;
    if (Math.hypot(dx, dy) < 12) return null;
    return Math.atan2(Math.max(0, dy), dx) * 180 / Math.PI;
  }



  /**
   * How much bigger than world scale to draw things when the camera pulls back. Partial on
   * purpose: the flyer does shrink with distance, so the view reads as far and high.
   */
  private hero(power = 1): number {
    const z = this.view?.z ?? this.baseZ;
    return clamp(this.baseZ / z, 1, 5) ** power;
  }

  /** Flyer scale: shrinks with the camera but never below ~44 px tall on screen. */
  private flyerScale(): number {
    const z = this.view?.z ?? this.baseZ;
    return Math.max(.79 * this.hero(.35), 44 / (84 * z));
  }

  private action(f: Flight, v: View): void {
    const c = this.c;
    const hero = this.hero(.35);
    // The passer-by keeps their street size through the hit, then shrinks into the distance.
    const settle = f.phase === 'flight' ? clamp(f.time / .2, 0, 1) : 1;
    const scale = this.flyerScale() * settle + 1.14 * (1 - settle);
    const y = -lift(f.y);
    const flying = f.phase === 'flight';
    const frozen = flying && f.hitStop > 0 && f.time < .03;
    const look = this.look(f);
    const pose = look.pose;
    if (v.ground <= v.h + 10) {
      const close = 1 / (1 + lift(f.y) / 105);
      c.save(); c.globalAlpha = .42 * close;
      oval(c, f.x, 2, 18 + 15 * close, 3 + 2 * close, '#5b423b'); c.restore();
    }
    for (const actor of this.launched) {
      const air = Math.max(0, actor.vy * actor.age - .5 * GRAVITY * actor.age ** 2);
      const duration = 2 * actor.vy / GRAVITY;
      drawPerson(c, actor.x + actor.vx * Math.min(actor.age, duration), -air, {
        scale: .72 * hero, pose: actor.age < duration ? 'fly' : 'skid', rot: actor.age < duration ? .24 + actor.age * 6.2 : 0,
        variant: actor.variant, time: actor.age, alpha: clamp((duration + .3 - actor.age) / .3, 0, 1),
      });
    }
    if (flying) {
      for (const stamp of this.trail) {
        if (Math.hypot(stamp.x - f.x, stamp.y - lift(f.y)) < 20) continue;
        const fade = 1 - (this.time - stamp.time) / .21;
        if (pose !== 'fly') continue;
        drawPerson(c, stamp.x, -stamp.y, { scale: scale * (.82 + .13 * fade), pose: 'fly', rot: stamp.rot,
          variant: this.variant(f), time: stamp.time, alpha: fade * .28 });
      }
    }
    let deformation = f.phase === 'skid' ? -.26 * Math.exp(-f.time * 9) : 0;
    for (const hit of this.hits) {
      if (hit.age < .26 && (hit.kind === 'kick' || hit.kind === 'super' || FOLLOW.has(hit.kind))) {
        const t = hit.age / .26;
        deformation += Math.sin(t * TAU - .45) * (1 - t) * Math.min(.27, hit.strength * .018);
      }
      this.kicker(hit);
    }
    if (frozen) deformation = -.08 + Math.sin(this.time * 55) * .06;
    // A bounce flattens them on the ground, then they stretch as they spring away.
    if (flying && this.squash < .3) deformation += this.squash < .05 ? -.34 : .22 * Math.sin((this.squash - .05) / .25 * Math.PI) * (1 - this.squash / .3);
    this.aftermath(f);
    this.drawGhosts(v);
    this.kickFx(v);
    this.flightFx(f, scale);
    this.drawSights(v);
    // Keep the impact frame clean: the follow-up ring and prompt appear just after it.
    if (flying && !f.followed && f.time > .15) this.timingRing(f, scale);
    if (flying && !f.followed && f.time > .15) this.tapPrompt(f, scale);
    if (flying && (f.canSpring || f.armed) && f.fall < .9) this.bounceRing(f, scale);
    // Small on screen: an ink ring and a pointer so the eye finds the flyer at once.
    const onScreen = 84 * scale * v.z;
    if (flying && onScreen < 70) {
      const k = 1 / v.z;
      this.c.save();
      this.c.globalAlpha = .9;
      this.c.beginPath(); this.c.arc(f.x, y - 42 * scale, 30 * k, 0, TAU);
      this.c.strokeStyle = RED; this.c.lineWidth = 3 * k; this.c.stroke();
      polygon(this.c, [f.x - 8 * k, y - 42 * scale - 44 * k, f.x + 8 * k, y - 42 * scale - 44 * k, f.x, y - 42 * scale - 32 * k], RED, PAPER, 1.5 * k);
      this.c.restore();
    }
    const face = this.victim ? this.face('victim') : null;
    if (this.landing && !flying && f.phase !== 'skid') drawLanding(c, this.landing, f.x, scale, this.time, { variant: this.variant(f), face });
    else this.actor(f.x, y, deformation, { scale, pose, rot: look.rot, time: look.time, variant: this.variant(f), face });
    if (this.victim && f.phase !== 'flight') this.nameTag(this.victim.name, f.x, y - 92, .8);
    // What they shout as the kick lands: each passer-by has their own.
    const k = this.kick;
    if (k && flying && k.age < .8 && !this.hits.some(h => h.kind === 'super' && h.age < .29)) {
      const words = k.power < .25 ? ['…Huh?', '…え？', '……诶？'][this.lang] : (this.victim ? SCREAMS[6] : SCREAMS[k.variant % 6])[this.lang];
      const s = .62 * hero / Math.max(.45, v.z / this.baseZ) ** .5;
      c.save(); c.globalAlpha = clamp((.8 - k.age) / .2, 0, 1);
      speech(c, f.x - 58 * scale, y - (132 + Math.min(1, k.age / .1) * 10) * scale, s * (1 + .3 * Math.max(0, 1 - k.age / .12)), words);
      c.restore();
    }
    for (const dot of this.dots) {
      const t = dot.age / dot.life;
      c.globalAlpha = (1 - t) * (dot.dust ? .65 : .92);
      const size = dot.size * (dot.dust ? .6 + t : 1 - t * .35);
      oval(c, dot.x, -dot.y, size * hero * (dot.dust ? 1.36 : 1), size * hero, dot.color);
    }
    c.globalAlpha = 1;
  }

  /** The aim: a fat ink arrow from the rear, longer as power charges, red in the sweet band. */
  /** Shockwave rings, the curved smear of the kicking leg, and the spinning phone. */
  private kickFx(v: View): void {
    const c = this.c;
    const h = this.hero(.35);
    for (const s of this.shocks) {
      const k = s.age / .45;
      c.save();
      c.globalAlpha = (1 - k) * .9;
      c.beginPath(); c.ellipse(s.x, -s.y, (14 + 90 * k) * s.size * h, (10 + 60 * k) * s.size * h, -.3, 0, TAU);
      c.strokeStyle = INK; c.lineWidth = (6 - 5 * k) * h; c.stroke();
      c.strokeStyle = PAPER; c.lineWidth = (2.5 - 2 * k) * h; c.stroke();
      c.restore();
    }
    if (this.smear) {
      const m = this.smear, k = m.age / .22;
      c.save();
      c.globalAlpha = 1 - k;
      // A fat crescent sweeping up from behind into the rear, like a brush stroke.
      c.beginPath();
      c.moveTo(m.x - 95, -m.y + 30);
      c.quadraticCurveTo(m.x - 70, -m.y - 30 - 30 * m.power, m.x - 4, -m.y - 6);
      c.quadraticCurveTo(m.x - 58, -m.y - 12, m.x - 80, -m.y + 34);
      c.closePath();
      c.fillStyle = m.power > .9 ? RED : INK; c.fill();
      c.restore();
    }
    if (this.phone) {
      const p = this.phone;
      c.save();
      c.restore();
      drawItem(c, p.x, -p.y, 1.15 * h, this.kick?.variant ?? 0, p.rot);
      c.save();
      // A little surprise mark while it hangs there.
      if (p.age > .2 && p.age < .75) lettering(c, '?', p.x + 16 * h, -p.y - 14 * h, 13 * h, 30, PAPER, INK, false);
      c.restore();
    }
  }



  /**
   * Manga close-up: when the camera has pulled far back, a slanted panel shows the flyer big,
   * screaming, with speed lines. The main view keeps the sense of height and distance.
   */
  private closeUp(f: Flight, v: View): void {
    const far = this.baseZ / v.z;
    const k = clamp((far - 1.7) / .8, 0, 1);
    if (f.phase !== 'flight' || k <= 0) return;
    const c = this.c;
    const portrait = v.h > v.w * 1.15;
    const pw = Math.min(v.w * (portrait ? .42 : .26), 210), ph = pw * .82;
    // Below the distance and the "passed …" banner, on the side the flight is heading.
    const px = v.w - pw - 14, py = Math.min(v.h * .2, 150) + (portrait ? 120 : 84);
    c.save();
    c.globalAlpha = k;
    c.translate(px + pw / 2, py + ph / 2);
    c.rotate(.035);
    // Panel: paper, speed lines from the left, thick ink frame with an offset shadow.
    c.fillStyle = INK; c.fillRect(-pw / 2 + 5, -ph / 2 + 5, pw, ph);
    c.fillStyle = '#fff6df'; c.fillRect(-pw / 2, -ph / 2, pw, ph);
    c.save();
    c.beginPath(); c.rect(-pw / 2, -ph / 2, pw, ph); c.clip();
    for (let i = 0; i < 16; i++) {
      const yy = -ph / 2 + noise(i * 3.7) * ph;
      const xx = ((this.time * 900 + noise(i) * pw * 2) % (pw * 1.6)) - pw;
      line(c, xx, yy, xx + 40 + noise(i + 2) * 50, yy, '#281f2566', 1 + noise(i + 9) * 2.4);
    }
    rays(c, pw * .12, 0, pw, ph, 46, false);
    const look = this.look(f);
    drawPerson(c, pw * .08, ph * .42, { pose: look.pose, scale: ph / 120, time: look.time,
      rot: look.pose === 'fly' && !f.followed ? .35 + Math.sin(this.time * 9) * .12 : look.pose === 'ball' ? this.time * 9 : look.rot,
      variant: this.variant(f), face: this.victim ? this.face('victim') : null });
    c.restore();
    c.strokeStyle = INK; c.lineWidth = 3.5; c.strokeRect(-pw / 2, -ph / 2, pw, ph);
    c.restore();
  }




  private aimDots(f: Flight, alpha: number): void {
    const c = this.c;
    const rad = f.angle * DEG;
    const speed = 300 + 650 * (f.phase === 'power' ? Math.max(.35, f.power) : .5);
    const vx = Math.cos(rad) * speed, vy = Math.sin(rad) * speed;
    const hot = f.angle >= 35 && f.angle <= 50;
    // The line grows with the charge.
    const n = f.phase === 'power' ? 4 + Math.round(5 * f.power) : 5;
    for (let i = 0; i < n; i++) {
      const t = .035 + i * .028;
      const x = AIM_X + vx * t, y = AIM_Y - (vy * t - .5 * GRAVITY * t * t);
      c.globalAlpha = alpha * (1 - i / (n + 2));
      const r = 5.2 - i * .28;
      oval(c, x, y, r + 1.6, r + 1.6, INK);
      oval(c, x, y, r, r, hot ? GOLD : PAPER);
      oval(c, x, y, r * .5, r * .5, hot ? RED : INK);
    }
    c.globalAlpha = 1;
  }

  /** Big "TAP!" over the ring while a follow-up is available, pulsing harder near the apex. */
  private tapPrompt(f: Flight, scale: number): void {
    const near = 1 - Math.min(1, Math.abs(f.vy) / GRAVITY);
    const pulse = 1 + Math.sin(this.time * 14) * .08 * (1 + near);
    const left = f.followsLeft > 1 ? ` ×${f.followsLeft}` : '';
    const k = scale / .79;
    lettering(this.c, ['TAP!', 'タップ！', '点！'][this.lang] + left, f.x, -lift(f.y) - 42 * scale - 74 * k, 20 * pulse * k, 120 * k, near > .85 ? GOLD : PAPER, INK, true);
  }

  /** Horizontal ink streaks across the screen, more and longer the faster the flight. */
  private speedLines(f: Flight, v: View): void {
    const speed = Math.hypot(f.vx, f.vy);
    if (f.phase !== 'flight' || speed < 380) return;
    const c = this.c;
    const n = Math.min(26, Math.floor((speed - 380) / 28));
    const fy = v.ground - (lift(f.y) + 40) * v.z;
    c.save();
    for (let i = 0; i < n; i++) {
      const y = noise(i * 7.3) * v.h;
      if (Math.abs(y - fy) < 55) continue;
      const len = 40 + speed * .09 * (.5 + noise(i + 3));
      const x = v.w - ((this.time * speed * 1.6 + noise(i * 3.1) * (v.w + 300)) % (v.w + 300)) + 150;
      c.globalAlpha = .18 + .25 * noise(i + 11);
      line(c, x, y, x + len, y, INK, 1.2 + noise(i + 5) * 2.2);
    }
    c.restore();
  }

  /** Live distance in big lettering, plus the "passed …!" banner. */
  private distanceBoard(f: Flight, v: View, lang: number): void {
    if (f.phase !== 'flight' && f.phase !== 'skid' && f.phase !== 'dizzy') return;
    const unit = clamp(Math.min(v.w / 490, v.h / 280), .7, 1.5);
    const top = Math.min(v.h * .2, 150) + 30 * unit;
    lettering(this.c, `${(f.x / 100).toFixed(1)} ${lang === 2 ? '公里' : 'km'}`, v.w / 2, top, 38 * unit, v.w * .8, PAPER, INK, true);
    if (this.grade && f.phase === 'flight' && f.time < 1.3) {
      const g = this.grade;
      const mark = (q: number) => q > .85 ? '◎' : q > .5 ? '○' : '△';
      const aq = 1 - Math.min(1, Math.max(0, Math.abs(g.angle - 42.5) - 7.5) / 15);
      const text = [`Angle ${mark(aq)} · Power ${mark(g.power)}`, `角度${mark(aq)}・パワー${mark(g.power)}`, `角度${mark(aq)} · 力量${mark(g.power)}`][lang];
      this.c.save();
      this.c.globalAlpha = Math.min(1, (1.3 - f.time) / .3);
      this.c.translate(v.w / 2, top + 30 * unit); this.c.rotate(-.04);
      lettering(this.c, text, 0, 0, 16 * unit, v.w * .8, PAPER, RED, false);
      this.c.restore();
    }
    // Altitude takes the line back once the grade stamp has gone.
    if (f.phase === 'flight' && f.y > 30 && !(this.grade && f.time < 1.3)) {
      // Altitude in the same units: 100 world units = 1 km.
      const alt = f.y >= 100 ? `${(f.y / 100).toFixed(1)} km` : `${Math.round(f.y * 10)} m`;
      lettering(this.c, `${['ALT', '高度', '高度'][lang]} ${alt}`, v.w / 2, top + 30 * unit, 15 * unit, v.w * .6, PAPER, INK, false);
    }
    if (this.banner) {
      const k = this.banner.age;
      this.c.save();
      this.c.globalAlpha = clamp((1.4 - k) / .3, 0, 1);
      this.c.translate(v.w / 2, top + 62 * unit + Math.max(0, .15 - k) * 120);
      this.c.rotate(-.04);
      lettering(this.c, this.banner.text, 0, 0, 22 * unit, v.w * .8, GOLD, INK, true);
      this.c.restore();
    }
  }

  private variant(f: Flight): number {
    return f.cast;
  }

  /** Height, weight and how well they fly, under the name tag. */
  private statTag(textLine: string, x: number, y: number): void {
    const c = this.c;
    c.save();
    c.font = `700 9px ${display()}`;
    const w = Math.min(190, c.measureText(textLine).width + 14);
    c.fillStyle = INK; c.fillRect(x - w / 2, y - 8, w, 16);
    c.fillStyle = PAPER; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(textLine, x, y + .5, w - 8);
    c.restore();
  }

  /** A small paper tag with the player's name, like a race bib. */
  private nameTag(name: string, x: number, y: number, s: number): void {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.font = `800 13px ${display()}`;
    const w = Math.min(150, c.measureText(name).width + 18);
    c.fillStyle = PAPER; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.rect(-w / 2, -12, w, 24); c.fill(); c.stroke();
    polygon(c, [-5, 12, 5, 12, 0, 19], INK);
    c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(name, 0, 1, w - 10);
    c.restore();
  }

  private drawGhosts(v: View): void {
    const now = this.time;
    for (const [id, g] of this.ghosts) {
      if (now - g.seen > 6) { this.ghosts.delete(id); continue; }
      // Ease toward the last reported spot; updates arrive about every 50-100 ms.
      g.x += (g.tx - g.x) * .25; g.y += (g.ty - g.y) * .25; g.r += (g.tr - g.r) * .25;
      if (g.x < v.left - 200 || g.x > v.left + v.w / v.z + 200) continue;
      drawPerson(this.c, g.x, -lift(g.y), { scale: .7, pose: g.y > 2 ? 'fly' : 'dizzy', rot: g.y > 2 ? g.r : 0, variant: g.variant, time: now, alpha: .42 });
      this.c.save(); this.c.globalAlpha = .8;
      this.nameTag(g.name, g.x, -lift(g.y) - 82, .7);
      this.c.restore();
    }
  }

  /** Record a race peer's reported position (world units, same as the flight). */
  ghost(id: string, name: string, variant: number, x: number, y: number, r: number): void {
    const g = this.ghosts.get(id);
    if (g) Object.assign(g, { tx: x, ty: y, tr: r, seen: this.time });
    else this.ghosts.set(id, { x, y, r, tx: x, ty: y, tr: r, name, variant, seen: this.time });
  }

  private actor(x: number, y: number, stretch: number, options: PersonOptions): void {
    const c = this.c;
    const rot = options.rot ?? 0;
    const pivot = 42 * (options.scale ?? 1);
    c.save();
    c.translate(x, y - pivot);
    c.rotate(rot);
    c.scale(1 - stretch * .61, 1 + stretch);
    // Keep grounded poses pinned to their soles during squash.
    drawPerson(c, 0, options.pose === 'fly' ? pivot : pivot / (1 + stretch), { ...options, rot: 0 });
    c.restore();
  }

  private kicker(hit: Hit): void {
    const c = this.c;
    const follow = FOLLOW.has(hit.kind);
    if ((!follow && hit.kind !== 'kick' && hit.kind !== 'super') || hit.age > (follow ? .26 : .34)) return;
    const k = hit.age / (follow ? .26 : .34);
    const hk = this.hero(.35);
    const x = hit.x - (72 + k * 32) * hk;
    const y = -lift(hit.y) + k * k * (follow ? 80 : 0) * hk;
    if (follow) {
      c.save();
      c.globalAlpha = (1 - k) * .8;
      for (let i = 0; i < 7; i++) {
        const yy = y - 53 - i * 6;
        polygon(c, [x - 12 + i * 4, yy, x - 126 + i * 5, yy + 10, x - 15, yy + 3], i % 2 ? INK : RED);
      }
      c.restore();
      drawPerson(c, x, y, { pose: 'kick', kicker: true, shoe: this.shoe, time: this.time, scale: 1.02 * hk, alpha: (1 - k) * .58, rot: -.14, face: this.face('kicker') });
      c.save(); c.globalAlpha = 1 - k;
      c.translate(hit.x - (16 + k * 56) * hk, y - 64 * hk);
      c.rotate(-.48);
      drawShoe(c, 0, 0, (1.2 - k * .3) * hk, this.shoe);
      c.restore();
    }
  }

  /** How the flyer looks right now: struck, tucked into a ball, lounging at the top, flailing down. */
  private look(f: Flight): { pose: NonNullable<PersonOptions['pose']>; rot: number; time: number } {
    if (f.phase !== 'flight') return { pose: f.phase === 'skid' ? 'skid' : 'dizzy', rot: 0, time: f.time };
    // Still on the phone until the foot arrives.
    if (this.swing) return { pose: 'phone', rot: 0, time: this.time };
    if (f.time < .1) return { pose: 'hit', rot: -.1 - f.time * 3, time: this.time };
    // While a follow-up kick is on offer, the spin shows which way the rear faces: leave it alone.
    if (!f.followed || f.y < 60) return { pose: 'fly', rot: f.rot, time: f.time };
    if (f.vy > 140) return { pose: 'ball', rot: this.time * 13, time: f.time };
    if (f.vy > -140 && f.y > 150) return { pose: 'chill', rot: -1.3 + Math.sin(this.time * 2.2) * .08, time: this.time };
    return { pose: 'fly', rot: 1.05 + Math.sin(this.time * 17) * .22, time: this.time * 1.9 };
  }

  /** The kicker holds the kick through the gag frame, at the take-off spot. */
  private aftermath(f: Flight): void {
    const s = this.swing;
    if (s) {
      // The swing: the wound-up leg whips down and through, the body lunging after it.
      const u = s.age / SWING, hk = this.hero(.35), face = this.face('kicker');
      if (u < .5) {
        const w = s.power * (1 - u / .5);
        drawPerson(this.c, (-81 - 10 * w) * hk, 0, { pose: 'idle', kicker: true, shoe: this.shoe, scale: 1.23 * hk, time: this.time, rot: -.14 - w * .3, wind: w, face });
      } else {
        const q = (u - .5) / .5;
        drawPerson(this.c, (-88 + 8 * q) * hk, 0, { pose: 'kick', kicker: true, shoe: this.shoe, time: this.time, scale: 1.19 * hk, rot: -.06 + .3 * q, face });
      }
      return;
    }
    const k = this.kick;
    if (!k || f.phase !== 'flight' || k.age > .34) return;
    const hk = this.hero(.35);
    drawPerson(this.c, -80 * hk, 0, { pose: 'kick', kicker: true, shoe: this.shoe, time: this.time, scale: 1.19 * hk, rot: .24, face: this.face('kicker') });
  }

  /**
   * "Meanwhile, back where it happened": a small manga panel. The camera has already left with
   * the flyer, so this is where the kicker's reaction, the shoes and the hanging item are seen.
   */
  private afterPanel(f: Flight, v: View): void {
    const k = this.kick;
    // Gone before the first touchdown: the bounce needs that corner of the screen.
    if (!k || f.phase !== 'flight' || k.age < .36 || k.age > 2.5 || f.springs + f.skips > 0 || (f.followed && f.vy < 0 && f.fall < 1.1)) return;
    const c = this.c, t = this.time, L = this.lang;
    const portrait = v.h > v.w * 1.15;
    const pw = Math.min(v.w * (portrait ? .42 : .24), 190), ph = pw * .82;
    const px = 12, py = v.h - ph - Math.max(64, v.h * .115);
    const face = this.face('kicker');
    c.save();
    // Cuts in and out like a panel; a slow fade would let the ink shadow show through as grey.
    c.globalAlpha = k.age < .42 ? .6 : 1;
    c.translate(px + pw / 2, py + ph / 2);
    c.rotate(-.035);
    c.fillStyle = INK; c.fillRect(-pw / 2 + 5, -ph / 2 + 5, pw, ph);
    c.fillStyle = '#fff6df'; c.fillRect(-pw / 2, -ph / 2, pw, ph);
    c.save();
    c.beginPath(); c.rect(-pw / 2, -ph / 2, pw, ph); c.clip();
    const s = pw / 236;
    c.translate(pw * .17, ph / 2 - 14 * s); c.scale(s, s);
    c.lineCap = c.lineJoin = 'round';
    line(c, -200, 1, 200, 1, INK, 2);
    const a = k.age - .36;
    if (k.power >= .25) {
      // Kicked clean out of their shoes, and whatever they were holding hangs there a moment.
      drawShoe(c, -8, -5, .8, this.shoe); drawShoe(c, 10, -5, .8, this.shoe);
      const fall = Math.max(0, k.age - .95);
      const iy = Math.min(-10, -66 + 700 * fall * fall);
      drawItem(c, 30, iy + (fall ? 0 : Math.sin(t * 30) * 1.2), 1.25, k.variant, fall ? Math.min(1.4, fall * 6) : 0);
      if (!fall) lettering(c, '?', 48, -80, 16, 30, PAPER, INK, false);
    }
    if (k.cramp) {
      // The cramp wins: flat on the back, the leg still twitching.
      drawPerson(c, -78, -6, { pose: 'kick', kicker: true, shoe: this.shoe, time: t * 3, scale: 1.1, rot: -1.45 + Math.sin(t * 40) * .03, face });
      lettering(c, ['CRAMP…', 'つった…', '抽筋了…'][L], 4, -96, 19, 130, INK, PAPER, false);
    } else if (k.power < .25) {
      // Barely a tap, and it hurt the kicker more.
      drawPerson(c, -74, -Math.abs(Math.sin(t * 9)) * 9, { pose: 'ouch', kicker: true, shoe: this.shoe, time: t, scale: 1.1, face });
      lettering(c, ['OW OW', 'いててっ', '疼疼疼'][L], -2, -128, 19, 130, INK, PAPER, false);
    } else if (k.power > .9) {
      // Holds the pose, and the kicker's own shoe sails off too.
      drawPerson(c, -78, 0, { pose: 'kick', kicker: true, shoe: this.shoe, time: t, scale: 1.1, face });
      c.save();
      c.translate(-14 + a * 120, -66 - a * 260 + a * a * 330); c.rotate(a * 11);
      drawShoe(c, 0, 0, 1.1, this.shoe);
      c.restore();
      starburst(c, -24, -104, 9 + Math.sin(t * 12) * 3, GOLD);
    } else {
      // Shading the eyes, watching them go.
      drawPerson(c, -78, 0, { pose: 'idle', kicker: true, shoe: this.shoe, time: t, scale: 1.1, rot: .06, face });
      lettering(c, ['Whoa.', 'おお〜', '哦哦～'][L], -4, -128, 19, 130, INK, PAPER, false);
    }
    c.restore();
    c.strokeStyle = INK; c.lineWidth = 3.5; c.strokeRect(-pw / 2, -ph / 2, pw, ph);
    // The panel's caption box.
    const tag = ['Meanwhile…', 'その頃…', '与此同时…'][L];
    c.font = '800 11px system-ui, sans-serif';
    const tw = c.measureText(tag).width + 12;
    c.fillStyle = INK; c.fillRect(-pw / 2, -ph / 2, tw, 19);
    c.fillStyle = '#fff6df'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(tag, -pw / 2 + 6, -ph / 2 + 10);
    c.restore();
  }

  /** An airborne encounter, placed ahead on the flight path so the flyer sails past it. */
  private meet(kind: SightKind, f: Flight): void {
    this.seen.add(kind);
    const v = this.view;
    if (!v || f.vx < 120) return;
    const dx = v.w * .62 / v.z;
    const t = dx / f.vx;
    const y = Math.max(40, f.y + f.vy * t - .5 * GRAVITY * t * t);
    // Below the flight line: the distance and the close-up panel own the space above it.
    this.sights.push({ kind, x: f.x + dx, y: Math.max(60 / v.z, lift(y) - 120 / v.z), age: 0 });
    this.onGag?.(`sight:${kind}`);
  }

  private drawSights(v: View): void {
    const c = this.c;
    // A steady size on screen, whatever the camera is doing.
    const s = clamp(v.w / 400, .85, 1.35) * 1.3 / v.z;
    for (const g of this.sights) {
      const sx = (g.x - v.left) * v.z;
      if (sx < -160 || sx > v.w + 160) continue;
      c.save();
      c.translate(g.x, -g.y - Math.sin(this.time * 3 + g.x) * 5 * s);
      c.scale(s, s);
      c.lineCap = c.lineJoin = 'round';
      drawSight(c, g.kind, this.time);
      c.restore();
      // The line pops as the flyer comes level.
      if (sx < v.w * .82) speech(c, g.x - 14 * s, -g.y - 62 * s, .5 * s, SIGHT_WORDS[g.kind][this.lang]);
    }
  }

  /** Live commentary: a small strip at the bottom, one line at a time. */
  private commentary(v: View, lang: number): void {
    const cap = this.caption;
    if (!cap) return;
    const c = this.c;
    const unit = clamp(v.w / 400, .85, 1.3);
    const tag = ['LIVE', '実況', '实况'][lang];
    c.save();
    c.globalAlpha = clamp(Math.min(cap.age / .15, (2.4 - cap.age) / .3), 0, 1);
    c.font = `800 ${14 * unit}px system-ui, sans-serif`;
    const tw = Math.min(v.w - 86 * unit, c.measureText(cap.text).width);
    c.font = `800 ${11 * unit}px system-ui, sans-serif`;
    const gw = c.measureText(tag).width + 12 * unit;
    const w = gw + tw + 22 * unit, h = 28 * unit;
    const x = (v.w - w) / 2, y = v.h - h - Math.max(18, v.h * .045);
    c.fillStyle = INK; c.fillRect(x + 3, y + 3, w, h);
    c.fillStyle = '#fff7e5'; c.fillRect(x, y, w, h);
    c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(x, y, w, h);
    c.fillStyle = RED; c.fillRect(x, y, gw, h);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#fff7e5'; c.fillText(tag, x + gw / 2, y + h / 2 + 1);
    c.font = `800 ${14 * unit}px system-ui, sans-serif`;
    c.fillStyle = INK; c.fillText(cap.text, x + gw + (w - gw) / 2, y + h / 2 + 1, tw);
    c.restore();
  }

  /** Which landing picture this round ended with, as a key for the share image. */
  get shotKey(): string {
    return `${this.shotSea ? 'river' : this.landing === 'highrise' ? 'houses' : this.landing ?? 'street'}-${this.shotCast}`;
  }
  private shotCast = 0;
  private shotSea = false;

  /** Paint the landing picture on the result page (or, with a zone given, any landing for export). */
  shot(target: HTMLCanvasElement, f: Flight | null, lang: number, sea = false, zone: Zone | null = this.landing, cast = f ? this.variant(f) : 0): void {
    // The map says they came down in the sea: show water, whatever the ground looked like.
    if (sea) zone = 'river';
    this.shotSea = sea;
    const w = target.clientWidth || target.width, h = target.clientHeight || target.height;
    if (!w || !h) return;
    const dpr = f ? clamp(window.devicePixelRatio || 1, 1, 2) : 1;
    if (target.width !== Math.round(w * dpr)) target.width = Math.round(w * dpr);
    if (target.height !== Math.round(h * dpr)) target.height = Math.round(h * dpr);
    const c = target.getContext('2d');
    if (!c) return;
    if (f) this.shotCast = ((cast % 6) + 6) % 6;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const face = f && this.victim ? this.face('victim') : null;
    drawShot(c, w, h, zone, f ? this.time : .4, { variant: cast, face }, f ? (sea ? SEA : zone ? LANDED[zone] : STUCK)[pickLang(lang)] : undefined);
  }

  /** What this round may add to the collection: the ground they landed on and the sights met. */
  get found(): { zone: string | null; sights: string[] } {
    return { zone: this.landing === 'highrise' ? 'houses' : this.landing, sights: [...this.seen].filter(k => k !== 'landed' && k !== 'apex') };
  }

  /** Charging: the screen closes in, lines rush to the kicking leg, and a glint marks the peak. */
  private chargeFx(f: Flight, v: View): void {
    if (f.phase !== 'power') return;
    const c = this.c, p = f.power, { w, h } = v;
    const late = f.time > .85;
    const cx = (-78 - v.left) * v.z, cy = v.ground - 44 * v.z;
    c.save();
    // Darkened edges pull the eye to the pair.
    const shade = c.createRadialGradient(cx + 40 * v.z, cy, Math.min(w, h) * .32, cx + 40 * v.z, cy, Math.hypot(w, h) * .75);
    shade.addColorStop(0, 'rgba(40,31,37,0)'); shade.addColorStop(1, `rgba(40,31,37,${(.68 * p).toFixed(3)})`);
    c.fillStyle = shade; c.fillRect(0, 0, w, h);
    // Lines streaming in toward the leg: more of them, longer and faster as the power builds.
    const n = Math.round(8 + 20 * p);
    const hot = p > .9 && !late;
    for (let i = 0; i < n; i++) {
      const a = TAU * (i + noise(i + 60) * .7) / n;
      // Leave the passer-by's side clear: no streaks across their face.
      if (Math.cos(a) > .35) continue;
      const k = (this.time * (1.6 + 2.4 * p) + noise(i + 90)) % 1;
      const r1 = (58 + 190 * (1 - k)) * v.z, len = (14 + 40 * p) * (.5 + noise(i + 30)) * v.z;
      const x1 = cx + Math.cos(a) * r1, y1 = cy + Math.sin(a) * r1 * .85, x2 = cx + Math.cos(a) * (r1 + len), y2 = cy + Math.sin(a) * (r1 + len) * .85;
      const wide = (1.6 + 2.6 * p * noise(i + 5)) * Math.max(1, v.z * .7);
      c.globalAlpha = Math.min(1, k * 4) * Math.min(1, (1 - k) * 5) * (.45 + .55 * p) * (late ? .5 : 1);
      // Ink under paper, so the streaks read against the busy shopfront.
      line(c, x1, y1, x2, y2, INK, wide + 2.6);
      line(c, x1, y1, x2, y2, hot ? (i % 3 ? GOLD : RED) : i % 4 === 0 ? GOLD : PAPER, wide);
    }
    // The glint: a four-point star that snaps open the instant the power turns ripe.
    const g = (this.time - this.sweetAt) / .32;
    if (g >= 0 && g < 1) {
      const r = (16 + 70 * Math.sin(g * Math.PI)) * clamp(w / 375, .8, 1.4), gx = cx - 46 * v.z, gy = cy + 30 * v.z;
      c.globalAlpha = 1 - g * g;
      c.translate(gx, gy); c.rotate(g * .8);
      polygon(c, [0, -r, r * .16, -r * .16, r, 0, r * .16, r * .16, 0, r, -r * .16, r * .16, -r, 0, -r * .16, -r * .16], PAPER, GOLD, 2.5);
    }
    c.restore();
  }

  /** Around the flyer, in world space: ground dust, wind streaks, re-entry glow, the apex glint. */
  private flightFx(f: Flight, scale: number): void {
    const c = this.c, h = this.hero(.35);
    for (const w of this.waves) {
      const k = w.age / .6;
      c.save();
      c.globalAlpha = (1 - k) * .85;
      for (const dir of [-1, 1]) for (let i = 0; i < 4; i++) {
        const r = (8 + 5 * i) * w.size * h * (1 + k * .6);
        oval(c, w.x + dir * (14 + (90 + i * 26) * (1 - (1 - k) ** 2)) * w.size * h, -r * .7 - (i % 2) * 5 * h * k, r, r * .78, i % 2 ? '#ead7b8' : '#d9ad82');
      }
      c.restore();
    }
    const t = this.twinkle;
    if (t) {
      const k = t.age / .7, r = (10 + 40 * Math.sin(k * Math.PI)) * h;
      c.save();
      c.globalAlpha = 1 - k * k;
      // It rides with the flyer, just above their head.
      c.translate(f.x + 34 * scale, -lift(f.y) - 100 * scale); c.rotate(k * 1.2);
      polygon(c, [0, -r, r * .15, -r * .15, r, 0, r * .15, r * .15, 0, r, -r * .15, r * .15, -r, 0, -r * .15, -r * .15], PAPER, INK, 1.6 * h);
      c.restore();
    }
    if (f.phase !== 'flight' || f.hitStop > 0) return;
    // Screen direction of travel: above the street the sky is drawn stretched four times taller.
    const vy = f.vy * (f.y < SKY_FLOOR ? 1 : 4), speed = Math.hypot(f.vx, vy);
    if (speed < 320) return;
    const ux = f.vx / speed, uy = -vy / speed, px = -uy, py = ux;
    const cx = f.x, cy = -lift(f.y) - 42 * scale;
    c.save();
    const strength = Math.min(1, (speed - 320) / 700);
    for (let i = 0; i < 6; i++) {
      const off = (i - 2.5) * 13 * scale + Math.sin(this.time * 21 + i * 2.1) * 3 * scale;
      const back = (30 + 12 * Math.abs(i - 2.5)) * scale;
      const len = (26 + 90 * strength * (.5 + noise(i + Math.floor(this.time * 12)))) * scale;
      const x1 = cx - ux * back + px * off, y1 = cy - uy * back + py * off;
      c.globalAlpha = (.35 + .5 * strength) * (.55 + .45 * noise(i + 40));
      line(c, x1, y1, x1 - ux * len, y1 - uy * len, INK, 3.2 * scale);
      line(c, x1, y1, x1 - ux * len, y1 - uy * len, PAPER, 1.7 * scale);
    }
    if (f.vy < -620) {
      // Coming down hard: a hot bow wave ahead of them.
      const k = Math.min(1, (-f.vy - 620) / 500), a = Math.atan2(uy, ux);
      c.globalAlpha = .9 * k;
      c.beginPath(); c.arc(cx - ux * 6 * scale, cy - uy * 6 * scale, 56 * scale, a - 1.1, a + 1.1);
      c.strokeStyle = INK; c.lineWidth = 15 * scale; c.stroke();
      c.strokeStyle = '#f28a2e'; c.lineWidth = 11 * scale; c.stroke();
      c.beginPath(); c.arc(cx - ux * 6 * scale, cy - uy * 6 * scale, 58 * scale, a - .7, a + .7);
      c.strokeStyle = GOLD; c.lineWidth = 3.5 * scale; c.stroke();
    }
    c.restore();
  }

  /** How to kick, shown in the scene to new players, and to anyone who stands idle. */
  private coach(f: Flight, v: View, lang: number): void {
    if (f.phase === 'title') return;
    const aiming = f.phase === 'angle';
    if (!this.novice && !(aiming && f.time > 4)) return;
    const c = this.c;
    const { w, h } = v;
    const u = clamp(w / 375, .85, 1.5);
    const late = !aiming && f.time > .85;
    const ripe = !aiming && !late && f.power > .8;
    const head = aiming ? ['Press and hold', '画面を長押し', '按住屏幕不放']
      : late ? (this.tapMode ? ['Too long! Tap!', '溜めすぎ！タップ！', '蓄太久了！快点！'] : ['Too long! Let go!', '溜めすぎ！離して！', '蓄太久了！快松手！'])
      : ripe ? (this.tapMode ? ['Tap now!', 'いま！タップ！', '就是现在！点一下！'] : ['Let go now!', 'いま！指を離す！', '就是现在！松手！'])
      : ['Keep holding…', 'そのまま溜めて…', '继续按住蓄力…'];
    const sub = aiming ? ['Power builds while you hold. Let go to kick.', '押している間パワーが溜まる。離すと蹴る。', '按着就会蓄力，松手就踢出去。']
      : ['Slide up or down to change the angle', '指を上下にずらすと角度が変わる', '手指上下滑动可以调角度'];
    const y = h * .17, bw = Math.min(w - 24, 330 * u), bh = (aiming || h > w * 1.15 ? 62 : 78) * u;
    const pulse = ripe || late ? 1 + Math.sin(this.time * 16) * .05 : 1;
    // The whole move in three words, the current one lit: hold, charge, let go.
    const steps: readonly Copy[] = [['Hold', '長押し', '按住'], ['Charge', '溜める', '蓄力'], this.tapMode ? ['Tap', 'タップ', '点一下'] : ['Let go', '離す', '松手']];
    const now = aiming ? 0 : ripe || late ? 2 : 1;
    const sw = (bw - 12 * u) / 3, sy = y - bh / 2 - 15 * u;
    c.save();
    c.font = `900 ${12 * u}px ${display()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 2;
    steps.forEach((step, i) => {
      const sx = w / 2 - bw / 2 + i * (sw + 6 * u);
      c.globalAlpha = i === now ? 1 : i < now ? .9 : .55;
      c.fillStyle = i === now ? GOLD : i < now ? PAPER : '#fff5df';
      c.strokeStyle = INK;
      c.beginPath(); c.roundRect(sx, sy - 10 * u, sw, 20 * u, 10 * u); c.fill(); c.stroke();
      c.fillStyle = INK;
      c.fillText(`${i < now ? '✓' : i + 1} ${step[lang]}`, sx + sw / 2, sy + .5, sw - 8);
    });
    c.restore();
    c.save();
    c.translate(w / 2, y); c.scale(pulse, pulse);
    c.fillStyle = ripe ? RED : INK; c.strokeStyle = PAPER; c.lineWidth = 2.5;
    c.beginPath(); c.roundRect(-bw / 2, -bh / 2, bw, bh, 8 * u); c.fill(); c.stroke();
    // Plain fill: an ink outline on the ink strip would only thicken the letters.
    c.font = `900 ${21 * u}px ${display()}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = ripe ? GOLD : PAPER; c.fillText(head[lang], 0, -bh / 2 + 22 * u, bw - 20);
    c.font = `700 ${11.5 * u}px system-ui, sans-serif`; c.fillStyle = PAPER; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(sub[lang], 0, -bh / 2 + 45 * u, bw - 20);
    if (!aiming && v.h <= v.w * 1.15) {
      // The power itself (wide screens; phones have it on the deck under the street).
      const gw = bw - 36 * u, gy = bh / 2 - 15 * u, gh = 9 * u;
      c.fillStyle = '#5b4a52'; c.fillRect(-gw / 2, gy, gw, gh);
      c.fillStyle = RED; c.fillRect(gw / 2 - gw * .1, gy, gw * .1, gh);
      c.fillStyle = f.power > .9 ? GOLD : PAPER; c.fillRect(-gw / 2, gy, gw * f.power, gh);
      c.strokeStyle = PAPER; c.lineWidth = 1.5; c.strokeRect(-gw / 2, gy, gw, gh);
    }
    c.restore();
    // A finger on the screen. Aiming: it presses over and over. Charging: it stays down, and
    // when the power is ripe it springs off with an arrow, so "let go" is seen, not read.
    const k = (this.time % 1.8) / 1.8;
    const off = ripe || late ? .5 + .5 * Math.sin(this.time * 14) : 0;
    const down = !aiming ? 1 - off : k < .12 ? k / .12 : k < .72 ? 1 : k < .84 ? 1 - (k - .72) / .12 : 0;
    const tall = h > w * 1.15;
    const fx = w * (aiming ? .72 : .87), fy = h * (aiming ? (tall ? .7 : .8) : tall ? .74 : .9) + (1 - down) * (aiming ? 16 : -26) * u;
    c.save();
    c.translate(fx, fy);
    if (ripe || late) {
      const ay = -34 * u - off * 10 * u;
      c.beginPath(); c.moveTo(0, ay - 26 * u); c.lineTo(15 * u, ay - 8 * u); c.lineTo(6 * u, ay - 8 * u); c.lineTo(6 * u, ay + 8 * u); c.lineTo(-6 * u, ay + 8 * u); c.lineTo(-6 * u, ay - 8 * u); c.lineTo(-15 * u, ay - 8 * u); c.closePath();
      c.fillStyle = GOLD; c.strokeStyle = INK; c.lineWidth = 2.6; c.lineJoin = 'round'; c.fill(); c.stroke();
    }
    if (down === 1) {
      for (const d of [0, .5]) {
        const r = ((aiming ? (k - .12) / .6 * 1.6 : this.time * 1.4) + d) % 1;
        c.globalAlpha = (1 - r) * .9;
        c.beginPath(); c.arc(0, 0, (14 + r * 30) * u, 0, TAU);
        c.strokeStyle = INK; c.lineWidth = 5 * u; c.stroke();
        c.strokeStyle = GOLD; c.lineWidth = 2.6 * u; c.stroke();
      }
      c.globalAlpha = 1;
    }
    c.scale(u * (1 - .06 * down), u * (1 - .06 * down)); c.rotate(-.3);
    c.fillStyle = PAPER; c.strokeStyle = INK; c.lineWidth = 2.6; c.lineJoin = 'round';
    // Palm, then the index finger on top with its tip at the origin.
    c.beginPath(); c.roundRect(-13, 30, 40, 40, 13); c.fill(); c.stroke();
    c.beginPath(); c.roundRect(11, 24, 13, 26, 6); c.fill(); c.stroke();
    c.beginPath(); c.roundRect(-9, -8, 17, 58, 8.5); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-5, 3); c.lineTo(4, 3); c.lineWidth = 1.4; c.stroke();
    c.restore();
  }

  /**
   * Phones, while aiming and charging: the strip under the street. Where the kick starts from,
   * the angle, and one wide power bar whose last tenth is the sweet spot.
   */
  private deck(f: Flight, v: View, lang: number): void {
    const { w, h } = v;
    if (f.phase === 'title' || h <= w * 1.15) return;
    const c = this.c;
    const u = clamp(w / 375, .85, 1.4);
    const charging = f.phase === 'power';
    const p = charging ? f.power : 0;
    const late = charging && f.time > .85;
    const x0 = 16 * u, bw = w - 32 * u, by = h * .885, bh = 20 * u;
    c.save();
    c.lineJoin = 'round';
    // Start sign, in full, and the angle.
    const start = this.stops[0]?.names[lang] ?? '';
    c.textBaseline = 'middle';
    c.font = `800 ${10 * u}px ui-monospace, Menlo, monospace`;
    const tag = 'START';
    const tw = c.measureText(tag).width + 12 * u;
    c.fillStyle = RED; c.fillRect(x0, by - 34 * u, tw, 20 * u);
    c.fillStyle = PAPER; c.textAlign = 'center'; c.fillText(tag, x0 + tw / 2, by - 24 * u);
    c.font = `900 ${15 * u}px ${display()}`;
    const angle = `${f.angle.toFixed(0)}°`;
    c.textAlign = 'right'; c.lineWidth = 4 * u; c.strokeStyle = PAPER; c.fillStyle = f.angle >= 35 && f.angle <= 50 ? RED : INK;
    c.strokeText(angle, x0 + bw, by - 24 * u); c.fillText(angle, x0 + bw, by - 24 * u);
    const aw = c.measureText(angle).width + 10 * u;
    c.textAlign = 'left'; c.fillStyle = INK;
    c.strokeText(start, x0 + tw + 8 * u, by - 24 * u, bw - tw - aw - 12 * u); c.fillText(start, x0 + tw + 8 * u, by - 24 * u, bw - tw - aw - 12 * u);
    // Power bar.
    const pulse = charging && p > .9 && !late ? 1 + Math.sin(this.time * 18) * .03 : 1;
    c.translate(w / 2, by + bh / 2); c.scale(pulse, pulse); c.translate(-w / 2, -(by + bh / 2));
    c.fillStyle = INK; c.fillRect(x0 + 3 * u, by + 3 * u, bw, bh);
    c.fillStyle = '#fff5df'; c.fillRect(x0, by, bw, bh);
    c.fillStyle = '#ae292238'; c.fillRect(x0 + bw * .9, by, bw * .1, bh);
    c.fillStyle = late ? '#8a7068' : p > .9 ? GOLD : RED; c.fillRect(x0, by, bw * p, bh);
    // Tenths, so the fill reads as a measure.
    c.fillStyle = '#26201c40';
    for (let i = 1; i < 10; i++) c.fillRect(x0 + bw * i / 10 - .5, by, 1, bh);
    c.strokeStyle = INK; c.lineWidth = 2.5 * u; c.strokeRect(x0, by, bw, bh);
    c.fillStyle = RED; c.beginPath(); c.moveTo(x0 + bw * .9, by - 2 * u); c.lineTo(x0 + bw * .9 - 5 * u, by - 9 * u); c.lineTo(x0 + bw * .9 + 5 * u, by - 9 * u); c.closePath(); c.fill();
    c.font = `900 ${12 * u}px ${display()}`; c.textAlign = 'left'; c.fillStyle = p > .16 ? PAPER : INK;
    c.fillText(charging ? `${Math.round(p * 100)}%` : ['POWER', 'パワー', '力量'][lang], x0 + 8 * u, by + bh / 2 + .5);
    c.restore();
  }

  /** Coming down: a ring closes on the flyer and turns gold when a tap will bounce them. */
  private bounceRing(f: Flight, scale: number): void {
    const c = this.c;
    const x = f.x, y = -lift(f.y) - 42 * scale;
    const radius = 52 * scale / .79;
    const ready = f.armed > 0 || f.fall <= SPRING_WINDOW;
    const outer = f.armed ? radius : radius * (1 + Math.max(0, f.fall - PERFECT_WINDOW) * 1.9);
    c.save();
    c.beginPath(); c.arc(x, y, radius, 0, TAU);
    c.strokeStyle = INK; c.lineWidth = ready ? 6 : 4; c.stroke();
    c.strokeStyle = ready ? GOLD : PAPER; c.lineWidth = ready ? 3.7 : 2; c.stroke();
    if (f.armed) {
      c.globalAlpha = .35; c.fillStyle = GOLD; c.fill();
    } else {
      c.beginPath(); c.arc(x, y, outer, 0, TAU);
      c.strokeStyle = PAPER; c.lineWidth = 4.1; c.stroke();
      c.strokeStyle = ready ? RED : '#407776'; c.lineWidth = 2.55; c.stroke();
      // Until the player has bounced a couple of times, say what the ring wants.
      if (this.taught < 2) {
        const k = scale / .79;
        const pulse = 1 + Math.sin(this.time * 14) * (ready ? .16 : .06);
        lettering(c, ['TAP!', 'タップ！', '点！'][this.lang], x, y - 74 * k, 20 * pulse * k, 120 * k, ready ? GOLD : PAPER, INK, true);
      }
    }
    c.restore();
  }

  private timingRing(f: Flight, scale: number): void {
    const c = this.c;
    const x = f.x, y = -lift(f.y) - 42 * scale;
    const radius = 52 * scale / .79;
    const outer = radius * f.ring;
    const color = f.rear ? RED : '#407776';
    c.save();
    c.globalAlpha = f.just ? 1 : .85;
    c.beginPath(); c.arc(x, y, radius, 0, TAU);
    c.strokeStyle = INK; c.lineWidth = f.just ? 6 : 4; c.stroke();
    c.strokeStyle = f.just ? GOLD : PAPER; c.lineWidth = f.just ? 3.7 : 2; c.stroke();
    c.beginPath(); c.arc(x, y, outer, 0, TAU);
    c.strokeStyle = PAPER; c.lineWidth = f.just ? 5.2 : 4.1; c.stroke();
    c.strokeStyle = color; c.lineWidth = f.just ? 3.4 : 2.55; c.stroke();
    if (f.just) {
      for (let i = 0; i < 8; i++) {
        const a = TAU * i / 8;
        line(c, x + Math.cos(a) * (outer + 4), y + Math.sin(a) * (outer + 4),
          x + Math.cos(a) * (outer + 12), y + Math.sin(a) * (outer + 12), GOLD, 3);
      }
    }
    c.restore();
  }

  private hitOverlay(f: Flight, v: View, lang: number): void {
    const c = this.c;
    this.speedLines(f, v);
    this.closeUp(f, v);
    this.distanceBoard(f, v, lang);
    this.afterPanel(f, v);
    this.commentary(v, lang);
    // Quick impact frame on an ordinary kick: a paper flash with focus lines on the contact.
    // The impact frame of an ordinary kick: a paper flash, then focus lines that hold through the
    // freeze and fade as the passer-by leaves. A harder kick prints them darker.
    const kickHit = this.hits.find(hit => hit.kind === 'kick' && hit.age < .34);
    if (kickHit) {
      const k = kickHit.age / .34;
      const sx = (kickHit.x - v.left) * v.z, sy = v.ground - (kickHit.y + 40) * v.z;
      c.save();
      c.globalAlpha = (1 - k) ** 3 * .7;
      c.fillStyle = '#fff1cf'; c.fillRect(0, 0, v.w, v.h);
      c.globalAlpha = (1 - k) * (.35 + .4 * f.power);
      rays(c, sx, sy, v.w, v.h, 70 + Math.round(50 * f.power), true);
      c.globalAlpha = Math.max(0, 1 - k * 2.2);
      starburst(c, sx, sy, (26 + 46 * f.power) * (1 + k * 1.5) * clamp(v.w / 375, .8, 1.5), GOLD);
      c.restore();
    }
    const superHit = this.hits.find(hit => hit.kind === 'super' && hit.age < .29);
    if (superHit) {
      this.superPanel(superHit, f.round, v.w, v.h, lang);
      return;
    }
    for (const hit of this.hits) {
      if (!hit.words) continue;
      const god = hit.kind === 'godlike';
      const follow = FOLLOW.has(hit.kind);
      // Kick words ride along with the flyer instead of staying behind at the take-off spot.
      const rides = hit.kind === 'kick' || hit.kind === 'super' || follow;
      const origin = ((rides ? f.x : hit.x) - v.left) * v.z;
      const sy = v.ground - (lift(rides ? f.y : hit.y) + (follow ? 42 : 5)) * v.z;
      if (origin < -65 || origin > v.w + 65 || sy < -100 || sy > v.h + 100) continue;
      const unit = clamp(Math.min(v.w / 490, v.h / 280), .62, 1.55);
      c.save();
      if (hit.age < .23) {
        c.globalAlpha = 1 - hit.age / .23;
        starburst(c, origin - (follow ? 13 * v.z : 0), sy, (9 + hit.strength * 1.5 + hit.age * 44) * unit, hit.color);
      }
      c.globalAlpha = clamp((.8 - hit.age) / .28, 0, 1);
      const x = clamp(origin + 58 * unit, v.w * .25, v.w * .75);
      const y = clamp(sy - (44 + hit.age * 34) * unit, 28 * unit, v.h - 26 * unit);
      c.translate(x, y); c.rotate(-.11);
      // The sound word pops in a little oversized, and a harder kick prints it bigger.
      const pop = 1 + .4 * Math.max(0, 1 - hit.age / .12);
      const base = god ? 50 : hit.kind === 'super' ? 39 : hit.kind === 'kick' ? 22 + hit.strength * 1.2 : 27;
      lettering(c, hit.words[lang], 0, 0, base * pop * unit,
        v.w * .49, god ? GOLD : PAPER, god ? '#75283e' : INK);
      c.restore();
    }
  }

  private superPanel(hit: Hit, variant: number, w: number, h: number, lang: number): void {
    const c = this.c;
    const s = Math.min(w / 420, h / 245);
    c.save();
    c.globalAlpha = clamp((.29 - hit.age) / .095, 0, 1);
    c.fillStyle = '#fff1cf'; c.fillRect(0, 0, w, h);
    rays(c, w * .51, h * .57, w, h, 136, true);
    polygon(c, [0, h * .72, w, h * .38, w, h * .64, 0, h * .96], RED, INK, 3 * s);
    starburst(c, w * .51, h * .54, 68 * s, GOLD);
    drawPerson(c, w * .31, h * .88, { pose: 'kick', kicker: true, shoe: this.shoe, scale: 1.17 * s, time: this.time, rot: -.14 });
    drawPerson(c, w * .68, h * .74, { pose: 'fly', rot: .74, scale: 1.06 * s, time: .25, variant });
    c.strokeStyle = INK; c.lineWidth = 5 * s; c.strokeRect(3 * s, 3 * s, w - 6 * s, h - 6 * s);
    c.translate(w * .53, h * .22); c.rotate(-.095);
    lettering(c, FEEDBACK.super.words[lang], 4 * s, 5 * s, 55 * s, w * .87, RED);
    lettering(c, FEEDBACK.super.words[lang], 0, 0, 55 * s, w * .87, PAPER);
    c.restore();
  }
}
