// Procedural ink cast. Pose coordinates are hip-relative; the nominal floor is y = 42.
export interface PersonOptions {
  scale?: number;
  pose?: 'phone' | 'fly' | 'dizzy' | 'idle' | 'skid' | 'kick' | 'hit' | 'ball' | 'chill' | 'ouch';
  /** Kicker only, 0..1: the leg stretches back like rubber as the kick charges. */
  wind?: number;
  /** Hide what the passer-by is holding (it is flying on its own). */
  bare?: boolean;
  /** Kicker only: which pair of shoes is on (gear.ts id); the red sneakers when unset. */
  shoe?: number;
  rot?: number;
  /** Animation time in seconds. */
  time?: number;
  variant?: number;
  kicker?: boolean;
  alpha?: number;
  /** A player's LINE profile picture, worn like a paper mask over the face. */
  face?: CanvasImageSource | null;
}

type Point = readonly [number, number];
type Pose = NonNullable<PersonOptions['pose']>;
type Outfit = { skin: string; shade: string; hair: string; glint: string; top: string; light: string; dark: string; pants: string; accent: string };
const INK = '#281f25';
const CREAM = '#fff1d3';
const PAPER = '#fff8e7';
const RED = '#ba3933';
const GOLD = '#edb958';
const TAU = Math.PI * 2;
const CAST: readonly Outfit[] = [
  { skin: '#efb98c', shade: '#ce846a', hair: '#302c38', glint: '#656277', top: '#535e77', light: '#8992a6', dark: '#333b55', pants: '#424b63', accent: '#ae453c' },
  { skin: '#eab081', shade: '#c77c60', hair: '#3b2929', glint: '#735149', top: '#e0c285', light: '#f4dda8', dark: '#b18857', pants: '#635648', accent: '#566a5a' },
  { skin: '#dca575', shade: '#b77453', hair: '#322930', glint: '#6b5257', top: '#dca575', light: '#ecc097', dark: '#b77453', pants: '#595269', accent: '#79516a' },
  { skin: '#e9b891', shade: '#cb8a70', hair: '#d7c7b4', glint: '#f8e9d5', top: '#82865e', light: '#b5b183', dark: '#565d49', pants: '#666454', accent: '#c59954' },
  { skin: '#e8ad80', shade: '#c77a64', hair: '#754839', glint: '#b0764e', top: '#77535a', light: '#ab7977', dark: '#533543', pants: '#4b3e4a', accent: '#ce9b54' },
  { skin: '#f1c49c', shade: '#d49277', hair: '#42343a', glint: '#786069', top: '#be9858', light: '#e9c57e', dark: '#87633f', pants: '#687056', accent: '#81564e' },
];
const KICKER: Outfit = {
  skin: '#efb687', shade: '#cf8164', hair: '#38282d', glint: '#78504c',
  top: '#566868', light: '#8e9f8d', dark: '#35494c', pants: '#334b59', accent: RED,
};

// Small cached path vocabulary for the authored ink contours. No SVG, images or Path2D required.
type Segment = [string, ...number[]];
const contours = new Map<string, Segment[]>();
function shape(c: CanvasRenderingContext2D, d: string, fill: string | null, width = 2.3, edge = INK): void {
  let segments = contours.get(d);
  if (!segments) {
    segments = Array.from(d.matchAll(/([MLCQZ])([^MLCQZ]*)/g), ([, op, args]) =>
      [op, ...(args.match(/-?\d*\.?\d+/g) ?? []).map(Number)]);
    contours.set(d, segments);
  }
  c.beginPath();
  for (const [op, a, b, e, f, g, h] of segments) {
    if (op === 'M') c.moveTo(a, b);
    else if (op === 'L') c.lineTo(a, b);
    else if (op === 'Q') c.quadraticCurveTo(a, b, e, f);
    else if (op === 'C') c.bezierCurveTo(a, b, e, f, g, h);
    else c.closePath();
  }
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (width) { c.lineWidth = width; c.strokeStyle = edge; c.stroke(); }
}

function oval(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, width = 0, tilt = 0): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, tilt, 0, TAU);
  c.fillStyle = fill;
  c.fill();
  if (width) { c.lineWidth = width; c.strokeStyle = INK; c.stroke(); }
}

function line(c: CanvasRenderingContext2D, points: readonly Point[], color: string, width: number): void {
  c.beginPath();
  c.moveTo(...points[0]);
  for (const p of points.slice(1)) c.lineTo(...p);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

function hatch(c: CanvasRenderingContext2D, x: number, y: number, n: number, color: string, step = 3): void {
  for (let i = 0; i < n; i++) line(c, [[x + i * step, y + i * .45], [x + i * step - 1.8, y + 4 + i * .45]], color, .8);
}

function sneaker(c: CanvasRenderingContext2D): void {
  shape(c, 'M-17 -6 Q-19 -13 -15 -19 Q-10 -23 -5 -20 L3 -13 Q11 -14 18 -10 Q24 -7 24 -3 L-15 0 Z', RED, 2.7);
  shape(c, 'M-16 -8 Q-9 -5 -2 -8 L5 -10 Q14 -10 19 -6 Q7 -6 1 -3 L-15 -2 Z', '#832c34', 0);
  shape(c, 'M-17 -6 Q-10 -4 -4 -5 L13 -6 Q19 -8 24 -5 L24 -1 Q22 2 15 2 L-12 2 Q-18 2 -17 -6 Z', CREAM, 2.3);
  shape(c, 'M-16 -1 Q-6 0 4 -1 L22 -2 M-12 1 L-11 -1 M17 1 L18 -1', null, .85, '#a47159');
  shape(c, 'M-14 -16 Q-10 -18 -6 -18 M-6 -15 L1 -16 M-3 -12 L5 -13 M1 -10 L8 -11 M14 -9 Q18 -8 20 -7', null, 1.45, PAPER);
  shape(c, 'M-12 -13 L-12 -9 L-7 -9 M10 -9 Q12 -8 12 -7', null, .9, '#712d32');
}

const SKIN = '#f0b98d';
/** The kicker's footwear by shoe id (see gear.ts), drawn in the sneaker's space: sole on y = 0. */
function footwear(c: CanvasRenderingContext2D, id: number, t = 0): void {
  switch (id) {
    case 1: // School slippers: white canvas, red rubber toe and strap.
      shape(c, 'M-17 -4 Q-18 -14 -10 -16 L2 -13 Q12 -13 19 -9 Q24 -6 24 -2 L-15 0 Z', PAPER, 2.5);
      shape(c, 'M10 -12 Q19 -10 23 -5 L23 -2 L11 -2 Q13 -7 10 -12 Z', RED, 1.6);
      shape(c, 'M-6 -15 L1 -3 L7 -3 L1 -14 Z', RED, 1.4);
      shape(c, 'M-17 -3 L24 -3 L24 0 Q22 2 15 2 L-12 2 Q-18 2 -17 -3 Z', CREAM, 2);
      break;
    case 2: { // Spring boots: a coil under each sole that squashes and stretches.
      const k = 1 + Math.sin(t * 9) * .12;
      shape(c, `M-12 2 L12 ${2 + 3 * k} L-12 ${2 + 6 * k} L12 ${2 + 9 * k} L-12 ${2 + 12 * k}`, null, 2.6, '#7d8790');
      shape(c, `M-15 ${2 + 12 * k} L17 ${2 + 12 * k}`, null, 3.4, INK);
      shape(c, 'M-17 -6 L-17 -24 L-4 -24 L1 -13 Q11 -14 18 -10 Q24 -7 24 -3 L-15 0 Z', '#3f8f86', 2.6);
      shape(c, 'M-17 -22 L-4 -22', null, 3, GOLD);
      shape(c, 'M-17 -4 L24 -4 L24 0 Q22 2 15 2 L-12 2 Q-18 2 -17 -4 Z', CREAM, 2);
      break;
    }
    case 3: // Safety boots: heavy black leather with a steel toe.
      shape(c, 'M-18 -6 L-18 -26 L-3 -26 L2 -14 Q12 -15 20 -11 Q26 -8 26 -3 L-16 0 Z', '#3b3a3f', 2.8);
      shape(c, 'M9 -13 Q20 -12 25 -6 L25 -3 L10 -3 Q13 -8 9 -13 Z', '#e2b23f', 1.8);
      shape(c, 'M-14 -20 L-5 -20 M-13 -15 L-3 -15 M-12 -10 L0 -10', null, 1.5, '#e2b23f');
      shape(c, 'M-19 -4 L26 -4 L26 1 Q24 4 16 4 L-13 4 Q-20 4 -19 -4 Z', '#26201c', 2);
      break;
    case 4: { // Rocket geta: wooden clogs with a nozzle at the heel.
      const f = 7 + Math.sin(t * 40) * 3;
      shape(c, `M-19 -5 L-${21 + f} -8 L-${27 + f} -4 L-${21 + f} 0 L-19 -2 Z`, '#f28a2e', 1.4);
      shape(c, 'M-21 -9 L-14 -10 L-14 2 L-21 1 Z', '#7d8790', 1.8);
      shape(c, 'M-12 -12 Q-8 -17 0 -14 L8 -10 Q16 -11 20 -7 L-10 -5 Z', SKIN, 2);
      shape(c, 'M-17 -6 L24 -8 L24 -3 L-17 -1 Z', '#b98452', 2.2);
      shape(c, 'M-11 -2 L-5 -2 L-5 7 L-11 7 Z M9 -3 L15 -3 L15 6 L9 6 Z', '#96683f', 1.8);
      shape(c, 'M-8 -7 L6 -13 L14 -8', null, 2.6, RED);
      break;
    }
    case 5: // Golden slippers.
      shape(c, 'M-12 -10 Q-9 -16 -2 -14 L2 -12 L-10 -5 Z', SKIN, 2);
      shape(c, 'M-3 -12 Q8 -17 19 -10 Q24 -7 24 -3 L-2 -3 Z', GOLD, 2.4);
      shape(c, 'M4 -11 Q10 -13 16 -9', null, 1.5, PAPER);
      shape(c, 'M-17 -4 L24 -4 L24 0 Q22 2 15 2 L-12 2 Q-18 2 -17 -4 Z', '#d99a2b', 2.2);
      shape(c, 'M27 -17 L29 -12 L34 -10 L29 -8 L27 -3 L25 -8 L20 -10 L25 -12 Z', PAPER, 1.2);
      break;
    case 6: // Straw sandals tied with rope.
      shape(c, 'M-12 -12 Q-8 -17 0 -14 L8 -10 Q17 -11 21 -6 L-10 -4 Z', SKIN, 2);
      shape(c, 'M-17 -5 L24 -5 Q25 0 20 1 L-13 1 Q-19 1 -17 -5 Z', '#d7b56d', 2.2);
      shape(c, 'M-12 -4 L-10 0 M-5 -4 L-3 0 M2 -4 L4 0 M9 -4 L11 0 M16 -4 L18 0', null, 1, '#96683f');
      shape(c, 'M-9 -6 L4 -13 L13 -6 M-14 -9 Q-9 -14 -6 -8', null, 2.2, '#96683f');
      break;
    case 7: // Iron geta: black iron clogs, riveted, with a chain strap.
      shape(c, 'M-12 -12 Q-8 -17 0 -14 L8 -10 Q16 -11 20 -7 L-10 -5 Z', SKIN, 2);
      shape(c, 'M-18 -7 L25 -9 L25 -3 L-18 -1 Z', '#4a4d55', 2.4);
      shape(c, 'M-12 -2 L-5 -2 L-5 8 L-12 8 Z M9 -3 L16 -3 L16 7 L9 7 Z', '#33353c', 2);
      shape(c, 'M-14 -5 L-13 -5 M-2 -6 L-1 -6 M10 -6 L11 -6 M21 -7 L22 -7', null, 2.2, '#b9bec6');
      shape(c, 'M-8 -7 L6 -13 L14 -8', null, 2.8, '#8a8f98');
      break;
    case 8: // Tengu geta: black lacquer on one tall tooth, red strap.
      shape(c, 'M-12 -12 Q-8 -17 0 -14 L8 -10 Q16 -11 20 -7 L-10 -5 Z', SKIN, 2);
      shape(c, 'M-18 -7 L25 -9 L25 -4 L-18 -2 Z', '#2b2529', 2.4);
      shape(c, 'M-1 -3 L7 -3 L8 14 L-2 14 Z', '#2b2529', 2.2);
      shape(c, 'M-16 -5 L23 -7', null, 1.2, RED);
      shape(c, 'M-8 -7 L6 -14 L14 -8', null, 3, RED);
      shape(c, 'M-22 -14 Q-28 -18 -25 -24 Q-19 -22 -18 -15 Z', '#6f9b55', 1.4);
      break;
    case 9: // Legendary sneakers: white and gold high-tops with a wing at the ankle.
      shape(c, 'M-17 -5 L-17 -24 L-4 -24 L1 -13 Q11 -14 18 -10 Q24 -7 24 -3 L-15 0 Z', PAPER, 2.6);
      shape(c, 'M9 -12 Q19 -11 23 -5 L23 -3 L10 -3 Q13 -8 9 -12 Z', GOLD, 1.6);
      shape(c, 'M-12 -8 Q-2 -14 8 -6', null, 2.6, GOLD);
      shape(c, 'M-13 -20 L-5 -20 M-12 -16 L-3 -16', null, 1.4, RED);
      shape(c, 'M-17 -4 L24 -4 L24 0 Q22 2 15 2 L-12 2 Q-18 2 -17 -4 Z', GOLD, 2);
      shape(c, 'M-16 -19 Q-28 -26 -33 -19 Q-28 -19 -27 -15 Q-23 -16 -22 -12 Q-18 -13 -16 -11 Z', PAPER, 1.6);
      shape(c, 'M27 -19 L29 -14 L34 -12 L29 -10 L27 -5 L25 -10 L20 -12 L25 -14 Z', GOLD, 1.2);
      break;
    case 0: // Toilet sandals: a blue vinyl band over a bare foot.
      shape(c, 'M-12 -11 Q-8 -17 0 -14 L8 -10 Q17 -11 21 -6 L-10 -4 Z', SKIN, 2);
      shape(c, 'M17 -9 L19 -6 M13 -10 L15 -7', null, 1, '#b97f5c');
      shape(c, 'M-2 -14 Q8 -17 15 -9 L14 -4 L-3 -4 Z', '#5f8fb5', 2.2);
      shape(c, 'M-17 -5 L24 -5 Q25 0 20 1 L-13 1 Q-19 1 -17 -5 Z', '#86b0cf', 2.2);
      break;
    default: sneaker(c);
  }
}

/** A pair of shoes by id, for the shop: facing right, (x, y) at the sole. */
export function drawShoe(c: CanvasRenderingContext2D, x: number, y: number, s: number, id: number, t = 0): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.lineCap = c.lineJoin = 'round';
  footwear(c, id, t);
  c.restore();
}

/** Draw a vermilion sneaker, facing right, with (x, y) at the sole. */
export function drawSneaker(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.lineCap = c.lineJoin = 'round';
  sneaker(c);
  c.restore();
}

interface Rig {
  waist: Point;
  shoulder: Point;
  head: Point;
  tilt: number;
  nearLeg: [Point, Point];
  farLeg: [Point, Point];
  nearArm: [Point, Point];
  farArm: [Point, Point];
  feet: [number, number];
  hands: [number, number];
}

function poseRig(pose: Pose, kicker: boolean, t: number): Rig {
  const a = Math.sin(t * 11);
  const b = Math.sin(t * 11 + 1.5);
  const breath = Math.sin(t * 4);
  switch (pose) {
    case 'phone': return { waist: [-5, 3], shoulder: [5, -22], head: [20, -47 + breath], tilt: .28,
      nearLeg: [[7, 23], [3, 40]], farLeg: [[-6, 23], [-16, 40]], feet: [0, 0],
      nearArm: [[1, -5], [29, -8]], farArm: [[21, -12], [37, -15]], hands: [-.3, -.7] };
    case 'fly': return { waist: [0, 0], shoulder: [1, -25], head: [8, -54], tilt: -.14 + a * .12,
      nearLeg: [[-20 + a * 9, 19 + b * 4], [-33 + a * 11, 32 + b * 8]],
      farLeg: [[20 - b * 9, 17 - a * 6], [33 - b * 11, 25 - a * 10]], feet: [-.55 + b * .38, -.65 - a * .45],
      nearArm: [[-18, -19 + b * 7], [-36 - a * 6, -35 + b * 10]],
      farArm: [[25, -26 - a * 5], [36 + b * 5, -43 - a * 8]], hands: [-2.55 + b * .25, -.8 - a * .24] };
    case 'skid': return { waist: [-8, 13], shoulder: [-15, -10], head: [-10, -40], tilt: -.2 + a * .05,
      nearLeg: [[13, 25], [34, 40]], farLeg: [[2, 28], [16, 40]], feet: [-.19, -.08],
      nearArm: [[-24, 7], [-34, 27 + b * 2]], farArm: [[6, 6], [26, -1 + a * 3]], hands: [1.6, -.3] };
    case 'dizzy': return { waist: [-2, 5], shoulder: [-7, -20], head: [2 + a * 2, -49 + breath], tilt: .06 + b * .11,
      nearLeg: [[6, 24], [13, 40]], farLeg: [[-10, 22], [-12, 40]], feet: [0, 0],
      nearArm: [[-26, -10], [-31 + a * 5, -31 + b * 3]], farArm: [[12, 1], [20, 7]], hands: [-1.85 + a * .5, .55] };
    // Struck: the rear goes first, head and limbs lag behind in a folded "<" shape.
    case 'hit': return { waist: [8, -3], shoulder: [-12, -20], head: [-22, -43], tilt: -.5,
      nearLeg: [[-4, 17], [-22, 31]], farLeg: [[-12, 12], [-32, 22]], feet: [.5, .7],
      nearArm: [[-30, -10 + a * 2], [-47, -3]], farArm: [[-4, -33], [-15, -47 + b * 2]], hands: [2.6, -2] };
    // Tucked into a ball on the way up, knees to the chest.
    case 'ball': return { waist: [0, 0], shoulder: [9, -15], head: [19, -33], tilt: .5,
      nearLeg: [[17, 5], [6, 19]], farLeg: [[21, 1], [12, 15]], feet: [.3, .3],
      nearArm: [[10, -3], [19, 8]], farArm: [[21, -7], [25, 6]], hands: [.6, .6] };
    // At the top of the arc: lounging, a hand behind the head, one leg crossed.
    case 'chill': return { waist: [0, 0], shoulder: [0, -25], head: [4, -52 + breath * .5], tilt: .1,
      nearLeg: [[9, 19], [23, 35]], farLeg: [[13, 15], [-1, 29 + a * 2]], feet: [.2, -.4],
      nearArm: [[-14, -34], [-3, -48]], farArm: [[13, -10], [20, 3]], hands: [-1, 1.2] };
    // Hopping on one leg, holding the foot that hurts.
    case 'ouch': return { waist: [-2, 4], shoulder: [2, -20], head: [8, -48 + breath], tilt: .2,
      nearLeg: [[18, 9], [8, 23]], farLeg: [[-4, 22], [-6, 40]], feet: [.6, 0],
      nearArm: [[10, 1], [10, 20]], farArm: [[18, -3], [14, 18]], hands: [1.4, 1.4] };
    case 'kick': return { waist: [-4, 3], shoulder: [-16, -23], head: [-10, -52 + breath], tilt: -.13,
      nearLeg: [[26, -8], [53, -17]], farLeg: [[-19, 19], [-25, 40]], feet: [-.92, -.04],
      nearArm: [[-29, -10], [-49, -6]], farArm: [[8, -24], [14, -39]], hands: [2.9, -1.15] };
    default: return kicker
      ? { waist: [-4, 10], shoulder: [4, -15 + breath], head: [13, -45 + breath], tilt: .12,
          nearLeg: [[12, 24], [1, 39]], farLeg: [[-16, 25], [-28, 40]], feet: [-.05, 0],
          nearArm: [[-11, -3], [4, 7]], farArm: [[20, -1], [26, -11]], hands: [.2, -.7] }
      : { waist: [-2, 0], shoulder: [-3, -26 + breath], head: [5, -54 + breath], tilt: .02,
          nearLeg: [[6, 20], [8, 40]], farLeg: [[-11, 20], [-13, 40]], feet: [0, 0],
          nearArm: [[-10, -8], [-7, 10]], farArm: [[12, -8], [16, 7]], hands: [1.4, 1.2] };
  }
}

function hand(c: CanvasRenderingContext2D, p: Point, angle: number, o: Outfit, open: boolean): void {
  c.save();
  c.translate(...p);
  c.rotate(angle);
  if (open) {
    shape(c, 'M-5 -3 Q-5 -7 0 -7 L3 -9 Q6 -11 7 -9 L5 -5 L11 -6 Q14 -6 13 -4 L8 -2 L14 -2 Q17 -1 14 1 L8 1 L13 3 Q15 5 12 5 L6 4 L9 7 Q10 10 7 9 L2 6 Q-5 6 -5 -3 Z', o.skin, 1.7);
    shape(c, 'M2 -4 Q5 -3 4 0 M1 2 Q-1 1 -1 -1', null, .8, o.shade);
  } else {
    shape(c, 'M-5 -4 Q-3 -7 2 -6 Q5 -7 7 -4 L9 -1 Q10 3 6 5 Q2 8 -3 5 Q-6 4 -5 -4 Z', o.skin, 1.85);
    shape(c, 'M2 -5 L4 -2 Q7 -3 8 0 M4 1 Q5 2 5 4 M1 2 L2 5', null, .85, INK);
  }
  c.restore();
}

function arm(c: CanvasRenderingContext2D, start: Point, joint: [Point, Point], angle: number, o: Outfit, far: boolean, open: boolean, bare: boolean, shortSleeve: boolean, wrap: boolean): void {
  const [elbow, wrist] = joint;
  const cuff: Point = shortSleeve ? [(start[0] + elbow[0]) / 2, (start[1] + elbow[1]) / 2] : [elbow[0] * .38 + wrist[0] * .62, elbow[1] * .38 + wrist[1] * .62];
  const w = far ? 10 : bare ? 13 : 14;
  line(c, [start, elbow, wrist], INK, w + 3.4);
  line(c, [start, elbow, wrist], far ? o.shade : o.skin, w);
  if (!bare) {
    const cloth = shortSleeve ? [start, cuff] : [start, elbow, cuff];
    line(c, cloth, INK, w + 3.4);
    line(c, cloth, far ? o.dark : o.top, w);
    const prev = shortSleeve ? start : elbow;
    const len = Math.hypot(cuff[0] - prev[0], cuff[1] - prev[1]) || 1;
    const nx = (prev[1] - cuff[1]) / len, ny = (cuff[0] - prev[0]) / len;
    line(c, [[cuff[0] - nx * w * .41, cuff[1] - ny * w * .41], [cuff[0] + nx * w * .41, cuff[1] + ny * w * .41]], wrap ? CREAM : INK, wrap ? 2.7 : 1);
    if (!far) line(c, [[start[0] - 2, start[1] - 3], [elbow[0] * .38 + start[0] * .62 - 2, elbow[1] * .38 + start[1] * .62 - 3]], o.light, 1.8);
  }
  hand(c, wrist, angle, o, open);
}

function leg(c: CanvasRenderingContext2D, start: Point, joint: [Point, Point], angle: number, o: Outfit, far: boolean, kicker: boolean, sumo: boolean, apron: boolean, shoe = -1, time = 0): void {
  const [knee, foot] = joint;
  const ankle: Point = [foot[0] + 3 * Math.sin(angle), foot[1] - 5 * Math.cos(angle)];
  const w = sumo ? 17 : far ? 12 : 15;
  line(c, [start, knee, ankle], INK, w + 4);
  line(c, [start, knee, ankle], sumo ? (far ? o.shade : o.skin) : (far ? o.dark : o.pants), w);
  if (!far) {
    line(c, [[start[0] - 3, start[1]], [knee[0] - 3, knee[1] - 2], [ankle[0] - 3, ankle[1] - 4]], sumo ? o.light : '#ffffff35', 2.2);
    line(c, [[knee[0] + 1, knee[1] + 1], [knee[0] + 5, knee[1] - 1]], sumo ? o.shade : INK, 1.2);
  }
  c.save();
  c.translate(...foot);
  c.rotate(angle);
  if (kicker) {
    c.scale(far ? .69 : .98, far ? .65 : .86);
    footwear(c, shoe, time);
  } else if (sumo || apron) {
    shape(c, 'M-8 -7 Q-6 -11 2 -9 L7 -7 Q14 -8 15 -3 L15 1 L-8 1 Z', sumo ? o.skin : CREAM);
    shape(c, 'M-8 -2 L15 -2 L15 1 L-8 1 Z', '#86644e', 1.2);
    shape(c, 'M-1 -8 L4 -3 L10 -6 M10 -5 L10 -3', null, 1.7, o.accent);
  } else {
    shape(c, 'M-9 -8 Q-6 -12 3 -9 Q5 -6 12 -6 Q17 -5 17 -1 L15 1 L-8 1 Q-10 -2 -9 -8 Z', far ? '#3b3036' : '#5b4445');
    shape(c, 'M-8 -2 Q1 0 16 -2 M1 -7 L6 -6 M7 -5 L11 -4', null, 1, '#cda98a');
  }
  c.restore();
}

function torso(c: CanvasRenderingContext2D, rig: Rig, o: Outfit, id: number, kicker: boolean): void {
  const [sx, sy] = rig.shoulder;
  const [wx, wy] = rig.waist;
  c.save();
  c.translate(sx, sy);
  c.rotate(-Math.atan2(wx - sx, wy - sy));
  c.scale(id === 2 ? 1.25 : id === 5 ? .92 : 1, Math.hypot(wx - sx, wy - sy) / 25);
  shape(c, 'M-7 -9 L9 -9 L11 5 L-8 5 Z', o.skin, 2);
  if (id === 2) {
    shape(c, 'M-11 -6 Q-19 -4 -19 4 Q-23 13 -21 23 Q-18 33 2 31 Q20 30 22 20 Q23 8 14 3 L9 -5 Q1 0 -11 -6 Z', o.skin, 2.8);
    shape(c, 'M-17 8 Q-18 22 -8 25 Q2 29 18 22 L17 28 L-13 30 Q-23 25 -19 15 Z', o.shade, 0);
    shape(c, 'M-10 8 Q-5 13 3 9 M12 8 Q15 11 16 10 M4 19 Q6 20 5 22', null, 1.15, '#8f5a4e');
    shape(c, 'M-20 23 Q-1 30 20 22 L18 30 L6 34 L-4 30 L-18 30 Z', o.accent);
    shape(c, 'M-16 27 Q0 31 17 26 M4 29 L5 32', null, 1, '#c99697');
  } else {
    shape(c, 'M-12 -4 Q-5 -7 2 -3 L11 -5 Q17 0 17 9 L16 22 Q19 28 13 29 Q3 33 -16 29 Q-21 28 -19 23 L-17 9 Q-20 1 -12 -4 Z', o.top, 2.7);
    shape(c, 'M-16 6 Q-12 6 -11 13 L-11 22 Q-2 27 14 24 L13 29 Q-1 32 -17 28 L-18 23 Z', o.dark, 0);
    shape(c, 'M-13 1 Q-10 -2 -5 -1 M14 9 L13 15 M-14 25 Q-8 27 -5 27', null, 1.3, o.light);
    if (kicker) {
      shape(c, 'M-6 -4 Q2 6 11 -4 L14 1 Q4 12 -8 1 Z', CREAM, 1.3);
      shape(c, 'M-17 19 Q-2 23 16 17 L16 22 Q0 28 -18 23 Z', RED, 1.35);
      shape(c, 'M1 21 L7 20 L8 25 L2 26 Z', '#d99766', 1.1);
      shape(c, 'M-2 9 L4 8 L7 11 L3 16 L-2 14 Z', '#dbb561', 1);
    } else if (id === 0 || id === 4) {
      shape(c, 'M-9 -4 L1 12 L10 -4 Q3 0 -9 -4 Z', CREAM, 1.3);
      if (id === 0) shape(c, 'M1 0 L6 0 L5 5 L8 19 L4 23 L0 19 L2 5 Z', o.accent, 1.1);
      shape(c, 'M-10 -3 L-13 4 L-7 6 L-9 9 L1 18 M11 -2 L14 4 L9 7 M1 18 L1 27 M6 14 L13 14', null, 1.25);
      oval(c, 4, 23, .9, .9, CREAM);
      if (id === 4) shape(c, 'M-14 12 L-9 11 L-8 15 L-13 16 Z', o.accent, 1);
    } else if (id === 1) {
      shape(c, 'M-12 -1 L-8 -2 L-3 10 L9 9 L10 -3 L13 -2 L13 11 L17 25 L13 32 L-15 32 L-17 28 L-10 11 Z', o.accent, 1.7);
      shape(c, 'M-7 17 Q-2 21 4 17 Q3 22 -2 22 Q-6 22 -7 17 Z M-4 15 Q-6 12 -3 12 M0 15 Q-2 12 1 11 M-13 28 L13 28', null, 1.15, CREAM);
    } else if (id === 3) {
      shape(c, 'M-10 -4 L6 15 L12 -3 M-5 -3 L6 9 L8 -3 M6 15 L6 29', null, 2.1, CREAM);
      shape(c, 'M-17 22 Q0 25 16 21 L17 26 Q-4 30 -18 26 Z', o.accent, 1.25);
    } else {
      shape(c, 'M-15 0 Q-21 -2 -24 5 L-26 19 Q-26 25 -17 25 L-14 22 L-12 7 Z', '#71785a', 2);
      shape(c, 'M-23 12 L-18 12 M-24 16 Q-22 18 -19 18', null, 1.2, CREAM);
      shape(c, 'M-12 -4 L-2 5 L9 -4 M-9 0 L-7 7 L-2 5 L3 8 L8 1 M-15 25 L14 25', null, 1.3);
      shape(c, 'M-14 1 Q-10 13 -12 21', null, 3.1, '#58644e');
      shape(c, 'M-14 2 Q-11 13 -12 19', null, .75, CREAM);
    }
    hatch(c, -13, 20, 3, o.dark);
  }
  c.restore();
}

function spiral(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  oval(c, x, y, r + 1.4, r + 2, PAPER, 1.25, -.14);
  c.beginPath();
  for (let i = 0; i <= 30; i++) {
    const a = i / 30 * TAU * 1.65;
    const d = i / 30 * r;
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.strokeStyle = INK;
  c.lineWidth = 1.15;
  c.stroke();
}

function expression(c: CanvasRenderingContext2D, pose: Pose, id: number, kicker: boolean, o: Outfit): void {
  const shock = pose === 'fly' || pose === 'skid' || pose === 'ball' || pose === 'hit';
  if (pose === 'dizzy') {
    spiral(c, 6, -1, 4.6);
    spiral(c, 20, -2, 3.1);
    shape(c, 'M0 -9 L9 -11 M17 -9 L22 -8 M8 14 Q11 10 14 13 Q17 16 20 13', null, 1.55);
  } else if (shock) {
    oval(c, 6, -2, 7.1, 8.3, PAPER, 1.8, -.14);
    oval(c, 20, -3, 4.4, 6.9, PAPER, 1.55, -.14);
    oval(c, 8.4, -1, 1.8, 2.9, INK);
    oval(c, 21.5, -2, 1.35, 2.4, INK);
    shape(c, 'M-1 -13 Q3 -17 9 -13 M17 -13 Q20 -15 23 -12', null, 2.2);
    shape(c, 'M6 13 Q9 7 16 8 Q23 9 22 17 Q20 24 13 23 Q7 23 6 13 Z', '#57303a', 1.75);
    shape(c, 'M8 12 Q14 8 20 11 L19 13 Q13 14 8 12 Z', PAPER, 0);
    shape(c, 'M10 20 Q15 15 20 19 Q19 22 14 22 Z', '#dd8077', 0);
    shape(c, 'M-12 5 Q-12 0 -8 -4 Q-4 2 -6 6 Q-9 9 -12 5 Z', '#eaf4e9', 1.1);
    if (pose === 'hit') {
      // Eyes pop right out of the head on stalks.
      shape(c, 'M8 -3 L24 -7 M21 -4 L36 -6', null, 2.6);
      oval(c, 26, -8, 9.5, 10.5, PAPER, 2);
      oval(c, 40, -7, 7, 8.4, PAPER, 1.8);
      oval(c, 29, -8, 1.9, 2.6, INK);
      oval(c, 42.5, -7, 1.5, 2.2, INK);
    }
  } else if (kicker || id === 4) {
    shape(c, 'M-1 -9 Q4 -13 11 -10 M16 -10 L22 -11', null, 2.25);
    shape(c, 'M0 -3 Q6 -6 12 -3 Q8 1 2 0 Z', PAPER, 1.35);
    oval(c, 9, -2.6, 1.7, 2.25, INK);
    shape(c, 'M17 -4 Q20 -6 22 -4 M5 12 Q13 15 21 8 Q21 18 13 19 Q8 19 5 12 Z', PAPER, 1.55);
    shape(c, 'M9 16 Q14 17 19 13', null, .75, o.shade);
  } else {
    if (pose === 'phone' || pose === 'chill' || id === 3) {
      shape(c, 'M-1 -5 Q4 -1 11 -3 M16 -5 Q19 -2 22 -4', null, 1.8);
      if (pose === 'phone' && id !== 3) oval(c, 8.6, -.8, 1.35, 1.6, INK);
    } else {
      oval(c, 6, -3, 4.7, 5.5, PAPER, 1.3, -.15);
      oval(c, 19, -4, 3.2, 4.4, PAPER, 1.2, -.15);
      oval(c, 7.8, -2.5, 1.8, 2.8, INK);
      oval(c, 20.1, -3.5, 1.3, 2.4, INK);
    }
    shape(c, 'M0 -10 Q4 -13 9 -11 M17 -11 L21 -11 M8 12 Q14 16 20 10', null, 1.45);
    shape(c, 'M11 18 Q14 19 16 17', null, .85, o.shade);
  }
  shape(c, 'M20 6 Q23 5 24 3', null, 1, o.shade);
  if (id === 5) {
    shape(c, 'M-2 -5 Q1 -10 8 -9 Q14 -9 15 -3 Q15 4 8 5 Q0 6 -2 0 Z M17 -5 Q19 -9 23 -8 Q27 -7 27 -2 Q26 3 22 3 Q17 3 17 -5 Z M15 -3 Q16 -5 18 -4 M-3 -4 L-13 -6', null, 1.65, '#4f4143');
    shape(c, 'M0 -4 L2 -6 M19 -5 L21 -6', null, .9, PAPER);
  }
}

/** Paste a profile picture over the face as a round paper mask with an ink rim. */
function mask(c: CanvasRenderingContext2D, rig: Rig, face: CanvasImageSource): void {
  c.save();
  c.translate(...rig.head);
  c.rotate(rig.tilt);
  c.beginPath();
  c.arc(3, 0, 21, 0, TAU);
  c.fillStyle = PAPER; c.fill();
  c.save();
  c.clip();
  c.drawImage(face, -18, -21, 42, 42);
  c.restore();
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  // Strings tying the mask on, so it reads as worn rather than pasted.
  c.beginPath(); c.moveTo(-17, -6); c.lineTo(-25, -9); c.moveTo(23, -6); c.lineTo(27, -8);
  c.lineWidth = 1.4; c.stroke();
  c.restore();
}

function head(c: CanvasRenderingContext2D, rig: Rig, o: Outfit, id: number, kicker: boolean, pose: Pose, t: number): void {
  c.save();
  c.translate(...rig.head);
  c.rotate(rig.tilt);
  if (id === 2) c.scale(1.11, 1.04);
  if (id === 3) c.scale(.94, .93);
  if (kicker) {
    const flick = Math.sin(t * 12) * (pose === 'fly' || pose === 'kick' ? .3 : .12);
    c.save();
    c.translate(-23, -13);
    c.rotate(flick);
    shape(c, 'M4 -2 Q-10 -4 -30 -14 L-27 -6 L-35 -3 Q-12 -2 1 3 Z', '#b83c39', 2);
    shape(c, 'M2 0 Q-10 0 -30 9 L-20 10 L-24 16 Q-7 12 3 4 Z', '#d25243', 2);
    shape(c, 'M-25 -10 Q-13 -4 -4 -3 M-22 10 Q-11 6 -4 4', null, 1.1, '#ed9270');
    c.restore();
  }
  if (id === 2) {
    shape(c, 'M-10 -26 Q-16 -40 -8 -41 Q0 -42 3 -33 Q6 -30 4 -25 Z', o.hair, 2.45);
    shape(c, 'M-10 -36 Q-6 -39 -2 -34 M-10 -29 L3 -30', null, 1.75, o.accent);
  }
  shape(c, 'M-24 -8 C-25 -26 -13 -34 2 -32 C15 -33 24 -23 24 -9 L25 -4 L30 0 Q32 3 28 5 L25 6 C29 20 17 27 3 27 C-11 27 -23 20 -25 10 Q-28 2 -24 -8 Z', o.skin, 2.8);
  shape(c, 'M-23 -5 Q-18 4 -14 8 Q-13 20 1 23 Q13 27 23 17 Q20 25 5 26 Q-13 27 -21 16 Q-24 8 -23 -5 Z', o.shade, 0);
  shape(c, 'M1 -23 Q12 -26 17 -17 M24 -1 L27 1', null, 1.2, '#fff1d3a0');
  if (kicker || id === 4) {
    shape(c, 'M-24 8 Q-29 6 -28 -7 L-32 -14 L-25 -15 L-30 -24 L-20 -24 L-22 -31 L-9 -28 L-10 -35 L2 -31 Q17 -40 27 -33 Q32 -29 27 -22 Q34 -23 32 -17 Q29 -10 19 -13 L12 -19 Q9 -10 3 -12 L2 -19 Q-2 -10 -10 -8 L-11 4 L-16 9 Z', o.hair, 2.65);
    shape(c, 'M-23 -20 Q-18 -23 -11 -20 M-18 -25 L-8 -23 M-3 -27 Q9 -24 21 -31 Q26 -33 28 -30 M12 -23 Q21 -23 25 -26 M-23 -8 L-18 -10', null, 1.6, o.glint);
    if (id === 4) shape(c, 'M11 -28 Q20 -32 25 -31 Q22 -26 13 -26 Z', '#d49c64', 0);
    if (kicker) {
      shape(c, 'M-26 -14 Q-11 -16 0 -18 L14 -22 Q21 -24 26 -22 L27 -17 Q21 -18 15 -16 Q-6 -8 -23 -8 Z', '#ca453a', 1.9);
      shape(c, 'M-22 -12 Q-10 -12 2 -16 M17 -19 L22 -20', null, 1.2, '#f69a77');
    }
  } else if (id === 3) {
    shape(c, 'M-23 9 Q-28 7 -27 -4 L-30 -9 L-25 -12 L-27 -17 L-22 -17 L-23 -23 Q-16 -29 -10 -28 Q-17 -21 -10 -18 Q-10 -12 -16 -7 L-15 3 Z', o.hair, 2.15);
    shape(c, 'M-21 -15 L-16 -19 M-23 -9 L-19 -12 M6 -23 Q12 -25 16 -22 M9 -19 Q14 -20 18 -18', null, 1, '#a87363');
    shape(c, 'M-1 -11 Q2 -16 9 -13 L11 -10 Q4 -13 -1 -10 Z M16 -11 Q20 -15 24 -11 L24 -9 Z', o.hair, 1.2);
    shape(c, 'M9 10 Q12 7 16 9 Q21 7 24 8 Q24 13 20 14 L16 12 Q12 15 7 14 Z', o.hair, 1.15);
    shape(c, 'M-2 17 L0 20 M2 19 L4 22', null, 1, o.shade);
  } else if (id === 1) {
    shape(c, 'M-24 8 Q-28 3 -27 -11 Q-26 -28 -12 -31 Q0 -36 15 -28 Q24 -24 24 -15 L15 -17 L11 -22 L3 -16 L-10 -16 L-13 -3 L-18 8 Z', o.hair, 2.5);
    shape(c, 'M-26 -19 Q-12 -24 6 -24 Q17 -24 24 -21 L26 -15 Q17 -18 4 -17 Q-13 -17 -26 -12 Z', CREAM, 1.8);
    shape(c, 'M-25 -16 Q-10 -21 2 -21 Q16 -22 24 -18 M-22 -18 L-17 -16 M18 -23 L20 -19', null, 1.15, RED);
    shape(c, 'M-26 -16 Q-32 -19 -34 -12 Q-30 -10 -26 -13 Q-29 -10 -30 -6 Q-24 -7 -23 -13 Z', CREAM, 1.35);
  } else if (id === 2) {
    shape(c, 'M-24 9 Q-30 1 -26 -14 Q-22 -27 -10 -30 Q6 -37 18 -27 Q24 -23 24 -16 Q18 -18 13 -23 Q3 -17 -11 -17 L-14 -3 L-19 8 Z', o.hair, 2.55);
    shape(c, 'M-23 -10 Q-21 -22 -14 -24 M-8 -27 Q1 -30 8 -28', null, 1.7, o.glint);
  } else if (id === 5) {
    shape(c, 'M-25 9 Q-31 -3 -27 -17 Q-25 -31 -8 -34 Q9 -37 19 -28 Q25 -23 26 -15 Q22 -13 18 -15 L13 -20 L14 -14 Q6 -14 1 -19 L1 -14 Q-8 -14 -11 -17 L-12 -1 L-17 8 Z', o.hair, 2.5);
    shape(c, 'M-21 -19 Q-20 -26 -11 -29 M-17 -18 Q-15 -24 -7 -27 M-2 -30 Q7 -30 13 -26', null, 1.6, o.glint);
  } else {
    shape(c, 'M-24 9 Q-30 0 -28 -15 Q-27 -29 -10 -33 Q3 -36 13 -30 Q19 -31 25 -28 Q29 -25 26 -19 Q20 -14 12 -18 L6 -24 Q2 -16 -7 -13 L-11 -16 L-14 -2 L-17 8 Z', o.hair, 2.55);
    shape(c, 'M-25 -16 Q-25 -24 -15 -28 M-21 -15 Q-20 -23 -12 -26 M-9 -20 L5 -29 M9 -27 Q16 -23 22 -25', null, 1.55, o.glint);
  }
  shape(c, 'M-13 1 Q-19 -5 -23 0 Q-27 6 -22 12 Q-18 16 -13 11', o.skin, 1.8);
  shape(c, 'M-21 4 Q-17 1 -16 6 L-19 8', null, 1.25, o.shade);
  oval(c, -3, 10, 5.4, 3, '#d87b685c', 0, -.18);
  hatch(c, -7, 8, 3, '#955f59', 2.6);
  expression(c, pose, id, kicker, o);
  c.restore();
}

/** What each passer-by is busy with; drawn around (0, 0), about 20 units tall. */
function item(c: CanvasRenderingContext2D, id: number): void {
  if (id === 1) {
    // Ramen bowl.
    shape(c, 'M-12 -3 L12 -3 Q11 9 5 10 L-5 10 Q-11 9 -12 -3 Z', '#b9372f', 1.7);
    shape(c, 'M-10 0 L10 0', null, 1.1, CREAM);
    shape(c, 'M-9 -3 Q-4 -8 0 -4 Q4 -8 9 -3 Z', '#f0d58a', 1.2);
  } else if (id === 2) {
    // Rice ball.
    shape(c, 'M0 -11 Q4 -11 10 3 Q12 9 6 9 L-6 9 Q-12 9 -10 3 Q-4 -11 0 -11 Z', PAPER, 1.7);
    shape(c, 'M-6 2 L6 2 L7 9 L-7 9 Z', INK, 0);
  } else if (id === 3) {
    // Tea cup.
    shape(c, 'M-7 -7 L7 -7 L6 8 L-6 8 Z', '#6f8f7a', 1.7);
    shape(c, 'M-5 -2 L5 -2', null, 1, CREAM);
  } else if (id === 4) {
    // Comb.
    shape(c, 'M-11 -4 L11 -4 L11 1 L-11 1 Z', '#d49c64', 1.5);
    shape(c, 'M-9 1 L-9 8 M-6 1 L-6 8 M-3 1 L-3 8 M0 1 L0 8 M3 1 L3 8 M6 1 L6 8 M9 1 L9 8', null, 1.1);
  } else if (id === 5) {
    // A stack of books.
    shape(c, 'M-11 3 L10 3 L10 10 L-11 10 Z', '#81564e', 1.5);
    shape(c, 'M-9 -4 L12 -4 L12 3 L-9 3 Z', '#687056', 1.5);
    shape(c, 'M-12 -11 L8 -11 L8 -4 L-12 -4 Z', '#be9858', 1.5);
    shape(c, 'M-8 6 L6 6 M-6 -1 L8 -1 M-9 -8 L4 -8', null, .8, CREAM);
  } else {
    shape(c, 'M-5 -11 L4 -11 Q6 -11 6 -8 L6 9 Q6 11 4 11 L-5 11 Q-7 11 -7 8 L-7 -8 Q-7 -11 -5 -11 Z', '#45505d', 1.65);
    shape(c, 'M-5 -7 L3 -8 L3 7 L-5 8 Z', '#a6c4b7', .85);
    shape(c, 'M-4 -3 L1 -6 M-4 2 L2 -2 M-3 9 L0 9', null, .8, PAPER);
  }
}

/** The passer-by's item on its own (knocked out of their hands). */
export function drawItem(c: CanvasRenderingContext2D, x: number, y: number, s: number, variant: number, rot = 0): void {
  c.save();
  c.translate(x, y); c.rotate(rot); c.scale(s, s);
  c.lineCap = c.lineJoin = 'round';
  item(c, ((Math.trunc(variant) % 6) + 6) % 6);
  c.restore();
}

/** The item in the hand while standing, with its little business: noodles, steam. */
function held(c: CanvasRenderingContext2D, id: number, t: number): void {
  c.save();
  c.translate(38, -12);
  if (id === 0) c.rotate(.42);
  if (id === 4) { c.translate(-10, -52); c.rotate(-.5 + Math.sin(t * 7) * .25); }
  if (id === 5) c.translate(-2, 4);
  item(c, id);
  c.restore();
  if (id === 1) {
    // Noodles stretch from the bowl to the mouth and wobble as they are slurped.
    const w = Math.sin(t * 9) * 2;
    line(c, [[36, -16], [33 + w, -26], [31 - w, -34], [30, -40]], '#f0d58a', 2.4);
    line(c, [[40, -16], [37 - w, -27], [34 + w, -36], [32, -40]], '#f0d58a', 1.8);
  } else if (id === 3) {
    const k = (t * .7) % 1;
    c.save(); c.globalAlpha *= 1 - k;
    line(c, [[38, -24 - k * 12], [40, -29 - k * 12], [37, -34 - k * 12]], '#8a7f86', 1.3);
    c.restore();
  }
}

function orbit(c: CanvasRenderingContext2D, at: Point, t: number): void {
  c.save();
  c.translate(at[0], at[1] - 28);
  c.rotate(-.12);
  shape(c, 'M-39 -2 Q-44 -12 -12 -15 Q10 -17 27 -12 M38 -7 Q47 3 19 9 Q2 13 -24 9', null, 1, '#9e633e');
  for (let i = 0; i < 3; i++) {
    const a = t * 3.2 + i * TAU / 3 + .55;
    c.save();
    c.translate(Math.cos(a) * 38, Math.sin(a) * 12 - 3);
    c.rotate(a * .4);
    const s = i === 1 ? .72 : 1;
    c.scale(s, s);
    shape(c, 'M0 -8 L2 -3 L8 -2 L4 2 L5 8 L0 5 L-6 8 L-5 2 L-9 -2 L-3 -3 Z', i === 2 ? CREAM : '#e6ae56', 1.45);
    shape(c, 'M-4 -1 L-1 -2 L0 -5', null, 1, PAPER);
    c.restore();
  }
  c.restore();
}

/** Draw a right-facing character. Position is the nominal foot anchor; rot is in radians about the hips. */
export function drawPerson(c: CanvasRenderingContext2D, x: number, y: number, opts: PersonOptions = {}): void {
  const { scale = 1, pose = 'idle', rot = 0, time = 0, variant = 0, kicker = false, alpha = 1, face = null, wind = 0, bare = false, shoe = -1 } = opts;
  const index = Number.isFinite(variant) ? (Math.trunc(variant) % CAST.length + CAST.length) % CAST.length : 0;
  const id = kicker ? -1 : index;
  const o = kicker ? KICKER : CAST[index];
  const rig = poseRig(pose, kicker, time);
  if (kicker && pose === 'idle' && wind > 0) {
    // Rubber leg: the knee swings back and up, and the shin stretches far behind.
    const w = wind * wind;
    rig.nearLeg = [[12 - 34 * wind, 24 - 10 * wind], [1 - 58 * wind - 26 * w, 39 - 34 * wind]];
    rig.feet = [-.05 + 1.5 * wind, 0];
  }
  const sumo = id === 2;
  const shortSleeve = id === 1 || kicker;
  const offset = (p: Point, dx: number, dy: number): Point => [p[0] + dx, p[1] + dy];
  c.save();
  c.translate(x, y - 42 * scale);
  c.rotate(rot);
  c.scale(scale, scale);
  c.globalAlpha *= Math.max(0, Math.min(1, alpha));
  c.lineCap = c.lineJoin = 'round';
  leg(c, offset(rig.waist, 5, 1), rig.farLeg, rig.feet[1], o, true, kicker, sumo, id === 1, shoe, time);
  arm(c, offset(rig.shoulder, 10, 1), rig.farArm, rig.hands[1], o, true, pose === 'fly' || pose === 'skid', sumo, shortSleeve, kicker);
  // The striking thigh must read in front of the hip; standing thighs tuck under the hem.
  if (pose === 'kick') torso(c, rig, o, id, kicker);
  leg(c, offset(rig.waist, -6, 4), rig.nearLeg, rig.feet[0], o, false, kicker, sumo, id === 1, shoe, time);
  if (pose !== 'kick') torso(c, rig, o, id, kicker);
  head(c, rig, o, id, kicker, pose, time);
  if (face) mask(c, rig, face);
  if (pose === 'phone' && !bare) held(c, id, time);
  arm(c, offset(rig.shoulder, -10, 1), rig.nearArm, rig.hands[0], o, false, pose === 'fly' || pose === 'dizzy' || pose === 'skid', sumo, shortSleeve, kicker);
  if (pose === 'dizzy') orbit(c, rig.head, time);
  c.restore();
}
