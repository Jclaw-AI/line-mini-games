// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { Flight, GRAVITY, STEPS, meters, type Kind, type Prop } from '../flight';

const tick = 1 / 120;
const kinds = (f: Flight) => f.events.map(({ kind }) => kind);

function launch(angle: number, power: number): Flight {
  const f = new Flight();
  f.start();
  f.angle = angle;
  f.tap();
  f.power = power;
  f.tap();
  // Physics tests start from the moment of launch; the hit-stop freeze is covered on its own.
  if (!f.superKick) f.hitStop = 0;
  return f;
}

function driveToResult(f: Flight, atFrame?: () => void): void {
  for (let i = 0; i < 12 / tick && f.phase !== 'result'; i++) {
    atFrame?.();
    f.step(tick);
  }
  expect(f.phase).toBe('result');
}

const prop = (kind: Kind, x: number, y: number): Prop => ({ kind, x, y, variant: 0, used: false });

describe('route and launch', () => {
  it('uses ordered, localized rail stops and converts world pixels to game meters', () => {
    expect(STEPS.map(({ names }) => names[0])).toEqual([
      'Tokyo', 'Shimbashi', 'Tamachi', 'Shinagawa', 'Oimachi', 'Omori', 'Kamata',
    ]);
    expect(STEPS[0].x).toBe(0);
    expect(STEPS.every((s, i) => s.names.length === 3 && (!i || s.x > STEPS[i - 1].x))).toBe(true);
    expect(meters(4500)).toBe(45);
    expect(meters(125)).toBe(1.25);
  });

  it('holds the aimed angle, clamps it, and locks each gauge on tap', () => {
    const f = new Flight();
    expect([f.phase, f.x, f.y, f.round]).toEqual(['title', 0, 0, 0]);
    f.tap();
    expect([f.phase, f.angle]).toEqual(['angle', 30]);
    f.step(2);
    expect(f.angle).toBe(30);
    f.aim(90);
    expect(f.angle).toBe(75);
    f.aim(3);
    expect(f.angle).toBe(15);
    f.aim(45.04);
    expect(f.angle).toBe(45);
    f.tap();
    // Still adjustable while charging.
    f.aim(60);
    expect(f.phase).toBe('power');
    f.step(0.85);
    expect(f.power).toBe(1);
    f.step(0.85);
    expect(f.power).toBe(0);
    f.step(0.85);
    f.tap();
    expect([f.phase, f.power, f.x, f.y]).toEqual(['flight', 1, 0, 0]);
    expect(f.angle).toBe(60);
  });

  it.each([
    [34.99, 1, false], [35, 0.90001, true], [45, 0.9, false],
    [50, 1, true], [50.01, 1, false],
  ])('launches at %s degrees / %s power (super: %s)', (angle, power, superKick) => {
    const f = launch(angle, power);
    expect(f.superKick).toBe(superKick);
    expect(kinds(f)).toEqual([superKick ? 'super' : 'kick']);
    expect(Math.hypot(f.vx, f.vy)).toBeCloseTo((300 + 650 * power) * (superKick ? 1.1 : 1));
    expect(f.hitStop > 0 && f.slowMo > 0).toBe(superKick);
  });
});

describe('arc and follow-up timing', () => {
  it('shrinks the timing ring to 1 at apex, then expands with the fall', () => {
    const f = launch(45, 0.9);
    f.props = [];
    const apex = f.vy / GRAVITY;
    expect(f.ring).toBeGreaterThan(1);
    expect(f.just).toBe(false);
    f.step(apex);
    expect(f.ring).toBeCloseTo(1, 10);
    expect(f.just).toBe(true);
    expect(f.rear).toBe(true);
    f.step(0.11);
    expect(f.ring).toBeCloseTo(1.11);
    expect(f.just).toBe(false);
  });

  it.each([
    ['godlike', 0, Math.PI, 310 * 1.3, 605 * 1.3],
    ['just', 0, 0, 310, 605],
    ['butt', -100, Math.PI, 210 * 1.3, 360 * 1.3],
    ['follow', -100, 0, 210, 360],
  ])('emits %s and uses up the one follow-up', (kind, vy, rot, dx, nextVy) => {
    const f = launch(42, 0.9);
    f.vy = vy;
    f.rot = rot;
    const vx = f.vx;
    f.tap();
    expect(f.followed).toBe(true);
    expect(f.vx).toBeCloseTo(vx + dx);
    expect(f.vy).toBeCloseTo(nextVy);
    f.step(f.hitStop + 0.01);
    f.tap();
    expect(kinds(f)).toEqual(['kick', kind]);
  });

  it('freezes simulation before slowing it, without freezing the real clock', () => {
    const f = launch(42, 1);
    f.step(0.05);
    f.tap();
    expect([f.time, f.x, f.y, f.followed]).toEqual([0, 0, 0, false]);
    expect(f.clock).toBeCloseTo(0.05);
    expect(f.slowMo).toBeCloseTo(0.30);
    // The freeze now opens with the leg's swing (SWING), before the hit holds.
    f.step(0.30);
    expect(f.hitStop).toBe(0);
    expect(f.slowMo).toBeCloseTo(0.15);
    expect(f.time).toBeCloseTo(0.06);
    f.step(0.25);
    expect(f.slowMo).toBe(0);
    expect(f.clock).toBeCloseTo(0.60);
    expect(f.time).toBeCloseTo(0.22);
  });
});

describe('prop contacts', () => {
  const outcomes: [Kind, number, number][] = [
    ['awning', 435, 420], ['balloon', 500, 285], ['firework', 780, 650],
    ['crow', 310, -190], ['vending', 0, -100], ['person', 480, 205],
  ];

  it.each(outcomes)('%s is a one-shot contact that changes the arc', (kind, vx, vy) => {
    const f = launch(42, 0.9);
    const obstacle = prop(kind, 10, 130);
    f.y = 130;
    f.vx = 500;
    f.vy = -100;
    f.props = [obstacle];
    f.step(0.001);
    expect(obstacle.used).toBe(true);
    expect(f.events[1]).toEqual({ kind, x: 10, y: 130 });
    expect(f.vx).toBeCloseTo(vx);
    expect(Math.abs(f.vy - vy)).toBeLessThan(0.66);
    expect(f.chains).toBe(kind === 'person' ? 1 : 0);
    driveToResult(f);
    expect(kinds(f).filter(event => event === kind)).toHaveLength(1);
    if (kind === 'vending') expect(f.x).toBe(0);
  });

  it('sweeps fast movement and hits the nearer prop first, regardless of array order', () => {
    const f = launch(42, 0.9);
    const near = prop('vending', 100, 130);
    const far = prop('balloon', 300, 130);
    f.y = 130;
    f.vx = 48_000;
    f.vy = 0;
    f.props = [far, near];
    f.step(tick);
    expect(near.used).toBe(true);
    expect(far.used).toBe(false);
    expect(f.x).toBeCloseTo(67);
  });

  it('awards separate chain counts for successive people', () => {
    const f = launch(42, 0.9);
    f.y = 20;
    f.vx = 500;
    f.vy = 0;
    f.props = [prop('person', 15, 22), prop('person', 320, 22)];
    driveToResult(f);
    expect(f.chains).toBe(2);
    expect(kinds(f)).toEqual(['kick', 'person', 'person', 'land', 'dizzy', 'result']);
  });
});

describe('round progression', () => {
  it('skids at ground level, becomes dizzy, then resets the cast and props on replay', () => {
    const f = launch(15, 0);
    const oldProps = f.props;
    oldProps[0].used = true;
    f.step(0.25);
    expect(f.phase).toBe('skid');
    expect(f.y).toBe(0);
    const touchdown = f.x;
    f.tap();
    f.step(0.4);
    expect(f.phase).toBe('dizzy');
    expect(f.x).toBeGreaterThan(touchdown);
    f.step(1.25);
    expect(f.phase).toBe('result');
    expect(kinds(f)).toEqual(['kick', 'land', 'dizzy', 'result']);
    const clock = f.clock;
    f.tap();
    expect([f.round, f.phase, f.time, f.x, f.y, f.chains, f.clock]).toEqual([1, 'angle', 0, 0, 0, 0, clock]);
    expect(f.events).toEqual([]);
    expect(f.props).not.toBe(oldProps);
    expect(f.props.every(p => !p.used)).toBe(true);
  });

  it('lets a high-power apex follow-up reach the coast and cloud layer on the authored route', () => {
    const f = launch(42, 0.94);
    let peak = 0;
    driveToResult(f, () => {
      peak = Math.max(peak, f.y);
      if (f.phase === 'flight' && !f.followed && f.vy <= 0 && f.just) f.tap();
    });
    expect(kinds(f)).toContain('godlike');
    expect(f.x).toBeGreaterThan(4500);
    expect(peak).toBeGreaterThan(450);
  });

  it('ends unusually long flights, even without a ground crossing', () => {
    const f = launch(42, 0.9);
    f.y = 1e6;
    f.props = [];
    f.step(24);
    expect(f.phase).toBe('skid');
    expect(f.y).toBe(0);
    f.step(3);
    expect(f.phase).toBe('result');
  });

  it('preserves the outcome when stepping the same timeline in larger chunks', () => {
    const fine = launch(25, 1);
    const coarse = launch(25, 1);
    driveToResult(fine);
    coarse.step(10);
    expect(coarse.phase).toBe('result');
    // Swept contacts approximate the parabola with short segments; allow subpixel drift.
    expect(coarse.x).toBeCloseTo(fine.x, 2);
    expect(kinds(coarse)).toEqual(kinds(fine));
    coarse.events.forEach((event, i) => expect(event.x).toBeCloseTo(fine.events[i].x, 2));
  });
});

describe('bounce chain', () => {
  const falling = (vy: number, y: number) => {
    const f = launch(42, 0.9);
    f.props = [];
    f.followsLeft = 0;
    f.hitStop = f.slowMo = 0;
    f.x = 9000; f.y = y; f.vx = 600; f.vy = vy;
    f.events.length = 0;
    return f;
  };

  it('a tap just before touching down turns the landing into a bounce', () => {
    const f = falling(-500, 40);
    expect(f.tap()).toBe(true);
    f.step(0.2);
    expect(kinds(f)).toContain('spring');
    expect(f.phase).toBe('flight');
    expect(f.springs).toBe(1);
    expect(f.vy).toBeGreaterThan(400);
  });

  it('an early tap is only a hop, and each bounce springs lower than the last', () => {
    const f = falling(-300, 70);
    expect(f.tap()).toBe(true);
    f.step(0.3);
    expect(kinds(f)).toContain('hop');
    const first = falling(-200, 10); first.tap(); first.step(0.1);
    const third = falling(-200, 10); third.springs = 2; third.tap(); third.step(0.1);
    expect(third.vy).toBeLessThan(first.vy);
  });

  it('with no tap a fast landing skips once or twice, then skids', () => {
    const f = falling(-800, 40);
    f.step(0.2);
    expect(kinds(f)).toContain('skip');
    f.step(12);
    expect(f.phase).toBe('result');
    expect(f.skips).toBeLessThanOrEqual(3);
  });

  it('a tap high in the air does not arm a bounce', () => {
    const f = falling(-100, 600);
    f.dived = true;
    expect(f.tap()).toBe(false);
  });

  it('the far route is laid out the same on every run', () => {
    const a = new Flight(), b = new Flight();
    a.tap(); b.tap();
    expect(a.props.length).toBeGreaterThan(60);
    expect(a.props.map(p => [p.kind, p.x, p.y])).toEqual(b.props.map(p => [p.kind, p.x, p.y]));
  });
});

describe('shoe stats', () => {
  it('counts bounces from the same base as the flight rules', async () => {
    const { BASE_BOUNCES, SHOES, stats } = await import('../gear');
    const { MAX_SPRINGS } = await import('../flight');
    expect(BASE_BOUNCES).toBe(MAX_SPRINGS);
    expect(stats(0)).toEqual({ power: 100, bounces: MAX_SPRINGS, air: 1, superFrom: 90, coins: 1 });
    // Every pair but the sandals beats them somewhere.
    for (let id = 1; id < SHOES.length; id++) expect(JSON.stringify(stats(id))).not.toBe(JSON.stringify(stats(0)));
  });
});

describe('charge', () => {
  it('hovers near the top: the sweet spot is a window, not an instant', () => {
    const f = new Flight();
    f.start();
    f.tap();
    let inside = 0;
    for (let i = 0; i < 102; i++) { f.step(tick); if (f.power > 0.9) inside++; }
    expect(f.power).toBeCloseTo(1, 2);
    // More than 0.18 s above 90% on the way up (it was 0.085 s with a straight ramp).
    expect(inside * tick).toBeGreaterThan(0.18);
  });
});
