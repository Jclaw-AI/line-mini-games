#!/usr/bin/env node
// Writes the game's background music and the result jingle as small WAV files, synthesized here
// from scratch, so every sound in this repository is code you can read and change.
//
//   node games/oshiri-kick/scripts/make-audio.mjs
//
// Output: public/assets/bgm-title.wav, bgm-flight.wav, bgm-result.wav, press_extra.wav
// (22.05 kHz, mono, 16-bit). Swap them for your own tracks with the same names if you like.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 22050;
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets');

/** Deterministic noise, so the files are byte-for-byte reproducible. */
let seed = 1;
const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x3fffffff - 1; };
const hz = note => 440 * 2 ** ((note - 69) / 12);

function track(seconds) { return new Float32Array(Math.round(seconds * RATE)); }

/** A plucked tone: a soft square plus a triangle, with a quick attack and an exponential fall. */
function tone(buf, at, note, length, gain, wave = 'square') {
  const f = hz(note), start = Math.round(at * RATE), n = Math.round(length * RATE);
  for (let i = 0; i < n && start + i < buf.length; i++) {
    const t = i / RATE, phase = (t * f) % 1;
    const sq = phase < .5 ? 1 : -1;
    const tri = 4 * Math.abs(phase - .5) - 1;
    const v = wave === 'square' ? .55 * sq + .45 * tri : tri;
    const env = Math.min(1, t / .006) * Math.exp(-t * 5 / length);
    buf[start + i] += v * env * gain;
  }
}

/** A taiko-like hit: a falling sine thump with a little noise on top. */
function drum(buf, at, gain, pitch = 90) {
  const start = Math.round(at * RATE), n = Math.round(.25 * RATE);
  let phase = 0;
  for (let i = 0; i < n && start + i < buf.length; i++) {
    const t = i / RATE;
    phase += (pitch * (1 + 2.5 * Math.exp(-t * 30))) / RATE;
    buf[start + i] += (Math.sin(2 * Math.PI * phase) * Math.exp(-t * 14) + .25 * noise() * Math.exp(-t * 60)) * gain;
  }
}

/** A short wooden click (hyoshigi). */
function click(buf, at, gain) {
  const start = Math.round(at * RATE), n = Math.round(.04 * RATE);
  for (let i = 0; i < n && start + i < buf.length; i++) {
    const t = i / RATE;
    buf[start + i] += (Math.sin(2 * Math.PI * 1800 * t) * .6 + noise() * .4) * Math.exp(-t * 120) * gain;
  }
}

function wav(name, buf) {
  let peak = 0;
  for (const v of buf) peak = Math.max(peak, Math.abs(v));
  const scale = peak > 0 ? .85 / peak : 0;
  const data = Buffer.alloc(buf.length * 2);
  for (let i = 0; i < buf.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i] * scale)) * 32767), i * 2);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVE', 8);
  head.write('fmt ', 12); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34);
  head.write('data', 36); head.writeUInt32LE(data.length, 40);
  writeFileSync(join(out, name), Buffer.concat([head, data]));
  console.log(`${name}: ${(buf.length / RATE).toFixed(2)} s`);
}

// The minyō pentatonic (re-mi-so-la-do) keeps everything sounding like a summer festival.
const scale = [62, 64, 67, 69, 72, 74, 76, 79];

/** Title / aiming: a relaxed festival loop, 2 bars of 4/4 at 112 BPM, repeated twice. */
{
  const beat = 60 / 112, buf = track(beat * 16);
  const melody = [4, 3, 2, 3, 4, 5, 4, 2, 1, 2, 3, 2, 1, 0, 1, -1];
  melody.forEach((d, i) => { if (d >= 0) tone(buf, i * beat, scale[d], beat * .9, .32); });
  for (let i = 0; i < 16; i++) {
    tone(buf, i * beat, [50, 50, 55, 57][Math.floor(i / 4) % 4], beat * .5, .18, 'triangle');
    drum(buf, i * beat, i % 4 === 0 ? .9 : .45);
    if (i % 2 === 1) click(buf, i * beat + beat / 2, .25);
  }
  wav('bgm-title.wav', buf);
}

/** Flight: the same scale, faster and busier, 4 bars of eighth notes at 148 BPM. */
{
  const beat = 60 / 148, buf = track(beat * 16);
  for (let i = 0; i < 32; i++) {
    const d = [0, 2, 4, 2, 5, 4, 2, 4, 1, 3, 5, 3, 6, 5, 3, 5][i % 16] + (i >= 16 ? 1 : 0);
    tone(buf, i * beat / 2, scale[Math.min(d, scale.length - 1)], beat * .45, .26);
    if (i % 2 === 0) drum(buf, i * beat / 2, i % 8 === 0 ? 1 : .55, 110);
    else click(buf, i * beat / 2, .3);
  }
  for (let i = 0; i < 8; i++) tone(buf, i * beat * 2, [50, 55, 57, 55][i % 4], beat * 1.6, .2, 'triangle');
  wav('bgm-flight.wav', buf);
}

/** Result: a three-second fanfare that ends on the tonic. */
{
  const buf = track(3);
  [[0, 2], [.16, 3], [.32, 4], [.48, 7]].forEach(([at, d]) => tone(buf, at, scale[d], .5, .35));
  tone(buf, .75, scale[5], 1.8, .35); tone(buf, .75, scale[3], 1.8, .25); tone(buf, .75, 50, 1.8, .25, 'triangle');
  [0, .16, .32, .48, .75].forEach((at, i) => drum(buf, at, i === 4 ? 1 : .5));
  wav('bgm-result.wav', buf);
}

/** "Extra!": the press bell and drum roll that announce the result card. */
{
  const buf = track(1.2);
  for (let i = 0; i < 10; i++) drum(buf, i * .045, .25 + i * .05, 120);
  drum(buf, .5, 1.1, 80);
  tone(buf, .5, 86, .6, .3, 'triangle'); tone(buf, .5, 93, .6, .2, 'triangle');
  click(buf, .5, .6);
  wav('press_extra.wav', buf);
}
