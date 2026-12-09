import { describe, expect, it } from 'vitest';
import { coinsFor, scoreFor } from './rules.ts';
import game from '../server/module.ts';

const user = { id: 'u', provider: 'guest', name: 'n', picture: null, coins: 0 };

describe('rules', () => {
  it('scores a perfect stop 1000 and loses a point per millisecond', () => {
    expect(scoreFor(10_000)).toBe(1000);
    expect(scoreFor(10_250)).toBe(750);
    expect(scoreFor(3_000)).toBe(0);
    expect(coinsFor(750)).toBe(7);
  });
  it('the server scores the round itself and refuses one that took no real time', () => {
    expect(game.verify!(user, { elapsed: 10_100 }, 60_000)).toEqual({ score: 900, coins: 9 });
    expect(game.verify!(user, { elapsed: 10_000 }, 500)).toBeNull();
    expect(game.verify!(user, { elapsed: 'soon' }, 60_000)).toBeNull();
  });
});
