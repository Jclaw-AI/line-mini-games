// The jokes: what each passer-by shouts, who you meet in the air, and how you end up on each kind
// of ground. Everything here is drawing and words only; the flight itself is not affected.
import { display } from './typeface';
import { drawPerson } from './cast';
import type { PersonOptions } from './cast';
import type { Zone } from './route';

type Pen = CanvasRenderingContext2D;
type Copy = readonly [string, string, string];
const INK = '#281f25';
const PAPER = '#fff7e5';
const RED = '#bd3831';
const GOLD = '#edb958';
const TAU = Math.PI * 2;

/** Shouted as the kick lands, by cast number; the seventh is for a real player standing in. */
export const SCREAMS: readonly Copy[] = [
  ['My overtime—!', '残業がぁぁ！', '我的加班——！'],
  ['My noodles—!', '麺がぁぁ！', '我的面——！'],
  ['Dosukoooi!', 'どすこぉぉい！', '嘿咻——！'],
  ['My baaack!', '腰がぁぁぁ！', '我的腰——！'],
  ['Yoroshikuuu!', '夜露死苦ぅぅ！', '请多关照——！'],
  ['Unread booooks!', 'まだ読んでなぁい！', '书还没看——！'],
  ['Gyaaa!', 'ぎゃああ！', '哇啊啊！'],
];

export type SightKind = 'crow' | 'plane' | 'ufo' | 'deer' | 'tako' | 'shachi' | 'gull' | 'climber' | 'kite';

export const SIGHT_WORDS: Record<SightKind, Copy> = {
  crow: ['Salute!', '敬礼ッ！', '敬礼！'],
  plane: ['A passenger?!', 'お客様！？', '有乘客！？'],
  ufo: ['…Human?', '…ニンゲン？', '……人类？'],
  deer: ['Got crackers?', 'せんべい持ってる？', '有鹿饼吗？'],
  tako: ['Fresh off the grill!', '焼きたてやで！', '刚出炉的！'],
  shachi: ['Shachihoko!', 'シャチホコ〜！', '金鯱参上！'],
  gull: ['Gimme that!', 'それ、くれ！', '那个给我！'],
  climber: ['Yahoo—!', 'ヤッホー！', '呀吼——！'],
  kite: ['Nice wind today', 'いい風だねぇ', '今天风不错'],
};

/** The local character for a station or landmark the flight passes, from its Japanese name. */
export function sightFor(name: string): SightKind | null {
  if (/奈良|東大寺|春日/.test(name)) return 'deer';
  if (/大阪|道頓堀|通天閣|梅田|難波|なんば|天王寺/.test(name)) return 'tako';
  if (/名古屋|栄|熱田|金山/.test(name)) return 'shachi';
  if (/横浜|みなとみらい|中華街|神戸|三宮|港|小樽|博多|那覇/.test(name)) return 'gull';
  if (/富士|箱根|御殿場|沼津/.test(name)) return 'climber';
  return null;
}

/** The sound a bounce makes on each kind of ground. */
export const BOUNCED: Record<Zone, Copy> = {
  paddy: ['SPLAT!', 'べちゃっ！', '啪叽！'],
  river: ['SPLASH!', 'ばしゃっ！', '哗啦！'],
  houses: ['CRASH!', 'ガシャン！', '哐啷！'],
  highrise: ['CLONK!', 'ゴンッ！', '咚！'],
  forest: ['RUSTLE!', 'ガサッ！', '沙沙！'],
  coast: ['FWUMP!', 'ずぼっ！', '噗！'],
  factory: ['CLANG!', 'カーン！', '当！'],
};
/** Commentary as the timed bounces pile up. */
export const BOUNCE_CALLS: readonly Copy[] = [
  ['One bounce!', 'ワンバウンド！', '弹了一下！'],
  ['Two! Still going!', 'ツーバウンド！まだ行く！', '两下！还在飞！'],
  ['They will not stop!', '止まらない！止まらないぞ！', '停不下来！根本停不下来！'],
  ['Is that a person or a rubber ball?', '人間ですか、スーパーボールですか！', '这是人还是弹力球！'],
  ['Five bounces! Unheard of!', '五回目！前代未聞です！', '第五下！前所未闻！'],
];

export const LANDED: Record<Zone, Copy> = {
  paddy: ['Planted in a rice paddy!', '水田に突き刺さったぁ！', '一头插进水田里！'],
  river: ['Into the river… and drifting', '川にドボン！ぷかぷか流れていく', '扑通掉河里，漂走了'],
  houses: ['Straight through a roof!', '屋根を突き破ったぁ！', '把屋顶砸穿了！'],
  highrise: ['Straight through a roof!', '屋根を突き破ったぁ！', '把屋顶砸穿了！'],
  forest: ['Caught on a branch!', '木に引っかかった！', '挂在树上了！'],
  coast: ['Beach landing… here comes a crab', '砂浜に不時着！カニが来た！', '迫降沙滩！螃蟹来了！'],
  factory: ['Plugged the chimney!', '煙突にすっぽり！', '正好塞进烟囱！'],
};

function o(c: Pen, x: number, y: number, rx: number, ry: number, fill: string, w = 1.6, tilt = 0): void {
  c.beginPath(); c.ellipse(x, y, rx, ry, tilt, 0, TAU);
  c.fillStyle = fill; c.fill();
  if (w) { c.lineWidth = w; c.strokeStyle = INK; c.stroke(); }
}
function p(c: Pen, pts: number[], fill: string | null, w = 1.6, edge = INK): void {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  if (fill) { c.closePath(); c.fillStyle = fill; c.fill(); }
  if (w) { c.lineWidth = w; c.strokeStyle = edge; c.stroke(); }
}
function eye(c: Pen, x: number, y: number, r = 3): void {
  o(c, x, y, r, r * 1.15, PAPER, 1.1); o(c, x + r * .3, y, r * .35, r * .5, INK, 0);
}

/** One airborne encounter, drawn around (0, 0), roughly 70 units wide, facing left toward the flyer. */
export function drawSight(c: Pen, kind: SightKind, t: number): void {
  const flap = Math.sin(t * 14);
  switch (kind) {
    case 'crow': {
      p(c, [10, 2, 30, 8 + flap * 3, 12, 10], '#3a3340');
      o(c, 0, 4, 15, 10, '#3a3340');
      o(c, -13, -6, 8, 7.5, '#3a3340');
      p(c, [-20, -6, -31, -3, -20, -1], GOLD, 1.2);
      eye(c, -15, -8, 2.4);
      // The wing snaps up to the brow.
      p(c, [-2, 0, -4, -16, -9, -13, -7, 2], '#4c4453');
      p(c, [-4, 14, -4, 21, -8, 21, 4, 14, 4, 21, 0, 21], null, 1.3);
      break;
    }
    case 'plane': {
      p(c, [26, -5, 40, -24, 46, -24, 40, -3], PAPER);
      p(c, [-4, 4, 14, 24, 24, 24, 12, 4], '#d8d2c6');
      o(c, 0, 0, 44, 11, PAPER);
      p(c, [-44, 0, -34, -7, -30, -1], '#9fd0e0', 1.2);
      p(c, [-40, 6, 40, 6], null, 2, RED);
      for (let i = 0; i < 3; i++) {
        const x = -16 + i * 16;
        o(c, x, -2, 5.2, 5.6, '#cfe6ee', 1.2);
        o(c, x - 1.6, -3, .9, 1.2, INK, 0); o(c, x + 1.6, -3, .9, 1.2, INK, 0);
        o(c, x, .6, 1.3, 1.6, INK, 0);
      }
      break;
    }
    case 'ufo': {
      c.save(); c.globalAlpha *= .35 + .15 * flap;
      p(c, [-10, 8, -24, 46, 24, 46, 10, 8], '#f6e58f', 0);
      c.restore();
      o(c, 0, -8, 15, 13, '#bfe3d4');
      o(c, -5, -10, 3.2, 4.4, INK, 0, -.3); o(c, 5, -10, 3.2, 4.4, INK, 0, .3);
      o(c, 0, 2, 36, 9, '#b9aeb0');
      for (let i = 0; i < 5; i++) o(c, -24 + i * 12, 3, 2.6, 2.6, (Math.floor(t * 6) + i) % 2 ? GOLD : RED, 1);
      break;
    }
    case 'deer': {
      // A Nara deer on balloons, cracker in its mouth.
      for (const [bx, col] of [[-8, RED], [8, GOLD], [0, '#8fc4dc']] as const) {
        p(c, [0, -8, bx * 1.4, -34], null, 1);
        o(c, bx * 1.6, -44, 9, 11, col);
      }
      o(c, 2, 4, 18, 10, '#c98d5c');
      for (const x of [-8, -2, 8, 14]) p(c, [x, 12, x - 1, 26 + Math.sin(t * 9 + x) * 2], null, 2.6, '#8a5d3d');
      o(c, 0, 1, 2, 2, PAPER, 0); o(c, 8, 5, 2, 2, PAPER, 0); o(c, -6, 6, 1.6, 1.6, PAPER, 0);
      o(c, -18, -8, 8, 7, '#c98d5c');
      p(c, [-16, -14, -15, -24, -11, -21, -15, -24, -19, -26], null, 1.6, '#8a5d3d');
      eye(c, -20, -10, 2.2);
      o(c, -28, -5, 5, 5, '#e8c98a', 1.2);
      break;
    }
    case 'tako': {
      p(c, [-30, 6, 30, 6, 24, 16, -24, 16], '#c9a36a');
      for (let i = 0; i < 3; i++) {
        const x = -18 + i * 18;
        o(c, x, -2, 10, 10, '#c98d5c');
        p(c, [x - 7, -6, x - 2, -9, x + 3, -5, x + 7, -8], null, 2.2, '#5a2f25');
        o(c, x + 2, -10, 3, 1.6, '#6f8f5a', 0);
      }
      eye(c, -3, 0, 2.2); eye(c, 4, 0, 2.2);
      p(c, [0, 5, 3, 7, 0, 9], RED, 1);
      p(c, [18, -12, 24, -30], null, 1.4);
      for (let i = 0; i < 2; i++) {
        const k = (t * 1.2 + i * .5) % 1;
        c.save(); c.globalAlpha *= 1 - k;
        p(c, [-12 + i * 14, -16 - k * 14, -9 + i * 14, -21 - k * 14, -13 + i * 14, -26 - k * 14], null, 1.3, '#8a7f86');
        c.restore();
      }
      break;
    }
    case 'shachi': {
      c.beginPath();
      c.moveTo(-28, 6); c.quadraticCurveTo(-30, -14, -6, -10); c.quadraticCurveTo(14, -8, 20, -30);
      c.lineTo(34, -40); c.lineTo(28, -26); c.lineTo(38, -22); c.quadraticCurveTo(26, 12, -4, 14); c.quadraticCurveTo(-22, 16, -28, 6);
      c.closePath(); c.fillStyle = GOLD; c.fill(); c.lineWidth = 1.8; c.strokeStyle = INK; c.stroke();
      for (let i = 0; i < 4; i++) p(c, [-8 + i * 8, -4 - i * 3, -4 + i * 8, 2 - i * 3, -8 + i * 8, 8 - i * 3], null, 1, '#a9772c');
      eye(c, -18, -3, 3);
      p(c, [-28, 6, -20, 8, -24, 2], PAPER, 1);
      p(c, [-6, -10, -2, -20, 6, -11], '#f4d488', 1.3);
      break;
    }
    case 'gull': {
      p(c, [-4, -2, -22, -18 - flap * 8, -36, -6 - flap * 5, -20, -4, -6, 4], PAPER);
      p(c, [4, -2, 22, -18 - flap * 8, 36, -6 - flap * 5, 20, -4, 6, 4], PAPER);
      o(c, 0, 4, 12, 8, PAPER);
      o(c, -11, -3, 6.5, 6, PAPER);
      p(c, [-16, -2, -27, 1, -16, 2], GOLD, 1.2);
      eye(c, -12, -5, 2);
      p(c, [-16, -9, -6, -9, -8, -14, -14, -14], '#3d5a80', 1.2);
      break;
    }
    case 'climber': {
      p(c, [-30, 30, 0, -14, 30, 30], '#6f8fae');
      p(c, [-10, 1, 0, -14, 10, 1, 5, -3, 0, 2, -5, -3], PAPER, 1.3);
      for (const [x, r] of [[-26, 12], [-8, 15], [14, 13], [30, 10]] as const) o(c, x, 32, r, 9, PAPER, 1.3);
      c.save(); c.fillStyle = PAPER; c.fillRect(-36, 31, 76, 12); c.restore();
      // A tiny climber at the summit, waving a flag.
      p(c, [0, -14, 0, -24], null, 1.6);
      o(c, 0, -27, 2.8, 2.8, '#efb98c', 1);
      p(c, [0, -21, 6, -26 + flap * 2], null, 1.4);
      p(c, [6, -26 + flap * 2, 6, -38 + flap * 2], null, 1);
      p(c, [6, -38 + flap * 2, 16, -35 + flap * 3, 6, -32 + flap * 2], RED, 1);
      break;
    }
    default: {
      // A yakko kite with a face.
      p(c, [0, -30, 22, -4, 0, 26, -22, -4], PAPER);
      p(c, [0, -30, 0, 26, -22, -4, 22, -4], null, 1);
      p(c, [-22, -4, -12, -14, 12, -14, 22, -4], RED, 1.2);
      eye(c, -7, 0, 2.6); eye(c, 7, 0, 2.6);
      p(c, [-5, 10, 0, 13, 5, 10], null, 1.5);
      for (let i = 0; i < 2; i++) {
        const x = i ? 6 : -6;
        p(c, [x, 24, x + Math.sin(t * 6 + i) * 5, 36, x - Math.sin(t * 6 + i) * 5, 48, x, 58], null, 2.2, i ? RED : '#3d5a80');
      }
      break;
    }
  }
}

type Who = Pick<PersonOptions, 'variant' | 'face'>;

/** Head-first into something: only the kicking legs show above `line`. */
function planted(c: Pen, x: number, line: number, s: number, t: number, who: Who): void {
  c.save();
  c.beginPath(); c.rect(x - 120, line - 260, 240, 260); c.clip();
  drawPerson(c, x, line + 34 * s, { ...who, pose: 'idle', scale: s, rot: Math.PI + Math.sin(t * 7) * .16, time: t });
  c.restore();
}

const SHOT_GROUND: Record<Zone | 'street', string> = {
  paddy: '#cfe0c0', river: '#a9cadb', houses: '#e6d6b9', highrise: '#e6d6b9', forest: '#d2ddb8', coast: '#ecd9a6', factory: '#dcd2ca', street: '#e3d2b4',
};
export const SEA: Copy = ['Into the sea… and drifting', '海にドボン！ぷかぷか漂流中', '扑通掉进海里，漂走了'];
/** Rough height of each landing set piece, so the picture fills its frame. */
const SHOT_TALL: Record<Zone | 'street', number> = { paddy: 82, river: 82, coast: 125, houses: 160, highrise: 160, forest: 200, factory: 175, street: 105 };
export const STUCK: Copy = ['Barely left the spot', 'ほぼ動かず、その場でダウン', '几乎没动，原地倒下'];

/**
 * The landing as a picture for the result page and the share card: paper sky, the ground of that
 * zone, and the passer-by where they ended up. zone null = never left the street.
 */
export function drawShot(c: Pen, w: number, h: number, zone: Zone | null, t: number, who: Who, caption?: string): void {
  const ground = h * .9;
  const s = Math.min((ground - 26) / SHOT_TALL[zone ?? 'street'], w / 290);
  c.save();
  c.fillStyle = '#fbeed0'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#f4dfb4';
  for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(w * (.16 + i * .36), h * (.2 + (i % 2) * .1), w * .13, h * .05, 0, 0, TAU); c.fill(); }
  c.fillStyle = SHOT_GROUND[zone ?? 'street']; c.fillRect(0, ground, w, h - ground);
  c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(0, ground); c.lineTo(w, ground); c.stroke();
  c.translate(w / 2, ground);
  if (zone) drawLanding(c, zone, 0, s, t, who);
  else {
    drawPerson(c, 0, 0, { ...who, pose: 'dizzy', scale: s, time: t });
  }
  c.restore();
  if (caption) {
    c.save();
    const size = Math.max(13, Math.min(18, w / 20));
    c.font = `900 ${size}px ${display()}`;
    c.textBaseline = 'top'; c.lineJoin = 'round';
    c.strokeStyle = PAPER; c.lineWidth = 5; c.strokeText(caption, 10, 9, w - 20);
    c.fillStyle = INK; c.fillText(caption, 10, 9, w - 20);
    c.restore();
  }
}

/** The flyer where they ended up, with the set piece for that ground. x is the flyer; ground is y = 0. */
export function drawLanding(c: Pen, zone: Zone, x: number, s: number, t: number, who: Who): void {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  switch (zone) {
    case 'paddy': {
      o(c, x, 3, 74 * s, 9 * s, '#9fc7b4');
      for (let i = -3; i <= 3; i++) {
        if (i === 0) continue;
        const sx = x + i * 19 * s;
        p(c, [sx, 4, sx - 3 * s, -9 * s, sx, 4, sx + 1 * s, -12 * s, sx, 4, sx + 4 * s, -8 * s], null, 1.5, '#5d8a52');
      }
      planted(c, x, 0, s, t, who);
      for (let i = 0; i < 4; i++) {
        const k = (t * 1.4 + i * .25) % 1;
        o(c, x + (i - 1.5) * 16 * s * (.5 + k), -(k - k * k) * 70 * s, 3 * s, 3 * s, '#7b6a52', 1);
      }
      // A frog watching.
      o(c, x - 58 * s, -4 * s, 7 * s, 5 * s, '#7fae63');
      eye(c, x - 61 * s, -9 * s, 2.2 * s); eye(c, x - 55 * s, -9 * s, 2.2 * s);
      break;
    }
    case 'river': {
      c.fillStyle = '#8fb8cf'; c.fillRect(x - 130 * s, -5 * s, 260 * s, 14 * s);
      const bob = Math.sin(t * 2.6) * 2.5 * s;
      drawPerson(c, x + 12 * s, 32 * s + bob, { ...who, pose: 'chill', scale: s, rot: -1.5, time: t });
      // A little fountain from the mouth.
      for (let i = 0; i < 4; i++) {
        const k = (t * 1.5 + i * .25) % 1;
        o(c, x - 44 * s + (k - .5) * 14 * s, -22 * s - (k - k * k) * 80 * s + bob, 2.2 * s, 2.8 * s, '#cfe6ee', 1);
      }
      for (let i = -3; i <= 3; i++) {
        const wx = x + i * 34 * s + Math.sin(t * 2 + i) * 6 * s;
        c.beginPath(); c.arc(wx, 1 * s, 13 * s, Math.PI * 1.15, Math.PI * 1.85);
        c.strokeStyle = PAPER; c.lineWidth = 3 * s; c.stroke();
      }
      // A duck drifting along.
      o(c, x + 74 * s, -5 * s + bob * .6, 9 * s, 6 * s, PAPER);
      o(c, x + 82 * s, -13 * s + bob * .6, 5 * s, 5 * s, PAPER);
      p(c, [x + 86 * s, -13 * s + bob * .6, x + 93 * s, -11 * s + bob * .6, x + 86 * s, -10 * s + bob * .6], GOLD, 1);
      break;
    }
    case 'houses':
    case 'highrise': {
      c.fillStyle = PAPER; c.strokeStyle = INK; c.lineWidth = 2;
      c.fillRect(x - 54 * s, -52 * s, 108 * s, 52 * s); c.strokeRect(x - 54 * s, -52 * s, 108 * s, 52 * s);
      c.fillStyle = '#cfe6ee'; c.fillRect(x - 40 * s, -38 * s, 22 * s, 20 * s); c.strokeRect(x - 40 * s, -38 * s, 22 * s, 20 * s);
      c.fillStyle = '#81564e'; c.fillRect(x + 14 * s, -36 * s, 20 * s, 36 * s); c.strokeRect(x + 14 * s, -36 * s, 20 * s, 36 * s);
      p(c, [x - 68 * s, -50 * s, x - 34 * s, -92 * s, x + 34 * s, -92 * s, x + 68 * s, -50 * s], '#6a5560', 2);
      for (let i = 1; i < 4; i++) p(c, [x - 68 * s + i * 8.5 * s, -50 * s - i * 10.5 * s, x + 68 * s - i * 8.5 * s, -50 * s - i * 10.5 * s], null, 1, '#3f3038');
      // The hole, then the legs sticking out of it.
      p(c, [x - 20 * s, -74 * s, x - 10 * s, -84 * s, x - 3 * s, -78 * s, x + 6 * s, -86 * s, x + 14 * s, -77 * s, x + 22 * s, -72 * s, x + 10 * s, -66 * s, x - 2 * s, -62 * s, x - 14 * s, -66 * s], INK, 0);
      planted(c, x, -70 * s, s, t, who);
      for (let i = 0; i < 3; i++) {
        const k = (t * .9 + i / 3) % 1;
        p(c, [x + (i - 1) * 30 * s * k - 4 * s, -80 * s - (k - k * k) * 90 * s, x + (i - 1) * 30 * s * k + 4 * s, -83 * s - (k - k * k) * 90 * s], null, 3 * s, '#6a5560');
      }
      break;
    }
    case 'forest': {
      c.fillStyle = '#7a5a48'; c.strokeStyle = INK; c.lineWidth = 2;
      c.fillRect(x + 30 * s, -96 * s, 20 * s, 96 * s); c.strokeRect(x + 30 * s, -96 * s, 20 * s, 96 * s);
      p(c, [x + 32 * s, -92 * s, x - 22 * s, -104 * s], null, 6 * s, '#7a5a48');
      for (const [dx, dy, r] of [[40, -128, 40], [4, -122, 26], [72, -118, 26], [40, -160, 28]] as const) o(c, x + dx * s, dy * s, r * s, r * .85 * s, '#5d8a52', 2);
      // Hanging by the collar, swinging.
      const swing = Math.sin(t * 2.4) * .24;
      c.save();
      c.translate(x - 14 * s, -102 * s); c.rotate(swing);
      p(c, [0, 0, 0, 16 * s], null, 1.5);
      drawPerson(c, -4 * s, 84 * s, { ...who, pose: 'dizzy', scale: s, time: t });
      c.restore();
      for (let i = 0; i < 3; i++) {
        const k = (t * .5 + i / 3) % 1;
        o(c, x + (i * 34 - 20) * s + Math.sin(t * 3 + i) * 8 * s, (-96 + k * 96) * s, 4 * s, 2.2 * s, '#7fae63', 1, k * 6);
      }
      break;
    }
    case 'factory': {
      c.fillStyle = '#b9aeb0'; c.strokeStyle = INK; c.lineWidth = 2;
      c.fillRect(x - 21 * s, -86 * s, 42 * s, 86 * s); c.strokeRect(x - 21 * s, -86 * s, 42 * s, 86 * s);
      c.fillStyle = RED; c.fillRect(x - 21 * s, -64 * s, 42 * s, 9 * s); c.fillRect(x - 21 * s, -38 * s, 42 * s, 9 * s);
      c.fillStyle = INK; c.fillRect(x - 25 * s, -92 * s, 50 * s, 8 * s);
      planted(c, x, -90 * s, s, t, who);
      for (let i = 0; i < 3; i++) {
        const k = (t * .6 + i / 3) % 1;
        c.save(); c.globalAlpha *= 1 - k;
        c.beginPath(); c.ellipse(x + 34 * s + k * 26 * s, (-104 - k * 46) * s, (7 + k * 9) * s, (4 + k * 5) * s, 0, 0, TAU);
        c.strokeStyle = '#6a5560'; c.lineWidth = 3 * s; c.stroke();
        c.restore();
      }
      break;
    }
    default: {
      // Beach: a parasol, the dazed flyer, and a crab that has found a head to sit on.
      o(c, x, 3, 74 * s, 8 * s, '#ead7a4');
      p(c, [x - 52 * s, 0, x - 46 * s, -84 * s], null, 2.4);
      c.beginPath(); c.arc(x - 46 * s, -84 * s, 34 * s, Math.PI, TAU); c.closePath();
      c.fillStyle = RED; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
      for (const a of [-17, 0, 17]) p(c, [x - 46 * s, -118 * s, x + (a - 46) * s, -84 * s], null, 1.2, PAPER);
      drawPerson(c, x, 0, { ...who, pose: 'dizzy', scale: s, time: t });
      const cx = x + 2 * s, cy = -126 * s, snap = Math.sin(t * 10) * .4;
      for (const side of [-1, 1]) {
        p(c, [cx + side * 8 * s, cy, cx + side * 16 * s, cy - 6 * s], null, 2 * s, RED);
        c.beginPath(); c.arc(cx + side * 18 * s, cy - 9 * s, 5 * s, -1.2 + snap, 4.2 - snap);
        c.strokeStyle = RED; c.lineWidth = 3 * s; c.stroke();
        p(c, [cx + side * 6 * s, cy + 3 * s, cx + side * 13 * s, cy + 8 * s], null, 1.4 * s, RED);
      }
      o(c, cx, cy, 10 * s, 6.5 * s, '#d9564a');
      p(c, [cx - 3 * s, cy - 5 * s, cx - 3 * s, cy - 11 * s], null, 1.2); p(c, [cx + 3 * s, cy - 5 * s, cx + 3 * s, cy - 11 * s], null, 1.2);
      o(c, cx - 3 * s, cy - 12 * s, 1.6 * s, 1.6 * s, INK, 0); o(c, cx + 3 * s, cy - 12 * s, 1.6 * s, 1.6 * s, INK, 0);
    }
  }
  c.restore();
}
