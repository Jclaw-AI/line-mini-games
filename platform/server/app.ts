import { legalPage } from './legal.ts';
import { SERVICE_NAMES } from '../brand.ts';
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { WebSocketServer } from 'ws';
import { Accounts, cleanName, today } from './accounts.ts';
import type { CoreUser } from './accounts.ts';
import type { Call, GameModule, Services } from './game.ts';
import { profileFromAccessToken, verifyLine } from './line.ts';
import { lobby } from './lobby.ts';

export interface Options {
  dataDir: string;
  /** Guest sign-in, for testing. */
  guest: boolean;
  /** The built home page (platform/lobby/dist). Without it a plain list is served. */
  lobbyDist?: string;
  /** The commit this build was made from, reported by /health so a deploy can be checked from outside. */
  revision?: string;
  /** LINE settings: `<KEY>_<GAME_ID>` for one game, plain `<KEY>` for all (LINE_CHANNEL_ID, LIFF_ID, LINE_MINI). */
  env: Record<string, string | undefined>;
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.json': 'application/json', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff',
};

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > 16_384) throw new Error('too large');
    chunks.push(chunk as Buffer);
  }
  if (!chunks.length) return {};
  const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

async function serveStatic(res: ServerResponse, dist: string, path: string, fallback = true): Promise<void> {
  let decoded: string;
  try { decoded = decodeURIComponent(path); } catch { res.writeHead(400).end('Bad request'); return; }
  const file = normalize(join(dist, decoded));
  const inside = file === dist || file.startsWith(dist + sep);
  let target = inside ? file : join(dist, 'index.html');
  try {
    if (!(await stat(target)).isFile()) target = join(dist, 'index.html');
  } catch {
    if (!fallback) { res.writeHead(404).end('Not found'); return; }
    target = join(dist, 'index.html');
  }
  try {
    const data = await readFile(target);
    const hashed = target.includes(`${join(dist, 'assets')}`) && /-[A-Za-z0-9_-]{8,}\./.test(target);
    res.writeHead(200, {
      'content-type': TYPES[extname(target)] ?? 'application/octet-stream',
      'cache-control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
    });
    res.end(data);
  } catch {
    res.writeHead(404).end('Not found');
  }
}

/** One server for every game: shared accounts and LINE login, each game at /<id>/. */
export function createApp(games: readonly GameModule[], options: Options): { server: Server; accounts: Accounts } {
  const accounts = new Accounts(options.dataDir);
  const byId = new Map(games.map(g => [g.id, g]));
  const own = (game: GameModule, key: string) => options.env[`${key}_${game.id.toUpperCase().replace(/-/g, '_')}`] || '';
  const setting = (game: GameModule, key: string) => own(game, key) || options.env[key] || '';
  const lobbyDist = options.lobbyDist && existsSync(join(options.lobbyDist, 'index.html')) ? options.lobbyDist : null;
  /** The home page is served like a game with no rules: it signs people in and lists the games. */
  const home: GameModule = {
    id: 'home', title: [SERVICE_NAMES[0], SERVICE_NAMES[1], SERVICE_NAMES[2]], blurb: ['', '', ''], dist: lobbyDist ?? '',
    api(c) {
      if (c.method !== 'GET' || c.path !== '/games') return false;
      c.json(200, { games: games.map(g => {
        let card = g.card?.(c.user);
        if (!card) {
          const board = accounts.rank(g.id, 'all', 'today', c.user?.id ?? null, 1);
          const best = c.user ? accounts.best(g.id, c.user.id) : null;
          card = { top: board.rows[0] ? `${board.rows[0].name} ${board.rows[0].value}` : null, mine: best === null ? null : String(best) };
        }
        return { id: g.id, title: g.title, blurb: g.blurb, cover: g.cover ? `./${g.id}/${g.cover}` : null, top: card.top ?? null, mine: card.mine ?? null };
      }) });
      return true;
    },
  };
  const publicUser = (game: GameModule, u: CoreUser) => ({ id: u.id, name: u.name, picture: u.picture, coins: u.coins, guest: u.provider === 'guest', ...game.account?.(u) });
  /** When each player's last round in each game was accepted: a round cannot be played faster than real time. */
  const lastRound = new Map<string, number>();
  for (const game of games) {
    const services: Services = { accounts, dataDir: options.dataDir, publicUser: u => publicUser(game, u) };
    game.init?.(services);
  }

  async function api(game: GameModule, req: IncomingMessage, res: ServerResponse, path: string, query: URLSearchParams): Promise<void> {
    const method = req.method ?? 'GET';
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
    let parsed: Promise<Record<string, unknown>> | undefined;
    const body = () => (parsed ??= readBody(req));

    if (method === 'GET' && path === '/config') {
      // One LIFF app whose endpoint is the site root covers the home page and every game below it;
      // then a game's share links must carry its path. A game with a LIFF app of its own sits at that app's root.
      const liffPath = game === home || own(game, 'LIFF_ID') ? '' : `/${game.id}/`;
      return json(res, 200, { game: game.id, liffId: setting(game, 'LIFF_ID') || null, liffPath, guest: options.guest, mini: setting(game, 'LINE_MINI') === '1' });
    }
    if (method === 'POST' && path === '/auth/line') {
      const { idToken, accessToken } = await body();
      const channel = setting(game, 'LINE_CHANNEL_ID');
      const profile = await verifyLine(idToken, channel);
      if (!profile) return json(res, 401, { error: 'line_rejected' });
      // No name in the ID token (issued before consent): read the profile with the access token.
      const shared = profile.named ? profile : await profileFromAccessToken(accessToken, channel, profile.sub);
      const { token: fresh, user } = shared
        ? accounts.login('line', profile.sub, shared.name, shared.picture)
        : accounts.login('line', profile.sub, profile.name, profile.picture, true);
      return json(res, 200, { token: fresh, user: publicUser(game, user) });
    }
    if (method === 'POST' && path === '/auth/guest') {
      if (!options.guest) return json(res, 404, { error: 'not_found' });
      const { name, key } = await body();
      const clean = cleanName(name);
      // The browser keeps a random key so the same guest can sign back in.
      if (!clean || typeof key !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(key)) return json(res, 400, { error: 'bad_request' });
      const { token: fresh, user } = accounts.login('guest', key, clean, null);
      return json(res, 200, { token: fresh, user: publicUser(game, user) });
    }
    const user = accounts.session(token);
    if (method === 'POST' && path === '/auth/logout') {
      if (token) accounts.logout(token);
      return json(res, 200, { ok: true });
    }
    if (method === 'POST' && path === '/friends') {
      // Opening a friend's share link: link the two players and hand back who sent it.
      if (!user) return json(res, 401, { error: 'signed_out' });
      const { ref } = await body();
      if (typeof ref !== 'string' || ref.length > 64) return json(res, 400, { error: 'bad_ref' });
      const friend = accounts.user(ref);
      if (!friend || !accounts.befriend(user.id, ref)) return json(res, 404, { error: 'not_found' });
      return json(res, 200, { friend: { id: friend.id, name: friend.name, picture: friend.picture } });
    }

    const call: Call = { method, path, query, user, token, body, json: (status, value) => json(res, status, value) };
    if (game.api && await game.api(call)) return;

    // Built-in routes: enough for a game whose whole server side is `verify`.
    if (method === 'GET' && path === '/rank') {
      const scope = query.get('scope') ?? 'all', period = query.get('period') ?? 'today';
      if ((scope !== 'all' && scope !== 'friends') || (period !== 'today' && period !== 'week')) return json(res, 400, { error: 'bad_query' });
      if (scope === 'friends' && !user) return json(res, 401, { error: 'signed_out' });
      return json(res, 200, { day: today(), ...accounts.rank(game.id, scope, period, user?.id ?? null) });
    }
    if (!user) return json(res, 401, { error: 'signed_out' });
    if (method === 'GET' && path === '/me') {
      return json(res, 200, { user: publicUser(game, user), best: accounts.best(game.id, user.id), place: accounts.place(game.id, user.id), friends: accounts.friendCount(user.id) });
    }
    if (method === 'POST' && path === '/scores' && game.verify) {
      const key = `${game.id}:${user.id}`, now = Date.now();
      const result = game.verify(user, await body(), now - (lastRound.get(key) ?? 0));
      if (!result || !Number.isFinite(result.score)) return json(res, 422, { error: 'round_rejected' });
      lastRound.set(key, now);
      const coins = Math.max(0, Math.floor(result.coins ?? 0));
      if (coins) accounts.addCoins(user.id, coins);
      const { best, newBest } = accounts.addScore(game.id, user.id, result.score);
      return json(res, 200, { score: result.score, coins, best, newBest, place: accounts.place(game.id, user.id), user: publicUser(game, accounts.user(user.id)!) });
    }
    return json(res, 404, { error: 'not_found' });
  }

  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://local');
    const path = url.pathname;
    if (/^\/(privacy|terms|about)\/?$/.test(path)) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' });
      const kind = path.startsWith('/privacy') ? 'privacy' : path.startsWith('/terms') ? 'terms' : 'about';
      return void res.end(legalPage(kind, url.searchParams.get('lang'), games));
    }
    if (path === '/healthz') return void res.writeHead(200).end('ok');
    if (path === '/health') return json(res, 200, { status: 'ok', revision: options.revision ?? null, games: games.map(g => g.id) });
    const [, id, ...rest] = path.split('/');
    const game = byId.get(id);
    if (!game) {
      // The home page: its own API under /api, its files under /assets, the page itself at /.
      if (id === 'api') {
        api(home, req, res, path.slice(4) || '/', url.searchParams).catch(() => { if (!res.headersSent) json(res, 400, { error: 'bad_request' }); });
        return;
      }
      if (lobbyDist && (path === '/' || id === 'assets')) return void serveStatic(res, lobbyDist, path, path === '/').catch(() => { if (!res.headersSent) res.writeHead(500).end(); });
      if (path === '/') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
        return void res.end(lobby(games));
      }
      return void res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
    }
    // Relative URLs in the game only resolve under a trailing slash.
    if (!rest.length) return void res.writeHead(308, { location: `/${id}/${url.search}` }).end();
    const inner = `/${rest.join('/')}`;
    if (inner === '/api' || inner.startsWith('/api/')) {
      api(game, req, res, inner.slice(4) || '/', url.searchParams).catch(() => { if (!res.headersSent) json(res, 400, { error: 'bad_request' }); });
      return;
    }
    serveStatic(res, game.dist, inner).catch(() => { if (!res.headersSent) res.writeHead(500).end(); });
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  server.on('upgrade', (req, socket, head) => {
    const [, id, tail, ...more] = new URL(req.url ?? '/', 'http://local').pathname.split('/');
    const game = byId.get(id);
    if (!game?.socket || tail !== 'ws' || more.length) return void socket.destroy();
    wss.handleUpgrade(req, socket, head, ws => { alive.set(ws, true); ws.on('pong', () => alive.set(ws, true)); game.socket!(ws); });
  });
  // Phones that lose signal never send a close; ping every 20 s and drop the silent ones.
  const alive = new WeakMap<object, boolean>();
  setInterval(() => {
    for (const ws of wss.clients) {
      if (alive.get(ws) === false) { ws.terminate(); continue; }
      alive.set(ws, false);
      try { ws.ping(); } catch { /* closing */ }
    }
  }, 20_000).unref();

  return { server, accounts };
}
