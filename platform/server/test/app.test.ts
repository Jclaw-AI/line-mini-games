import { CONTACT_URL, OPERATOR, OPERATOR_URL, SERVICE_NAMES } from '../../brand.ts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { createApp } from '../app.ts';
import type { GameModule } from '../game.ts';

const game = (id: string): GameModule => ({
  id, title: [id, id, id], blurb: ['', '', ''], dist: '/nonexistent',
  account: () => ({ extra: id }),
  // A round is worth what it says, unless it says nothing or arrives too fast.
  verify: (_user, round, since) => (typeof round.points === 'number' && since > 5 ? { score: round.points, coins: 3 } : null),
});

let base = '';
let close: () => void;
beforeAll(async () => {
  const { server } = createApp([game('alpha'), game('beta')], { dataDir: ':memory:', guest: true, revision: 'abc123', env: { LIFF_ID: 'shared', LIFF_ID_BETA: 'beta-only' } });
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => server.close();
});
afterAll(() => close());

async function call(path: string, body?: unknown, token?: string): Promise<{ status: number; json: Record<string, any> }> {
  const res = await fetch(base + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => ({})) as Record<string, any> };
}
const guest = async (name: string, key: string) => (await call('/alpha/api/auth/guest', { name, key })).json;

describe('platform', () => {
  it('lists the games on the front page and serves each under its id', async () => {
    const html = await (await fetch(base + '/')).text();
    expect(html).toContain('href="./alpha/"');
    expect((await fetch(base + '/alpha', { redirect: 'manual' })).status).toBe(308);
    expect((await fetch(base + '/nope/')).status).toBe(404);
    expect((await call('/health')).json).toEqual({ status: 'ok', revision: 'abc123', games: ['alpha', 'beta'] });
  });

  it('serves legal pages without a session, with a safe language selection and no dynamic query HTML', async () => {
    for (const route of ['privacy', 'terms', 'about']) {
      for (const [index, language] of ['en', 'ja', 'zh-Hans', 'zh-Hant'].entries()) {
        const response = await fetch(`${base}/${route}/?lang=${language}`);
        const html = await response.text();
        expect(response.status).toBe(200);
        expect(response.headers.get('content-type')).toContain('text/html');
        expect(html).toContain(`<html lang="${language}">`);
        expect(html).toContain(CONTACT_URL);
        expect(html).toContain('href="/"');
        expect(html).toContain(SERVICE_NAMES[index]);
        expect(html).toContain(OPERATOR);
        expect(html).toContain('href="/about/');
        if (route === 'about') {
          expect(html).toContain(OPERATOR_URL);
          expect(html).toContain('href="/alpha/"');
          expect(html).toContain('href="/beta/"');
        }
      }
      const html = await (await fetch(`${base}/${route}?lang=%3Cscript%3E`)).text();
      expect(html).toContain('<html lang="ja">');
      expect(html).not.toContain('<script>');
    }
  });

  it('the home page has its own sign-in and lists the games with today\'s leader and the visitor\'s best', async () => {
    expect((await call('/api/config')).json).toMatchObject({ game: 'home', liffId: 'shared', liffPath: '' });
    const h = (await call('/api/auth/guest', { name: 'Home', key: 'key-hhhhhhhhhhhhhhhh' })).json;
    await new Promise(done => setTimeout(done, 10));
    await call('/beta/api/scores', { points: 12 }, h.token);
    const list = (await call('/api/games', undefined, h.token)).json.games;
    expect(list.map((g: { id: string }) => g.id)).toEqual(['alpha', 'beta']);
    expect(list[1]).toMatchObject({ top: 'Home 12', mine: '12', cover: null });
    expect((await call('/api/games')).json.games[1]).toMatchObject({ top: 'Home 12', mine: null });
  });

  it('gives each game its LINE settings, falling back to the shared ones', async () => {
    // Under the shared LIFF app a game's links carry its path; with its own app it sits at the root.
    expect((await call('/alpha/api/config')).json).toMatchObject({ game: 'alpha', liffId: 'shared', liffPath: '/alpha/', guest: true });
    expect((await call('/beta/api/config')).json).toMatchObject({ game: 'beta', liffId: 'beta-only', liffPath: '' });
  });

  it('one sign-in works in every game, and each game adds its own account fields', async () => {
    const a = await guest('Aki', 'key-aaaaaaaaaaaaaaaa');
    expect(a.user).toMatchObject({ name: 'Aki', coins: 0, guest: true, extra: 'alpha' });
    const me = await call('/beta/api/me', undefined, a.token);
    expect(me.status).toBe(200);
    expect(me.json.user).toMatchObject({ id: a.user.id, extra: 'beta' });
    expect((await call('/beta/api/me')).status).toBe(401);
  });

  it('scores go through the game\'s verify, pay coins into the shared purse and rank per game', async () => {
    const a = await guest('Aki', 'key-aaaaaaaaaaaaaaaa'), b = await guest('Bo', 'key-bbbbbbbbbbbbbbbb');
    await new Promise(done => setTimeout(done, 10));
    expect((await call('/alpha/api/scores', { points: 'lots' }, a.token)).status).toBe(422);
    const first = await call('/alpha/api/scores', { points: 40 }, a.token);
    expect(first.json).toMatchObject({ score: 40, coins: 3, best: 40, newBest: true, place: 1 });
    // Straight after an accepted round, the next one is too fast to be real.
    expect((await call('/alpha/api/scores', { points: 999 }, a.token)).status).toBe(422);
    expect((await call('/alpha/api/scores', { points: 70 }, b.token)).json.place).toBe(1);
    const rank = (await call('/alpha/api/rank', undefined, a.token)).json;
    expect(rank.rows.map((r: { name: string; value: number }) => [r.name, r.value])).toEqual([['Bo', 70], ['Aki', 40]]);
    expect(rank.mine.place).toBe(2);
    // The other game has its own board, and sees the coins earned here.
    expect((await call('/beta/api/rank')).json.rows.map((r: { name: string }) => r.name)).toEqual(['Home']);
    expect((await call('/beta/api/me', undefined, a.token)).json.user.coins).toBe(3);
  });

  it('a share link makes two players friends, and the friends board shows only them', async () => {
    const a = await guest('Aki', 'key-aaaaaaaaaaaaaaaa'), c = await guest('Chie', 'key-cccccccccccccccc');
    await new Promise(done => setTimeout(done, 10));
    await call('/alpha/api/scores', { points: 55 }, c.token);
    expect((await call('/alpha/api/rank?scope=friends', undefined, c.token)).json.rows.map((r: { name: string }) => r.name)).toEqual(['Chie']);
    expect((await call('/alpha/api/friends', { ref: a.user.id }, c.token)).json.friend.name).toBe('Aki');
    expect((await call('/alpha/api/rank?scope=friends', undefined, c.token)).json.rows.map((r: { name: string }) => r.name)).toEqual(['Chie', 'Aki']);
    expect((await call('/alpha/api/friends', { ref: c.user.id }, c.token)).status).toBe(404);
  });

  it('signing out ends the session everywhere', async () => {
    const a = await guest('Aki', 'key-aaaaaaaaaaaaaaaa');
    await call('/alpha/api/auth/logout', {}, a.token);
    expect((await call('/beta/api/me', undefined, a.token)).status).toBe(401);
  });
});

describe('LINE sign-in without profile consent', () => {
  it('keeps the name and picture an account already has', async () => {
    const { Accounts } = await import('../accounts.ts');
    const accounts = new Accounts(':memory:');
    const named = accounts.login('line', 'U1', 'Aki', 'https://profile.line-scdn.net/a').user;
    const again = accounts.login('line', 'U1', 'LINE', null, true).user;
    expect(again.id).toBe(named.id);
    expect(again.name).toBe('Aki');
    expect(again.picture).toBe('https://profile.line-scdn.net/a');
    // A first sign-in without consent still gets an account, under the fallback name.
    expect(accounts.login('line', 'U2', 'LINE', null, true).user.name).toBe('LINE');
  });
});

describe('score scales', () => {
  it('rescales a game\'s saved scores once, and only that game', async () => {
    const { Accounts } = await import('../accounts.ts');
    const accounts = new Accounts(':memory:');
    const { user } = accounts.login('guest', 'k'.repeat(16), 'A', null);
    accounts.addScore('g1', user.id, 3724);
    accounts.addScore('g2', user.id, 40);
    accounts.rescaleScores('g1', 2, 0.1);
    accounts.rescaleScores('g1', 2, 0.1);
    expect(accounts.best('g1', user.id)).toBe(372);
    expect(accounts.best('g2', user.id)).toBe(40);
    // New scores are saved at the new scale and never rescaled again.
    accounts.addScore('g1', user.id, 400);
    accounts.rescaleScores('g1', 2, 0.1);
    expect(accounts.best('g1', user.id)).toBe(400);
  });

  it('converts old-scale scores written by a rolled-back release on the next start', async () => {
    const { Accounts } = await import('../accounts.ts');
    const accounts = new Accounts(':memory:');
    const { user } = accounts.login('guest', 'k'.repeat(16), 'A', null);
    accounts.rescaleScores('g1', 2, 0.1);
    // The previous release does not know the column: its rows take the default, scale 1.
    accounts.db.prepare("INSERT INTO scores (game, user_id, day, value, created_at) VALUES ('g1', ?, '2026-12-04', 5000, 0)").run(user.id);
    accounts.rescaleScores('g1', 2, 0.1);
    expect(accounts.best('g1', user.id)).toBe(500);
  });
});
