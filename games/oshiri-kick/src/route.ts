import { drawPerson } from './cast';
import type { Prop } from './flight';

type View = { w: number; h: number; left: number; ground: number; z: number; time: number };
type Pen = CanvasRenderingContext2D;
const INK = '#352932';
const PAPER = '#fff4d9';
const BLUE = '#506975';
// The street you aim on is drawn at human scale; past it the land is drawn at map scale
// (100 units = 1 km, about ten houses per km), so a 10 km flight passes a hundred houses.
export const TOWN_END = 160;
/** How much bigger than map scale the countryside's buildings are drawn. */
const DIORAMA = 2.6;
const TAU = Math.PI * 2;

function noise(i: number): number {
  const n = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  return n - Math.floor(n);
}

function poly(c: Pen, fill: string | null, edge: string | null, weight: number, ...points: number[]): void {
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  if (fill) {
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = weight;
    c.stroke();
  }
}

function box(c: Pen, x: number, y: number, w: number, h: number, fill: string, edge?: string, weight = 1): void {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = weight;
    c.strokeRect(x, y, w, h);
  }
}

function oval(c: Pen, x: number, y: number, rx: number, ry: number, fill: string, edge?: string, weight = 1): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fillStyle = fill;
  c.fill();
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = weight;
    c.stroke();
  }
}

function hatch(c: Pen, x: number, y: number, w: number, h: number, color: string, step = 5): void {
  c.beginPath();
  for (let d = step; d < w + h; d += step) {
    c.moveTo(x + Math.max(0, d - h), y + Math.min(d, h));
    c.lineTo(x + Math.min(d, w), y + Math.max(0, d - w));
  }
  c.strokeStyle = color;
  c.lineWidth = .7;
  c.stroke();
}

function cloud(c: Pen, x: number, y: number, scale: number, bold: boolean): void {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  const edge = bold ? '#b08a70' : '#cead8b';
  c.beginPath();
  c.moveTo(-127, 15);
  c.bezierCurveTo(-112, 10, -117, -1, -94, 0);
  c.bezierCurveTo(-88, -18, -70, -23, -55, -15);
  c.bezierCurveTo(-52, -41, -25, -53, -2, -38);
  c.bezierCurveTo(17, -60, 48, -45, 52, -23);
  c.bezierCurveTo(72, -28, 88, -14, 91, 0);
  c.bezierCurveTo(110, -7, 118, 11, 139, 13);
  c.quadraticCurveTo(93, 25, 55, 20);
  c.quadraticCurveTo(15, 32, -22, 22);
  c.quadraticCurveTo(-71, 30, -127, 15);
  c.closePath();
  c.fillStyle = '#fff7e1';
  c.fill();
  c.strokeStyle = edge;
  c.lineWidth = bold ? 1.15 : .7;
  c.stroke();
  c.save();
  c.clip();
  c.fillStyle = bold ? '#bc9476' : '#d2b495';
  c.beginPath();
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 43; i++) {
      const xx = -125 + i * 6 + row % 2 * 3;
      const yy = 6 + row * 4 + Math.cos(i * .23) * 4;
      const r = .38 + row * .11;
      c.moveTo(xx + r, yy);
      c.arc(xx, yy, r, 0, TAU);
    }
  }
  c.fill();
  c.restore();
  c.beginPath();
  c.moveTo(-78, 1);
  c.quadraticCurveTo(-65, -9, -48, -4);
  c.moveTo(-39, -13);
  c.quadraticCurveTo(-31, -31, -13, -29);
  c.moveTo(14, -25);
  c.quadraticCurveTo(33, -35, 42, -15);
  c.moveTo(63, 4);
  c.quadraticCurveTo(78, -1, 87, 5);
  c.stroke();
  poly(c, null, edge, .6, -138, 25, -105, 25);
  poly(c, null, edge, .6, 96, 27, 143, 27);
  c.restore();
}

function sky(c: Pen, v: View): void {
  const lift = Math.max(0, (v.ground - v.h) / v.z);
  const high = Math.min(1, lift / 240);
  const wash = c.createLinearGradient(0, 0, 0, v.h);
  wash.addColorStop(0, '#fff6df');
  wash.addColorStop(.55, '#f5e5c7');
  wash.addColorStop(1, '#ead0a7');
  box(c, 0, 0, v.w, v.h, '#fff6df');
  c.fillStyle = wash;
  c.fillRect(0, 0, v.w, v.h);
  // The higher the camera climbs, the more the paper sky gives way to blue, then to night.
  // Height of the middle of the screen above the street, in drawn units.
  const mid = Math.max(0, (v.ground - v.h * .5) / v.z);
  const blue = Math.min(1, Math.max(0, (mid - 420) / 1300));
  const night = Math.min(1, Math.max(0, (mid - 3600) / 3400));
  if (blue > 0) {
    const air = c.createLinearGradient(0, 0, 0, v.h);
    air.addColorStop(0, '#8cc3d8'); air.addColorStop(.7, '#cfe6e6'); air.addColorStop(1, '#f3e6c8');
    c.save(); c.globalAlpha = blue * .92; c.fillStyle = air; c.fillRect(0, 0, v.w, v.h); c.restore();
  }
  if (night > 0) {
    const dark = c.createLinearGradient(0, 0, 0, v.h);
    dark.addColorStop(0, '#1d1b3a'); dark.addColorStop(.6, '#3b4f7a'); dark.addColorStop(1, '#8cc3d8');
    c.save(); c.globalAlpha = night * .95; c.fillStyle = dark; c.fillRect(0, 0, v.w, v.h);
    // Stars come out, twinkling, and drift slowly as the flight moves on.
    for (let i = 0; i < 46; i++) {
      const sx = ((noise(i + 400) * (v.w + 60) - v.left * v.z * .02) % (v.w + 60) + v.w + 60) % (v.w + 60) - 30;
      const sy = noise(i + 460) * v.h * .8;
      c.globalAlpha = night * (.45 + .55 * Math.abs(Math.sin(v.time * (1.5 + noise(i) * 3) + i)));
      const r = 1 + noise(i + 520) * 1.8;
      c.fillStyle = '#fff6df';
      c.beginPath(); c.moveTo(sx, sy - r * 2.2); c.lineTo(sx + r * .6, sy - r * .6); c.lineTo(sx + r * 2.2, sy); c.lineTo(sx + r * .6, sy + r * .6);
      c.lineTo(sx, sy + r * 2.2); c.lineTo(sx - r * .6, sy + r * .6); c.lineTo(sx - r * 2.2, sy); c.lineTo(sx - r * .6, sy - r * .6); c.closePath(); c.fill();
    }
    c.restore();
  }
  const drift = v.left * v.z * .105 + v.time * 2.2;
  const s = Math.max(.65, Math.min(1.35, v.z));
  const pitch = 380 * s;
  const first = Math.floor(drift / pitch) - 1;
  const last = Math.ceil((drift + v.w) / pitch) + 1;
  for (let i = first; i <= last; i++) {
    cloud(c, i * pitch - drift + 70 * s, v.h * (.26 + .09 * noise(i)), (.54 + noise(i + 6) * .25) * s, false);
    if (high > 0) {
      c.save();
      c.globalAlpha *= high;
      cloud(c, (i + .55) * pitch - drift, v.h * (.75 + .13 * noise(i + 20)) + (1 - high) * v.h * .32,
        (1 + noise(i + 80) * .62) * s, true);
      c.restore();
    }
  }
  // Fixed screen-space paper grain; sparse enough to stay behind small HUD type.
  c.fillStyle = 'rgba(95,60,43,.09)';
  for (let y = 6; y < v.h; y += 9) {
    for (let x = 6; x < v.w; x += 11) {
      const n = noise(x * 17 + y * 73);
      if (n > .47) c.fillRect(x + n * 7, y + n * 4, n > .91 ? 1.3 : .7, .7);
    }
  }
}

function world(c: Pen, v: View): void {
  c.translate(-v.left * v.z, v.ground);
  c.scale(v.z, v.z);
}

function band(c: Pen, v: View, start: number, end: number, draw: () => void): void {
  const a = Math.max(0, (start - v.left) * v.z);
  const b = Math.min(v.w, (end - v.left) * v.z);
  if (b <= a) return;
  c.save();
  c.beginPath();
  c.rect(a, 0, b - a, v.h);
  c.clip();
  draw();
  c.restore();
}

function skyline(c: Pen, v: View, start: number, end: number): void {
  const pitch = 71;
  const drift = v.left * .42;
  const floor = Math.min(v.h, v.ground - 17 * v.z);
  const first = Math.floor(drift / pitch) - 1;
  const last = Math.ceil((drift + v.w / v.z) / pitch);
  c.save();
  c.translate(-drift * v.z, v.ground);
  c.scale(v.z, v.z);
  for (let i = first; i <= last; i++) {
    const x = i * pitch;
    const h = 88 + 130 * noise(i);
    const w = 32 + 38 * noise(i + 12);
    const wx = v.left + x - drift;
    const fade = Math.min(1, Math.max(0, (end - wx) / 360), (wx - start) / 230);
    const bottom = (floor - v.ground) / v.z;
    if (fade <= 0 || h + bottom <= 0) continue;
    c.save();
    c.globalAlpha *= fade * .72;
    box(c, x, -h, w, h + bottom, '#dfc8ab', '#bd9f84');
    box(c, x + 10, -h - 7, 14, 7, '#d5b99b');
    for (let y = -h + 11; y < Math.min(-27, bottom); y += 15) {
      for (let j = 7; j < w - 4; j += 11) box(c, x + j, y, 4, 5, '#bb9e82');
    }
    c.restore();
  }
  c.restore();
}

function marketPlate(c: Pen, v: View, image: HTMLImageElement): void {
  const scale = v.z;
  const width = 1230 * scale;
  const height = width * image.naturalHeight / image.naturalWidth;
  const x = -280 * scale - v.left * scale * .48;
  const y = v.ground - height + 21 * scale;
  const altitudeFade = Math.max(0, 1 - Math.max(0, (v.ground - v.h) / scale) / 180);
  if (!altitudeFade || x >= v.w || x + width <= 0 || y >= v.h || y + height <= 0) return;
  // Source slices let the plate dissolve into the drawn street without an offscreen canvas.
  c.save();
  const opacity = c.globalAlpha * .8 * altitudeFade;
  const sw = image.naturalWidth;
  const sh = image.naturalHeight;
  const solid = .72;
  c.globalAlpha = opacity;
  c.drawImage(image, 0, 0, sw * solid, sh, x, y, width * solid, height);
  for (let i = 0; i < 28; i++) {
    const step = (1 - solid) / 28;
    const t = solid + i * step;
    c.globalAlpha = opacity * (1 - (i + .5) / 28) ** 1.6;
    c.drawImage(image, t * sw, 0, step * sw, sh, x + t * width, y, step * width, height);
  }
  const fade = c.createLinearGradient(0, y, 0, y + height * .25);
  fade.addColorStop(0, 'rgba(250,237,211,.86)');
  fade.addColorStop(1, 'rgba(250,237,211,0)');
  c.globalAlpha = opacity;
  c.fillStyle = fade;
  c.fillRect(x, y, width * solid, height * .25);
  c.restore();
}

function storefront(c: Pen, x: number, w: number, i: number): void {
  const top = -120 - Math.floor(noise(i + 158) * 65);
  const paint = ['#b3856c', '#8c9690', '#c7a878', '#bc9181'][((i % 4) + 4) % 4];
  const fabric = ['#8d5851', '#55727b', '#887d5f'][((i % 3) + 3) % 3];
  c.save();
  c.translate(x, 0);
  box(c, 0, top, w, -top, '#e3c6a1', '#81655a', 1.2);
  box(c, 4, top + 13, w - 8, 41, paint, '#81655a');
  const pitch = (w - 18) / 3;
  for (let j = 0; j < 3; j++) {
    const a = 9 + j * pitch;
    box(c, a, top + 20, pitch - 6, 25, '#f0dbb5', '#7c635a');
    poly(c, null, '#9c7f69', 1, a + (pitch - 6) / 2, top + 20, a + (pitch - 6) / 2, top + 45);
    hatch(c, a + 2, top + 22, pitch - 10, 20, '#bd9d7e', 7);
  }
  poly(c, paint, '#745a54', 1.35, -7, top + 9, 3, top - 6, w - 5, top - 6, w + 8, top + 10);
  for (let j = 2; j < w; j += 7) poly(c, null, '#796459', .75, j, top + 7, j + 4, top - 3);
  box(c, 8, -74, w - 16, 74, '#8b7060', '#755c52');
  box(c, 15, -62, w * .43, 62, '#d3b28f', '#6e5b51');
  box(c, w * .62, -63, w * .26, 34, '#c5b59b', '#6e5b51');
  hatch(c, w * .63, -61, w * .23, 29, '#a68d76', 6);
  for (let j = 17; j < w * .5; j += 7) poly(c, null, '#8d7767', .85, j, -59, j, -2);
  poly(c, '#d7aa78', '#755a51', 1.4, -3, -80, w + 3, -80, w + 8, -70, -7, -70);
  const panel = (w - 18) / 4;
  for (let j = 0; j < 4; j++) {
    const a = 9 + j * panel;
    poly(c, fabric, '#6e5751', .8, a, -69, a + panel - 1, -69, a + panel - 2, -48 - j % 2, a + 1, -47);
  }
  // Neutral shop crests, not lettering.
  oval(c, w * .5, -58, 6, 6, '#e7cfaa');
  poly(c, null, fabric, 1, w * .5 - 5, -57, w * .5, -61, w * .5 + 5, -57);
  if (i % 2) {
    poly(c, null, '#735d53', 1, w - 9, -78, w - 9, -63);
    oval(c, w - 9, -56, 6, 9, '#ce8e74', '#896153');
    for (let j = -3; j <= 3; j += 3) poly(c, null, '#a76c5d', .7, w - 13, -56 + j, w - 5, -56 + j);
  }
  c.restore();
}

function shopping(c: Pen, v: View, market: HTMLImageElement | null, right: number): void {
  const ready = market && market.complete && market.naturalWidth > 0 && market.naturalHeight > 0;
  skyline(c, v, -10000, TOWN_END);
  if (ready) marketPlate(c, v, market);
  c.save();
  world(c, v);
  const first = Math.floor(v.left / 143) - 1;
  const last = Math.min(15, Math.ceil(right / 143));
  for (let i = first; i <= last; i++) {
    const x = i * 143 + 8;
    if (ready && x > -490 && x < 260) continue;
    c.save();
    c.globalAlpha *= ready && x < 600 && x > -650 ? .65 : .92;
    storefront(c, x, 123 + 12 * noise(i + 14), i);
    c.restore();
  }
  for (let i = Math.floor(v.left / 365) - 1; i <= Math.min(6, Math.ceil(right / 365)); i++) {
    const x = i * 365 + 46;
    const top = -198 - 14 * Math.sin(i * 1.9);
    const next = -198 - 14 * Math.sin((i + 1) * 1.9);
    if (i < 5) {
      c.strokeStyle = '#715a56';
      c.lineWidth = .95;
      for (let j = 0; j < 3; j++) {
        c.beginPath();
        c.moveTo(x, top + j * 7);
        c.quadraticCurveTo(x + 150, (top + next) / 2 + 44 + j * 8, x + 365, next + j * 7);
        c.stroke();
      }
    }
    poly(c, '#a78a70', '#6c5751', 1.3, x - 3, -2, x - 1, top - 12, x + 4, top - 12, x + 6, -2);
    poly(c, null, '#67544e', 2.2, x - 13, top + 3, x + 14, top + 3);
    for (const j of [-10, 1, 11]) oval(c, x + j, top, 2.2, 2.9, '#c5ae8c', '#79625a');
  }
  c.restore();
}

function hills(c: Pen, v: View, right: number): void {
  c.save();
  world(c, v);
  for (let layer = 0; layer < 2; layer++) {
    const base = -37 - layer * 14;
    const pitch = 480 - layer * 166;
    const first = Math.max(4 + layer * 3, Math.floor(v.left / pitch) - 1);
    const last = Math.min(9 + layer * 6, Math.ceil(right / pitch) + 1);
    if (first > last) continue;
    c.beginPath();
    c.moveTo(first * pitch, base);
    for (let i = first; i <= last; i++) {
      const x = i * pitch;
      const h = 26 + 67 * noise(i + layer * 71);
      c.bezierCurveTo(x + pitch * .28, base - h * 1.4, x + pitch * .62, base - h, x + pitch, base);
    }
    c.lineTo((last + 1) * pitch, 0);
    c.lineTo(first * pitch, 0);
    c.closePath();
    c.fillStyle = layer === 0 ? '#d1bda1' : '#b5ae8c';
    c.fill();
    c.strokeStyle = layer === 0 ? '#b7a086' : '#a29879';
    c.lineWidth = 1;
    c.stroke();
  }
  c.restore();
}

function scarecrow(c: Pen, x: number): void {
  c.save();
  c.translate(x, -20);
  poly(c, null, '#75664e', 3, 4, 3, 0, -72);
  poly(c, null, '#75664e', 2.4, -29, -52, 28, -46);
  poly(c, '#a26d5b', '#746052', 1.1, -9, -52, -25, -56, -30, -47, -14, -42, -17, -28, 11, -26, 12, -43, 24, -40, 29, -50, 10, -54);
  oval(c, 1, -61, 8, 9, '#d7b583', '#79604e');
  poly(c, '#c5a266', '#79604e', 1.15, -18, -62, -10, -66, -5, -76, 7, -77, 13, -69, 22, -66, 13, -62, -9, -61);
  for (let i = -11; i <= 11; i += 5) poly(c, null, '#e1c395', .75, i, -67, i + 7, -68);
  poly(c, null, '#e2b184', 1, -2, -53, 1, -35, 5, -29);
  c.restore();
}


function boat(c: Pen, x: number, y: number, s: number, i: number, t: number): void {
  c.save();
  c.translate(x, y + Math.sin(t * 1.1 + i) * 1.6);
  c.scale(s, s);
  c.rotate(Math.sin(t + i) * .025);
  poly(c, null, '#e3d9bd', 1, -45, 8, -23, 8, -9, 6, 22, 6, 46, 4);
  poly(c, i % 2 ? '#9a685f' : '#687a7a', '#615f56', 1.2, -30, 0, 32, -2, 23, 8, -22, 8);
  poly(c, null, '#6d6157', 1.35, -3, 0, -3, -40);
  poly(c, '#f4e3c0', '#8c7868', 1, 0, -35, 23, -7, 0, -7);
  poly(c, '#d6bb9c', '#8c7868', 1, -7, -26, -21, -7, -7, -7);
  c.restore();
}

function lighthouse(c: Pen, x: number): void {
  c.save();
  c.translate(x, -42);
  poly(c, '#a59b82', '#8b7e6c', 1, -69, 6, -50, -4, -26, -5, -17, -12, 18, -12, 41, -2, 62, 5);
  poly(c, '#efe0bb', '#78645d', 1.4, -18, -6, -10, -97, 10, -97, 19, -6);
  poly(c, '#b17265', '#9d685d', .8, -15, -40, -13, -59, 14, -59, 16, -40);
  poly(c, '#b17265', '#9d685d', .8, -11, -72, -10, -88, 11, -88, 12, -72);
  poly(c, null, '#9e826e', 1.1, 9, -91, 14, -9);
  box(c, -16, -117, 32, 20, '#d8b678', '#75645c', 1.2);
  for (const j of [-10, 0, 10]) poly(c, null, '#7b6a5f', 1.25, j, -117, j, -96);
  poly(c, '#ad7162', '#78645d', 1.2, -21, -117, 0, -131, 21, -117);
  poly(c, null, '#78645d', 1.6, 0, -131, 0, -137);
  box(c, -21, -99, 42, 5, '#b98572', '#78645d');
  box(c, -3, -20, 7, 14, '#a48b70', '#806d60');
  hatch(c, -29, -5, 58, 6, '#877b68');
  c.restore();
}


function pavement(c: Pen, v: View, right: number): void {
  const depth = Math.max(0, (v.h - v.ground) / v.z);
  c.save();
  world(c, v);
  const width = right - v.left;
  box(c, v.left, -3, width, 25, '#e9d3ae');
  if (depth > 22) box(c, v.left, 22, width, depth - 22, '#c9b397');
  box(c, v.left, 18, width, 5, '#d7b993');
  poly(c, null, '#8d7160', 1.25, v.left, 0, right, 0);
  poly(c, null, '#a68a70', 1, v.left, 18, right, 18);
  poly(c, null, '#9b816b', .9, v.left, 23, right, 23);
  for (let i = Math.floor(v.left / 37) - 1; i <= Math.ceil(right / 37); i++) {
    const x = i * 37;
    poly(c, null, '#c0a284', .8, x, 1, x - 4, 17);
    poly(c, null, '#f3dfb9', 1, x + 3, 4, x + 23, 4);
    if (i % 2 === 0) hatch(c, x + 11, 19, 17, 3, '#b29379', 4);
    if (i % 4 === 2 && depth > 42) {
      poly(c, '#e4cbab', null, 0, x, 43, x + 47, 43, x + 49, 45, x + 3, 45);
    }
  }
  c.restore();
}

/** Background pass in logical screen pixels. Logical ground is also the actor foot line. */
export function drawRoute(c: CanvasRenderingContext2D, view: View, market: HTMLImageElement | null): void {
  const v = view;
  if (v.w <= 0 || v.h <= 0 || !Number.isFinite(v.z) || v.z <= 0) return;
  c.save();
  c.beginPath();
  c.rect(0, 0, v.w, v.h);
  c.clip();
  c.lineJoin = c.lineCap = 'round';
  sky(c, v);
  const right = v.left + v.w / v.z;
  if (v.ground >= -24 * v.z && v.ground - 430 * v.z < v.h) {
    band(c, v, -Infinity, TOWN_END, () => shopping(c, v, market, right));
    band(c, v, TOWN_END, Infinity, () => countryside(c, v, right));
  }
  if (v.ground < v.h && v.ground >= -28 * v.z) pavement(c, v, right);
  c.restore();
}

/** A manhole lid that springs up like a trampoline (sits on the pavement). */
function manhole(c: Pen, used: boolean, time: number): void {
  const pop = used ? Math.max(0, 1 - (time % 1.2)) * 0 : 0;
  oval(c, 0, 6, 34, 7, '#5d4d45', INK, 2);
  oval(c, 0, 4 - pop, 30, 5.5, used ? '#8f7c6c' : '#a28a63', INK, 1.6);
  for (const dx of [-16, -6, 4, 14]) poly(c, null, INK, 1, dx, 1, dx + 6, 7);
  if (!used) {
    // Coil peeking out: the lid is a spring.
    c.beginPath();
    for (let i = 0; i < 4; i++) c.ellipse(0, -2 - i * 3, 8, 1.6, 0, 0, Math.PI * 2);
    c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke();
  }
}

/** A carp streamer on a pole: it catches the flyer and carries them on the wind. */
function koinobori(c: Pen, p: Prop, time: number): void {
  const wave = Math.sin(time * 5 + p.x);
  const pole = p.y + 30;
  c.beginPath(); c.moveTo(-58, -34); c.lineTo(-58, pole); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
  oval(c, -58, -36, 4, 4, '#d6a23f', INK, 1.2);
  const body = (dy: number, color: string, len: number) => {
    c.save(); c.translate(-56, dy);
    c.beginPath();
    c.moveTo(0, -10);
    c.bezierCurveTo(len * .4, -14 + wave * 2, len * .8, -9 - wave * 3, len, -12 + wave * 4);
    c.lineTo(len - 10, 0 + wave);
    c.lineTo(len, 12 + wave * 4);
    c.bezierCurveTo(len * .8, 9 - wave * 3, len * .4, 14 + wave * 2, 0, 10);
    c.closePath();
    c.fillStyle = color; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
    oval(c, 9, -2, 4.5, 4.5, PAPER, INK, 1.2); oval(c, 9, -2, 1.8, 1.8, INK);
    for (let i = 1; i < 4; i++) { c.beginPath(); c.arc(16 + i * len * .18, 0, 6, -1, 1); c.strokeStyle = '#281f2580'; c.lineWidth = 1; c.stroke(); }
    c.restore();
  };
  body(-14, p.used ? '#a77a6e' : '#c64b3c', 108);
  body(14, p.used ? '#7b8790' : BLUE, 84);
}

/** A vermilion torii gate. Flying through it brings luck (bonus coins). */
function torii(c: Pen, used: boolean): void {
  const red = used ? '#b98a7f' : '#c23a1f';
  for (const dx of [-26, 26]) poly(c, red, INK, 2, dx - 5, 70, dx + 5, 70, dx + 4, -52, dx - 4, -52);
  poly(c, red, INK, 2, -40, -40, 40, -40, 38, -32, -38, -32);
  poly(c, INK, INK, 1, -50, -62, 50, -62, 44, -52, -44, -52);
  poly(c, red, INK, 2, -46, -60, 46, -60, 42, -53, -42, -53);
  poly(c, PAPER, INK, 1.4, -6, -52, 6, -52, 6, -40, -6, -40);
}

function awning(c: Pen, altitude: number, used: boolean): void {
  const sag = used ? 7 : 0;
  for (const x of [-35, 35]) {
    poly(c, null, '#897060', 2, x, 11, x + 3, Math.max(15, altitude - 3));
    poly(c, null, '#e3ba86', .85, x + 1, 12, x + 4, Math.max(15, altitude - 4));
  }
  poly(c, '#f6d9a8', INK, 2.25, -50, 8, -40, -18 + sag, 38, -18 + sag, 51, 8, 47, 17, -47, 17);
  for (let i = 0; i < 7; i++) {
    const a = (i + 1) / 7;
    const b = i / 7;
    const x = -50 + 101 * b;
    const end = -50 + 101 * a;
    const tx = -40 + 78 * b;
    const te = -40 + 78 * a;
    if (i % 2 === 0) {
      poly(c, used ? '#9d695d' : '#ce5a49', null, 0, tx, -17 + sag, te, -17 + sag, end, 8, x, 8);
    }
    c.beginPath();
    c.moveTo(x, 8);
    c.lineTo(end, 8);
    c.lineTo(end - 2, 13);
    c.quadraticCurveTo((x + end) / 2, 22, x + 2, 13);
    c.closePath();
    c.fillStyle = i % 2 ? '#eac391' : '#a7443d';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.2;
    c.stroke();
  }
  poly(c, null, '#fff1c9', 1.45, -37, -14 + sag, -7, -14 + sag, 14, -13 + sag, 36, -14 + sag);
}

function balloon(c: Pen, p: Prop, time: number): void {
  const sway = Math.sin(time * 3 + p.x * .01);
  if (p.used) {
    c.beginPath();
    c.moveTo(3, 17);
    c.bezierCurveTo(-14 + sway * 3, 31, 13, 32, -3, 47);
    c.strokeStyle = '#957462';
    c.lineWidth = 1.4;
    c.stroke();
    poly(c, '#b97967', INK, 1, -2, 13, 5, 15, 3, 20, -4, 18);
    return;
  }
  const red = p.variant % 2 === 0;
  c.rotate(sway * .055);
  c.beginPath();
  c.moveTo(2, 17);
  c.bezierCurveTo(-15, 17, 14 + sway * 8, 34, -5, 44);
  c.quadraticCurveTo(-11, 47, -5, 53);
  c.strokeStyle = INK;
  c.lineWidth = 1.35;
  c.stroke();
  poly(c, red ? '#bf584d' : '#bf9b52', INK, 1.3, 0, 13, -5, 22, 7, 21);
  oval(c, 0, -7, 24, 25, red ? '#dc7060' : '#dfb65d', INK, 2.25);
  c.beginPath();
  c.moveTo(16, -22);
  c.bezierCurveTo(22, 0, 8, 14, -12, 13);
  c.bezierCurveTo(10, 28, 33, 1, 16, -22);
  c.fillStyle = red ? '#ba554d' : '#ba924c';
  c.fill();
  oval(c, -9, -17, 7, 6, PAPER);
  oval(c, -14, -8, 2, 2.7, '#f6d9b4');
  poly(c, null, PAPER, 1, -12, -25, -6, -27, 1, -27);
}

function star(c: Pen, x: number, y: number, r: number, fill: string): void {
  poly(c, fill, null, 0, x, y - r, x + r * .22, y - r * .23, x + r * .75, y, x + r * .22, y + r * .23,
    x, y + r, x - r * .22, y + r * .23, x - r * .75, y, x - r * .22, y - r * .23);
}

function firework(c: Pen, p: Prop, time: number): void {
  c.rotate(p.variant % 2 ? -.23 : .28);
  const gold = '#edb84d';
  c.beginPath();
  c.moveTo(8, -37);
  c.quadraticCurveTo(25, -41, 23, -53);
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.stroke();
  if (!p.used) {
    const r = 7 + Math.sin(time * 17 + p.x) * 2;
    star(c, 23, -51, r, gold);
    star(c, -19, -45, 5, '#db7354');
    star(c, 28, 13, 7, gold);
    poly(c, null, '#b77848', 1.1, 30, -46, 35, -43);
    poly(c, null, '#b77848', 1.1, 15, -56, 11, -59);
  }
  const red = p.used ? '#85766f' : '#d94e41';
  poly(c, '#9b775c', INK, 1.5, -6, 27, -2, 27, -2, 52, -6, 53);
  box(c, -15, -36, 30, 67, red, INK, 2);
  oval(c, 0, -36, 15, 5, p.used ? '#554751' : '#edab53', INK, 1.8);
  poly(c, '#f4c77b', INK, 1, -15, -23, 15, -23, 15, -16, -15, -16);
  poly(c, '#f4c77b', INK, 1, -15, 20, 15, 20, 15, 27, -15, 27);
  poly(c, null, '#f69760', 1.55, -10, -14, -10, 16);
  oval(c, 0, 2, 8, 10, p.used ? '#b9a486' : '#6d525b');
  star(c, 0, 2, 8, PAPER);
}

function crow(c: Pen, p: Prop, time: number): void {
  if (p.used) return;
  const wing = Math.sin(time * 13 + p.x * .05);
  if (p.variant % 2) c.scale(-1, 1);
  poly(c, '#494353', INK, 1.9, -12, 4, -36, 11, -31, 2, -41, -1, -12, -5);
  poly(c, '#544e61', INK, 1.8, -1, -1, -13, -11 - wing * 8, -24, -20 - wing * 8, -3, -16 - wing * 8, 15, -3);
  oval(c, -1, 3, 22, 11, '#413a4a', INK, 1.9);
  oval(c, 17, -5, 11, 10, '#4c4354', INK, 1.8);
  poly(c, '#9f856c', INK, 1.5, 24, -8, 36, -4, 25, -1);
  poly(c, '#665e72', INK, 1.8, 8, 4, -8, 6, -27, 8 + wing * 16, -17, -5 + wing * 5, -1, -4);
  poly(c, null, '#988a93', 1.1, -18, 4 + wing * 9, -9, 1 + wing * 5, 1, 0);
  oval(c, 20, -7, 2.8, 2.6, '#f8d399');
  oval(c, 21, -7, 1.2, 1.5, INK);
  poly(c, null, '#6a5660', 1.25, -11, 15, -6, 17, -3, 15);
}

function vending(c: Pen, p: Prop): void {
  const base = p.y;
  const red = p.variant % 2 === 0;
  const body = red ? '#c95d4f' : '#608392';
  const side = red ? '#994c49' : '#435e70';
  oval(c, 1, base, 34, 4, '#a6927a');
  poly(c, side, INK, 2, 20, base - 76, 31, base - 69, 31, base - 6, 20, base - 1);
  box(c, -27, base - 76, 47, 75, body, INK, 2.2);
  box(c, -23, base - 71, 39, 7, '#f2d197', INK);
  box(c, -22, base - 60, 37, 31, '#eadbb9', INK, 1.5);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 5; i++) {
      const xx = -20 + i * 7;
      const yy = base - 56 + row * 14;
      const palette = ['#b7564e', '#798d68', '#c39b52', BLUE, '#a77578'];
      box(c, xx, yy, 4.5, 8, palette[(i + row * 2) % palette.length], '#79645b', .65);
      box(c, xx + 1, yy + 1, 2, 2, '#fae2b5');
      oval(c, xx + 2, yy + 10, 1.25, .9, p.used ? '#928477' : '#ab7350');
    }
  }
  box(c, -18, base - 19, 24, 9, '#4f4148', INK);
  box(c, 9, base - 25, 7, 12, '#e9bf89', INK);
  poly(c, null, INK, 1.2, 11, base - 21, 14, base - 21);
  if (p.used) poly(c, null, '#8e5753', 1, -22, base - 58, -14, base - 51, -15, base - 47, -7, base - 40);
  hatch(c, 21, base - 27, 9, 17, '#664a50', 4);
}

/** Foreground pass: the caller supplies the world transform; prop altitude is positive upward. */
export function drawProp(c: CanvasRenderingContext2D, prop: Prop, time: number): void {
  c.save();
  c.translate(prop.x, -prop.y);
  c.lineCap = c.lineJoin = 'round';
  switch (prop.kind) {
    case 'awning': awning(c, prop.y, prop.used); break;
    case 'balloon': balloon(c, prop, time); break;
    case 'firework': firework(c, prop, time); break;
    case 'crow': crow(c, prop, time); break;
    case 'vending': vending(c, prop); break;
    case 'manhole': manhole(c, prop.used, time); break;
    case 'koinobori': koinobori(c, prop, time); break;
    case 'torii': torii(c, prop.used); break;
    case 'person':
      if (!prop.used) {
        oval(c, 0, prop.y, 20, 3, '#ac957b');
        drawPerson(c, 0, prop.y, { scale: .72, time, variant: prop.variant, pose: prop.variant === 0 ? 'phone' : 'idle' });
      }
      break;
  }
  c.restore();
}

// ---------------------------------------------------------------------------
// Map-scale countryside: zones of 2-6 km, each drawn small so distance reads.

export type Zone = 'houses' | 'highrise' | 'river' | 'paddy' | 'factory' | 'forest' | 'coast';
const ZONE_ORDER: readonly Zone[] = ['houses', 'river', 'paddy', 'factory', 'houses', 'forest', 'highrise', 'paddy', 'coast'];
let zones: { start: number; end: number; kind: Zone }[] = [];
export function zoneAt(x: number): { start: number; end: number; kind: Zone } {
  if (!zones.length) {
    let at = TOWN_END;
    for (let i = 0; at < 60000; i++) {
      // Rivers and coasts are short crossings; the rest last a few kilometres.
      const kind = ZONE_ORDER[(i + Math.floor(noise(i + 300) * 3)) % ZONE_ORDER.length];
      const len = kind === 'river' ? 60 + noise(i) * 60 : 200 + noise(i + 7) * 400;
      zones.push({ start: at, end: at + len, kind });
      at += len;
    }
  }
  let lo = 0, hi = zones.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (zones[mid].start <= x) lo = mid; else hi = mid - 1; }
  return zones[lo];
}

const GROUND: Record<Zone, string> = {
  houses: '#d9c3a0', highrise: '#cdbba0', river: '#d6c6a4', paddy: '#b9c48a', factory: '#c9b89c', forest: '#a7b07c', coast: '#e2cf9f',
};

function countryside(c: Pen, v: View, right: number): void {
  mountains(c, v);
  c.save();
  world(c, v);
  const from = Math.max(TOWN_END, Math.floor(v.left / 10) * 10 - 20);
  // Ground tint per zone, in 10-unit (100 m) strips.
  for (let x = from; x < right + 10; x += 10) box(c, x, -6, 10.5, 7, GROUND[zoneAt(x).kind]);
  for (let x = from; x < right + 20; x += 10) {
    const z = zoneAt(x);
    const i = Math.floor(x / 10);
    const n = noise(i), m = noise(i + 51);
    // Spaced at map scale (ten per km) but drawn bigger, so they overlap into a dense,
    // readable skyline instead of specks.
    c.save();
    c.translate(x, 0); c.scale(DIORAMA, DIORAMA); c.translate(-x, 0);
    switch (z.kind) {
      case 'houses': house(c, x + n * 3, 7 + n * 5, 6 + m * 9, i); break;
      case 'highrise': tower(c, x + n * 2, 7 + n * 4, 22 + m * 55, i); break;
      case 'paddy':
        box(c, x, -2.4, 9.4, 2.2, i % 2 ? '#9fb36a' : '#b4c47c');
        if (n > .82) house(c, x + 2, 8, 6, i);
        if (m > .9) poly(c, null, INK, .6, x + 5, -1, x + 5, -9);
        break;
      case 'factory':
        if (i % 3 === 0) factory(c, x, i, v.time);
        else if (n > .5) house(c, x + n * 3, 8, 5 + m * 5, i);
        break;
      case 'forest':
        for (let k = 0; k < 2; k++) { const tx = x + k * 5 + n * 2, th = 7 + noise(i * 2 + k) * 8; poly(c, k ? '#5f7a4e' : '#6f8a57', INK, .5, tx - 3.2, -1, tx, -1 - th, tx + 3.2, -1); }
        break;
      case 'river': {
        box(c, x, -2.5, 10.5, 3.5, '#7fa6b4');
        poly(c, null, '#d9eef0', .5, x + 1, -1.5, x + 4, -1.5);
        // A bridge spans the river: deck and two arches.
        if (x - z.start < 10) bridge(c, z.start, z.end);
        break;
      }
      case 'coast': {
        box(c, x, -2.6, 10.5, 2.6, '#8fb0bb');
        if (n > .8) { poly(c, '#fff4d9', INK, .6, x + 3, -3, x + 9, -3, x + 8, -1.4, x + 4, -1.4); poly(c, null, INK, .5, x + 6, -3, x + 6, -8); }
        break;
      }
    }
    // A post every kilometre, labelled with the distance from the start.
    if (x % 100 === 0) kmPost(c, x);
    c.restore();
  }
  c.restore();
}

function house(c: Pen, x: number, w: number, h: number, i: number): void {
  const wall = ['#f0e0c2', '#e6d3b0', '#efe6d4', '#dccbad'][i % 4];
  const roof = ['#6d5a5a', '#8a4b3f', '#4f5f6a', '#6b6247'][(i >> 2) % 4];
  box(c, x, -h, w, h, wall, INK, .5);
  poly(c, roof, INK, .5, x - 1, -h, x + w / 2, -h - w * .45, x + w + 1, -h);
  if (h > 8) box(c, x + w * .3, -h + 2.5, w * .25, 2.2, '#5b6b78');
}

function tower(c: Pen, x: number, w: number, h: number, i: number): void {
  box(c, x, -h, w, h, ['#c7c3bb', '#b8b6b0', '#d6cfc2'][i % 3], INK, .55);
  c.fillStyle = '#6e7f8c';
  for (let y = -h + 3; y < -3; y += 4) for (let k = 1; k < w - 1; k += 2.6) c.fillRect(x + k, y, 1.2, 1.6);
}

function factory(c: Pen, x: number, i: number, t: number): void {
  box(c, x, -9, 22, 9, '#b9ab98', INK, .6);
  poly(c, '#9c8c7a', INK, .5, x, -9, x + 5, -13, x + 5, -9, x + 10, -13, x + 10, -9, x + 15, -13, x + 15, -9);
  box(c, x + 17, -26, 3, 17, '#a3826f', INK, .5);
  for (let k = 0; k < 3; k++) {
    const age = (t * .7 + k / 3 + noise(i)) % 1;
    oval(c, x + 18.5 + age * 8, -28 - age * 12, 2 + age * 3, 1.6 + age * 2.4, `rgba(235,228,214,${(1 - age) * .8})`);
  }
}

function bridge(c: Pen, a: number, b: number): void {
  box(c, a - 4, -6, b - a + 8, 2, '#a15b47', INK, .6);
  const span = b - a;
  for (let k = 0; k < 2; k++) {
    const x0 = a + k * span / 2, x1 = x0 + span / 2;
    c.beginPath(); c.moveTo(x0, -4); c.quadraticCurveTo((x0 + x1) / 2, -15, x1, -4);
    c.strokeStyle = '#a15b47'; c.lineWidth = 1.4; c.stroke();
  }
}

function kmPost(c: Pen, x: number): void {
  const km = Math.round(x / 100);
  const text = `${km} km`;
  c.font = '700 4.6px system-ui, sans-serif';
  // The plate is sized to its text, so "100 km" fits as well as "2 km".
  const w = c.measureText(text).width + 4;
  box(c, x - .6, -12, 1.2, 12, PAPER, INK, .4);
  box(c, x - w / 2, -19, w, 7, PAPER, INK, .5);
  c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text, x, -15.4);
}

/** Far mountains on a slow parallax, with Mt Fuji now and then, so the horizon itself moves. */
function mountains(c: Pen, v: View): void {
  const drift = v.left * .18;
  const base = Math.min(v.h, v.ground - 2 * v.z);
  const pitch = 260;
  const scale = Math.max(.35, Math.min(1.2, v.z));
  c.save();
  for (let i = Math.floor((drift - 200) / pitch); i <= Math.ceil((drift + v.w / scale + 200) / pitch); i++) {
    const x = (i * pitch - drift) * scale;
    const h = (60 + noise(i + 900) * 90) * scale;
    const fuji = noise(i + 1200) > .86;
    if (fuji) {
      const fh = 170 * scale;
      poly(c, '#9aa9b2', null, 0, x - 150 * scale, base, x - 18 * scale, base - fh, x + 18 * scale, base - fh, x + 150 * scale, base);
      poly(c, '#f6f1e6', null, 0, x - 38 * scale, base - fh * .72, x - 18 * scale, base - fh, x + 18 * scale, base - fh, x + 38 * scale, base - fh * .72, x + 12 * scale, base - fh * .66, x, base - fh * .74, x - 14 * scale, base - fh * .66);
    } else {
      poly(c, '#b7bfb0', null, 0, x - 160 * scale, base, x - 40 * scale, base - h * .7, x, base - h, x + 60 * scale, base - h * .6, x + 170 * scale, base);
    }
  }
  c.restore();
}
