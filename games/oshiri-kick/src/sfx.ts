// Synthesized sound effects (Web Audio): no files to load, so they are ready on the first tap.
// Arcade rules: every cue is a short tuned motif on one scale; hits are layered (thump, body,
// crack); a repeated sound never plays twice at the same pitch; things that chain in one flight
// climb the scale; and a small room glues it all together.

type Ctx = AudioContext;
type Wave = OscillatorType | 'pulse';
interface Voice {
  wave?: Wave; vol?: number;
  /** Seconds from now. */
  at?: number;
  attack?: number;
  /** Pitch glides to this by the end. */
  to?: number;
  /** Share sent to the room reverb. */
  wet?: number;
  /** Vibrato depth in Hz. */
  vib?: number;
  /** Through the soft clipper, for punch. */
  hit?: boolean;
  /** Fraction of the length held at full level before the decay. */
  hold?: number;
}
interface Noise { at?: number; q?: number; to?: number; wet?: number; hit?: boolean }

const TAU = Math.PI * 2;
/** C major pentatonic: degree 0 = C4, 5 = C5, 10 = C6. */
const SCALE = [0, 2, 4, 7, 9];
const deg = (n: number): number => 261.63 * 2 ** (Math.floor(n / 5) + SCALE[((n % 5) + 5) % 5] / 12);
/** Semitones above C4, for the few motifs that need notes outside the scale. */
const semi = (n: number): number => 261.63 * 2 ** (n / 12);

export class Sfx {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private punch: WaveShaperNode | null = null;
  private verb: ConvolverNode | null = null;
  private pulse: PeriodicWave | null = null;
  private noise: AudioBuffer | null = null;
  private wind: { src: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode; lowGain: GainNode } | null = null;
  private charge: { osc: OscillatorNode; sub: OscillatorNode; lfo: OscillatorNode; lfoGain: GainNode; filter: BiquadFilterNode; gain: GainNode; step: number } | null = null;
  /** When each throttled sound last played. */
  private played = new Map<string, number>();
  /** How far up the scale this flight's chain has climbed. */
  private rung = 0;
  muted = false;

  /** Call from a user gesture (tap / key): browsers only allow audio after one. */
  unlock(): void {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        const c = this.ctx = new AudioContext();
        this.master = c.createGain();
        this.master.gain.value = .8;
        // A limiter so stacked hits don't clip.
        const comp = c.createDynamicsCompressor();
        comp.threshold.value = -12; comp.ratio.value = 8; comp.attack.value = .002; comp.release.value = .18;
        this.master.connect(comp).connect(c.destination);
        // Soft clipper: hits go through it, so they get thick instead of just loud.
        this.punch = c.createWaveShaper();
        const curve = new Float32Array(1024);
        for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / (curve.length - 1) * 2 - 1) * 2.4);
        this.punch.curve = curve;
        const punchOut = c.createGain();
        punchOut.gain.value = .62;
        this.punch.connect(punchOut).connect(this.master);
        // A small bright room, made from decaying noise.
        const rate = c.sampleRate, len = Math.floor(rate * .9);
        const room = c.createBuffer(2, len, rate);
        for (let ch = 0; ch < 2; ch++) {
          const d = room.getChannelData(ch);
          let last = 0;
          for (let i = 0; i < len; i++) {
            const white = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2;
            d[i] = last = last * .35 + white * .65;
          }
        }
        this.verb = c.createConvolver();
        this.verb.buffer = room;
        const verbOut = c.createGain();
        verbOut.gain.value = .55;
        this.verb.connect(verbOut).connect(this.master);
        // The 25% pulse of old game consoles: brighter and thinner than a square.
        const n = 32, real = new Float32Array(n), imag = new Float32Array(n);
        for (let k = 1; k < n; k++) { real[k] = Math.sin(TAU * k * .25) / (Math.PI * k); imag[k] = (1 - Math.cos(TAU * k * .25)) / (Math.PI * k); }
        this.pulse = c.createPeriodicWave(real, imag);
        this.noise = c.createBuffer(1, rate, rate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < rate; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    } catch { /* No audio; the game plays silently. */ }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (m) { this.stopCharge(); this.stopWind(); }
  }

  private get live(): Ctx | null {
    return !this.muted && this.ctx && this.ctx.state === 'running' ? this.ctx : null;
  }

  /** False when this sound played a moment ago: two events in one frame make one sound. */
  private once(key: string, gap = .05): boolean {
    const c = this.live; if (!c) return false;
    if (c.currentTime - (this.played.get(key) ?? -9) < gap) return false;
    this.played.set(key, c.currentTime);
    return true;
  }

  /** A slightly different pitch every time, so repeats don't sound like a machine. */
  private vary(spread = .035): number { return 1 + (Math.random() * 2 - 1) * spread; }

  /** The next rung of this flight's chain. */
  private climb(): number { return Math.min(this.rung++, 11); }

  private out(node: AudioNode, v: { wet?: number; hit?: boolean }): void {
    node.connect(v.hit ? this.punch! : this.master!);
    if (v.wet) {
      const send = this.ctx!.createGain();
      send.gain.value = v.wet;
      node.connect(send).connect(this.verb!);
    }
  }

  private note(freq: number, dur: number, v: Voice = {}): void {
    const c = this.live; if (!c) return;
    const t = c.currentTime + (v.at ?? 0), vol = v.vol ?? .07, attack = v.attack ?? .004;
    const o = c.createOscillator(), g = c.createGain();
    if (v.wave === 'pulse') o.setPeriodicWave(this.pulse!); else o.type = v.wave ?? 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (v.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, v.to), t + dur);
    if (v.vib) {
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = 7; lg.gain.value = v.vib;
      l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + .03);
    }
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    if (v.hold) g.gain.setValueAtTime(vol, t + Math.max(attack, dur * v.hold));
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g);
    this.out(g, v);
    o.start(t); o.stop(t + dur + .03);
  }

  /** A run of notes, one every `step` seconds; the last one rings. */
  private run(notes: readonly number[], step: number, v: Voice = {}, ring = step * 4): void {
    notes.forEach((f, i) => this.note(f, i === notes.length - 1 ? ring : step * 1.7, { ...v, at: (v.at ?? 0) + i * step }));
  }

  private hiss(dur: number, vol: number, type: BiquadFilterType, freq: number, n: Noise = {}): void {
    const c = this.live; if (!c || !this.noise) return;
    const t = c.currentTime + (n.at ?? 0);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    s.playbackRate.value = .8 + Math.random() * .4;
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = n.q ?? 1;
    if (n.to) f.frequency.exponentialRampToValueAtTime(n.to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f).connect(g);
    this.out(g, n);
    s.start(t, Math.random() * .5); s.stop(t + dur + .03);
  }

  /** The body of every impact: a low thump under a short knock. */
  private thud(weight: number, vol: number, at = 0): void {
    const p = this.vary(.05);
    this.note((150 - 50 * weight) * p, .2 + .16 * weight, { to: 36, vol, hit: true, at, attack: .002 });
    this.note((380 - 120 * weight) * p, .07 + .03 * weight, { wave: 'triangle', to: 90, vol: vol * .6, hit: true, at, attack: .002 });
  }

  // --- The kick ------------------------------------------------------------

  /** Charging: a drone that opens up, with notes running up the scale as power builds. */
  startCharge(): void {
    const c = this.live; if (!c || this.charge) return;
    const osc = c.createOscillator(), sub = c.createOscillator(), lfo = c.createOscillator(), lfoGain = c.createGain(), gain = c.createGain();
    osc.setPeriodicWave(this.pulse!); osc.frequency.value = 110;
    sub.type = 'triangle'; sub.frequency.value = 55;
    lfo.frequency.value = 0; lfoGain.gain.value = 0;
    lfo.connect(lfoGain); lfoGain.connect(osc.frequency); lfoGain.connect(sub.frequency);
    const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 500; filter.Q.value = 3;
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(.07, c.currentTime + .08);
    osc.connect(filter); sub.connect(filter); filter.connect(gain).connect(this.master!);
    osc.start(); sub.start(); lfo.start();
    this.charge = { osc, sub, lfo, lfoGain, filter, gain, step: 0 };
  }

  /** Call every frame while charging. The run climbs with power, and falls back if it is held too long. */
  updateCharge(power: number, cramp: boolean): void {
    const ch = this.charge, c = this.ctx; if (!ch || !c) return;
    const t = c.currentTime, f = 110 * 2 ** (power * 1.5);
    ch.osc.frequency.setTargetAtTime(f, t, .03);
    ch.sub.frequency.setTargetAtTime(f / 2, t, .03);
    ch.filter.frequency.setTargetAtTime(500 + 3000 * power, t, .03);
    ch.lfo.frequency.setTargetAtTime(cramp ? 13 : 0, t, .05);
    ch.lfoGain.gain.setTargetAtTime(cramp ? 22 : 0, t, .05);
    const step = Math.round(power * 9);
    if (step === ch.step) return;
    const up = step > ch.step;
    ch.step = step;
    this.note(deg(step + 2) * (cramp ? .97 : 1), .08, { wave: 'pulse', vol: up ? .07 + .07 * power : .05 });
  }

  stopCharge(): void {
    const ch = this.charge, c = this.ctx; if (!ch || !c) return;
    this.charge = null;
    ch.gain.gain.cancelScheduledValues(c.currentTime);
    ch.gain.gain.setTargetAtTime(0, c.currentTime, .015);
    ch.osc.stop(c.currentTime + .1); ch.sub.stop(c.currentTime + .1); ch.lfo.stop(c.currentTime + .1);
  }

  /** The charge is ripe: let go now. */
  ripe(): void {
    if (!this.once('ripe', .3)) return;
    this.run([deg(12), deg(14)], .055, { wave: 'pulse', vol: .188, wet: .5 }, .32);
  }

  /** The kick itself: thump, body, the crack of the slap, and a tail that grows with power. */
  kick(power: number): void {
    if (!this.once('kick', .08)) return;
    this.rung = 0;
    this.thud(power, .75 + .25 * power);
    this.hiss(.035, .55 + .3 * power, 'highpass', 2800, { hit: true });
    this.hiss(.1, .4 + .25 * power, 'bandpass', 1500 * this.vary(.1), { q: 1.2, hit: true });
    this.hiss(.4, .26 * power, 'lowpass', 1000, { q: .7, at: .01, to: 180, wet: .6 });
  }

  /** The leg cutting the air on its way in. */
  swish(): void { this.hiss(.11, .32, 'bandpass', 900, { q: 1.3, to: 3400 }); }

  superKick(): void {
    this.kick(1);
    // An orchestra hit under a run up the scale, with a splash of cymbal.
    for (const s of [-12, -5, 0, 7]) this.note(semi(s), .55, { wave: 'sawtooth', vol: .075, wet: .5, hold: .25, at: .02 });
    this.note(55, .7, { to: 30, vol: .7, hit: true });
    this.hiss(.9, .16, 'highpass', 6000, { wet: .5, at: .02 });
    this.run([deg(5), deg(7), deg(8), deg(10), deg(12)], .06, { wave: 'pulse', vol: .188, wet: .35, at: .1, vib: 6 }, .5);
  }

  /** A follow-up kick in the air: each one in a flight lands a step higher. */
  follow(strong: boolean): void {
    if (!this.once('follow')) return;
    const n = this.climb();
    this.thud(.2, .45);
    this.hiss(.06, .45, 'bandpass', 2400 * this.vary(.1), { q: 1.5, hit: true });
    this.run(strong ? [deg(5 + n), deg(7 + n), deg(9 + n)] : [deg(5 + n), deg(7 + n)], .05, { wave: 'pulse', vol: .175, wet: strong ? .4 : .2 }, strong ? .3 : .16);
  }

  noticed(): void {
    this.run([deg(9), deg(12)], .07, { wave: 'square', vol: .15 }, .12);
  }

  // --- Flight -------------------------------------------------------------

  /** Wind that follows speed and height while flying, with a low roar at very high speed. */
  windTo(speed: number, height: number): void {
    const c = this.live;
    if (!c || !this.noise) return;
    if (!this.wind) {
      const src = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain(), low = c.createBiquadFilter(), lowGain = c.createGain();
      src.buffer = this.noise; src.loop = true;
      filter.type = 'bandpass'; filter.Q.value = .8; filter.frequency.value = 400;
      low.type = 'lowpass'; low.frequency.value = 160;
      gain.gain.value = lowGain.gain.value = 0;
      src.connect(filter).connect(gain).connect(this.master!);
      src.connect(low).connect(lowGain).connect(this.master!);
      src.start();
      this.wind = { src, filter, gain, lowGain };
    }
    const t = c.currentTime;
    this.wind.gain.gain.setTargetAtTime(Math.min(.2, speed / 6500 + height / 7000), t, .1);
    this.wind.filter.frequency.setTargetAtTime(300 + speed * .9 + height * .6, t, .1);
    this.wind.lowGain.gain.setTargetAtTime(Math.max(0, Math.min(.3, (speed - 700) / 1600)), t, .15);
  }

  stopWind(): void {
    const w = this.wind, c = this.ctx; if (!w || !c) return;
    this.wind = null;
    w.gain.gain.setTargetAtTime(0, c.currentTime, .15);
    w.lowGain.gain.setTargetAtTime(0, c.currentTime, .15);
    w.src.stop(c.currentTime + .8);
  }

  /** A spring: 0 = something on the route, 1 = a timed bounce, 2 = a perfect one. */
  boing(level = 0): void {
    const c = this.live; if (!c || !this.once('boing')) return;
    const n = this.climb(), p = 2 ** (n / 14) * this.vary(.02), t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(150 * p, t); o.frequency.exponentialRampToValueAtTime(520 * p, t + .11); o.frequency.exponentialRampToValueAtTime(250 * p, t + .42);
    lfo.frequency.value = 19; lg.gain.value = 34; lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.3, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + .46);
    o.connect(g);
    this.out(g, { wet: .15 });
    o.start(t); lfo.start(t); o.stop(t + .5); lfo.stop(t + .5);
    this.thud(.1, .32);
    if (level === 1) this.note(deg(5 + n), .2, { wave: 'pulse', vol: .15, at: .03, wet: .2 });
    if (level === 2) this.run([deg(5 + n), deg(7 + n), deg(10 + n)], .045, { wave: 'pulse', vol: .175, at: .03, wet: .45 }, .4);
  }

  /** Skipping along the ground like a stone. */
  skip(): void {
    if (!this.once('skip')) return;
    this.thud(.3, .4);
    this.hiss(.08, .25, 'bandpass', 900 * this.vary(.2), { q: .8 });
  }

  /** The tap that arms a bounce: a small "got it". */
  armed(): void { this.note(deg(10), .07, { wave: 'pulse', vol: .15 }); }

  pop(): void {
    if (!this.once('pop')) return;
    this.hiss(.05, .5, 'highpass', 1200);
    this.note(900 * this.vary(.12), .06, { wave: 'square', to: 300, vol: .15 });
  }

  /** Through a cloud layer: a soft puff. */
  puff(): void {
    if (!this.once('puff', .2)) return;
    this.hiss(.28, .2, 'lowpass', 1400, { q: .6, to: 300, wet: .5 });
  }

  /** Fast enough to leave a shock ring behind. */
  boom(): void {
    if (!this.once('boom', .5)) return;
    this.note(95, .6, { to: 28, vol: .8, hit: true, attack: .002 });
    this.hiss(.05, .45, 'highpass', 2200, { hit: true });
    this.hiss(.7, .3, 'lowpass', 500, { q: .6, to: 90, wet: .8 });
  }

  firework(): void {
    this.note(70, .5, { to: 32, vol: .5, hit: true });
    this.hiss(.5, .4, 'lowpass', 2000, { q: .7, to: 150, wet: .6 });
    for (let i = 0; i < 6; i++) this.hiss(.03, .22, 'highpass', 3000, { at: .15 + i * .07 + Math.random() * .04, wet: .3 });
    this.note(deg(10 + this.climb()), .3, { wave: 'pulse', vol: .125, wet: .5, at: .05 });
  }

  caw(): void {
    const p = this.vary(.08);
    this.note(620 * p, .14, { wave: 'sawtooth', to: 380 * p, vol: .2 });
    this.note(560 * p, .16, { wave: 'sawtooth', to: 330 * p, vol: .2, at: .2 });
  }

  clang(): void {
    if (!this.once('clang')) return;
    const p = this.vary(.04);
    for (const [f, v] of [[523, .11], [1394, .07], [2271, .05], [3120, .03]] as const) this.note(f * p, .65, { to: f * p * .985, vol: v, wet: .4, attack: .002 });
    this.hiss(.04, .4, 'highpass', 3000, { hit: true });
    this.thud(.4, .35);
  }

  /** Torii blessing: a temple bell and a coin. */
  bell(): void {
    this.note(880, 1.3, { to: 874, vol: .11, wet: .6, attack: .003 });
    this.note(1320, .9, { to: 1310, vol: .138, wet: .6, attack: .003 });
    this.note(2217, .5, { vol: .062, wet: .6, attack: .003 });
    this.coin(.15);
  }

  coin(delay = 0): void {
    this.note(semi(23), .07, { wave: 'pulse', vol: .15, at: delay });
    this.note(semi(28), .3, { wave: 'pulse', vol: .15, at: delay + .065, wet: .25 });
  }

  // --- Comedy -------------------------------------------------------------

  private glide(type: OscillatorType, points: readonly [number, number][], vol: number, vibrato = 0, wet = 0): void {
    const c = this.live; if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(points[0][1], t);
    for (const [at, f] of points.slice(1)) o.frequency.exponentialRampToValueAtTime(f, t + at);
    const end = points[points.length - 1][0];
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + .03);
    g.gain.setValueAtTime(vol, t + end * .8);
    g.gain.exponentialRampToValueAtTime(.0001, t + end);
    if (vibrato) {
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = 7; lg.gain.value = vibrato;
      l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + end + .03);
    }
    o.connect(g);
    this.out(g, { wet });
    o.start(t); o.stop(t + end + .03);
  }

  /** Slide whistle going up: the launch. */
  slideUp(power: number): void { this.glide('sine', [[0, 320], [.35 + .25 * power, 900 + 900 * power]], .16, 0, .3); }

  /** The long falling whistle from the top of the arc. */
  slideDown(): void { this.glide('sine', [[0, 1500], [1.5, 260]], .09, 14, .35); }

  /** A squeaky toy: the kick that barely landed. */
  squeak(): void { this.glide('square', [[0, 900], [.06, 1700], [.2, 700]], .1); }

  /** A hand drum, the beat on which the gag frame holds. */
  pon(): void {
    this.note(460, .22, { to: 170, vol: .5, wet: .35, attack: .002 });
    this.hiss(.02, .35, 'bandpass', 2600, { q: 2 });
  }

  tok(): void { this.note(700 * this.vary(.06), .06, { wave: 'triangle', to: 300, vol: .25, attack: .002 }); }

  splash(): void {
    if (!this.once('splash', .1)) return;
    this.hiss(.5, .5, 'lowpass', 2600, { q: .7, to: 300, wet: .35 });
    this.hiss(.25, .25, 'highpass', 3200, { at: .05, wet: .35 });
    this.note(240, .12, { to: 620, vol: .1, at: .06 });
  }

  squelch(): void {
    if (!this.once('squelch', .1)) return;
    this.hiss(.22, .5, 'lowpass', 500, { q: 3, to: 150 });
    this.glide('sine', [[0, 240], [.2, 90]], .25);
  }

  rustle(): void {
    if (!this.once('rustle', .1)) return;
    for (let i = 0; i < 4; i++) this.hiss(.08, .22, 'highpass', 4000 * this.vary(.2), { at: i * .07 });
  }

  crash(): void {
    if (!this.once('crash', .1)) return;
    this.hiss(.35, .6, 'lowpass', 1800, { q: .7, to: 200, wet: .4, hit: true });
    this.thud(.9, .6);
    for (let i = 0; i < 5; i++) {
      this.hiss(.03, .2, 'highpass', 3500, { at: .1 + i * .06 });
      this.note(2000 + Math.random() * 2600, .09, { vol: .075, at: .12 + i * .07 + Math.random() * .03, wet: .4 });
    }
  }

  /** Cabin chime. */
  chime(): void { this.note(880, .4, { vol: .2, wet: .4 }); this.note(698, .55, { vol: .2, at: .3, wet: .4 }); }

  warble(): void { this.glide('sine', [[0, 600], [.15, 1200], [.3, 600], [.45, 1200], [.6, 500]], .1, 0, .4); }

  /** A little "hello" for the things you meet in the air. */
  blip(): void {
    const n = this.climb();
    this.run([deg(7 + n), deg(9 + n)], .08, { wave: 'triangle', vol: .225, wet: .25 }, .14);
  }

  whooshUp(): void {
    this.hiss(.35, .3, 'bandpass', 500, { to: 2500, wet: .2 });
    this.hiss(.3, .12, 'highpass', 3000, { at: .08, to: 6000 });
  }

  /** Knocking into something soft: a roll on the ground, the last flop. */
  thump(): void {
    if (!this.once('thump')) return;
    this.thud(.5, .45);
    this.hiss(.06, .25, 'lowpass', 700);
  }

  /** Bowling a passer-by over: the knock plus one more step up the scale. */
  bonk(): void {
    this.thump();
    const f = deg(5 + this.climb());
    this.note(f, .14, { wave: 'pulse', vol: .15, to: f * 1.5, at: .02 });
  }

  /** Touchdown: a heavy thud, grit flying, and a scrape that fades as the skid slows. */
  land(): void {
    if (!this.once('land', .2)) return;
    this.thud(1, .8);
    this.hiss(.05, .5, 'highpass', 2000, { hit: true });
    this.hiss(.7, .32, 'bandpass', 1200, { q: .9, to: 280, wet: .25 });
    this.note(deg(2), .26, { wave: 'pulse', to: deg(-3), vol: .125, at: .06 });
  }

  /** Passing a real station: one rung of a ladder that keeps climbing along the line. */
  ding(): void {
    this.note(deg(12 + this.climb() % 5), .4, { wave: 'triangle', vol: .15, wet: .5, attack: .002 });
  }

  click(): void { this.note(1200 * this.vary(.04), .035, { wave: 'triangle', to: 900, vol: .15, attack: .002 }); }

  // --- Around the game -----------------------------------------------------

  /** Buttons and tabs. */
  tick(): void { if (this.once('tick', .03)) this.note(deg(10) * this.vary(.02), .045, { wave: 'pulse', vol: .088, attack: .002 }); }

  /** The result page pays out: one coin per line, each a step higher. */
  payout(lines: number): void {
    const n = Math.max(1, Math.min(6, lines));
    for (let i = 0; i < n; i++) {
      this.note(deg(10 + i), .07, { wave: 'pulse', vol: .125, at: .25 + i * .11 });
      this.note(deg(12 + i), .22, { wave: 'pulse', vol: .125, at: .3 + i * .11, wet: .25 });
    }
  }

  /** A pair of shoes bought: the till rings. */
  buy(): void {
    this.hiss(.05, .3, 'highpass', 5000);
    this.run([semi(23), semi(28), semi(35)], .07, { wave: 'pulse', vol: .15, wet: .35 }, .5);
    this.note(2400, .5, { vol: .075, at: .15, wet: .6 });
  }

  /** Putting a pair on. */
  wear(): void {
    this.hiss(.07, .25, 'bandpass', 900, { q: .8 });
    this.run([deg(7), deg(10)], .06, { wave: 'triangle', vol: .2 }, .15);
  }

  /** Something that cannot be done: not enough coins. */
  nope(): void { this.run([deg(3), deg(1)], .09, { wave: 'square', vol: .1 }, .14); }
}
