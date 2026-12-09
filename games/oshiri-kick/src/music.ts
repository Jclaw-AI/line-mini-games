/// <reference types="vite/client" />
// Background music: a festival loop on the title and while aiming, a chase loop in flight, and a
// short jingle on the result. Tracks load only after the first tap, and crossfade on changes.

type Track = 'title' | 'flight' | 'result';
const VOLUME = .32;
const FADE = .6;

export class Music {
  private els = new Map<Track, HTMLAudioElement>();
  private current: Track | null = null;
  private muted = false;
  private unlocked = false;
  private ducked = 0;
  private fades = new Map<HTMLAudioElement, number>();

  private el(t: Track): HTMLAudioElement {
    let a = this.els.get(t);
    if (!a) {
      a = new Audio(`${import.meta.env.BASE_URL}assets/bgm-${t}.wav`);
      a.preload = 'auto';
      a.loop = t !== 'result';
      a.volume = 0;
      // After the jingle, settle back into the title loop.
      if (t === 'result') a.addEventListener('ended', () => { if (this.current === 'result') this.play('title'); });
      this.els.set(t, a);
    }
    return a;
  }

  /** Call from a tap: browsers need a gesture before audio may start. */
  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.current) this.start(this.current);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (m) for (const a of this.els.values()) { a.pause(); a.volume = 0; }
    else if (this.current) this.start(this.current);
  }

  /** Dip under a big hit for a moment, so the hit is what you hear. */
  duck(depth = .5, hold = .3): void {
    const a = this.current ? this.els.get(this.current) : undefined;
    if (!a || this.muted || !this.unlocked) return;
    cancelAnimationFrame(this.fades.get(a) ?? 0);
    a.volume = VOLUME * (1 - depth);
    clearTimeout(this.ducked);
    this.ducked = window.setTimeout(() => { if (this.current && this.els.get(this.current) === a && !this.muted) this.fade(a, VOLUME, false); }, hold * 1000);
  }

  /** Switch to a track; the same track again does nothing. */
  play(t: Track): void {
    if (this.current === t) return;
    const prev = this.current ? this.els.get(this.current) : undefined;
    this.current = t;
    if (prev) this.fade(prev, 0, true);
    this.start(t);
  }

  private start(t: Track): void {
    if (this.muted || !this.unlocked) return;
    const a = this.el(t);
    if (t === 'result') a.currentTime = 0;
    void a.play().catch(() => {});
    this.fade(a, VOLUME, false);
  }

  private fade(a: HTMLAudioElement, to: number, pauseAtEnd: boolean): void {
    cancelAnimationFrame(this.fades.get(a) ?? 0);
    const from = a.volume, t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / (FADE * 1000));
      a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) this.fades.set(a, requestAnimationFrame(step));
      else if (pauseAtEnd) a.pause();
    };
    this.fades.set(a, requestAnimationFrame(step));
  }
}
