import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Platform } from './sdk';

const { liff } = vi.hoisted(() => ({ liff: {
  init: vi.fn(), isLoggedIn: vi.fn(), isInClient: vi.fn(), getIDToken: vi.fn(),
  isApiAvailable: vi.fn(), shareTargetPicker: vi.fn(), login: vi.fn(), logout: vi.fn(),
  permission: { query: vi.fn(), requestAll: vi.fn() },
} }));
vi.mock('@line/liff', () => ({ default: liff }));

const account = { id: 'test-player', name: 'Test player', picture: null, coins: 7, guest: false };
let storage: Map<string, string>;
let request: ReturnType<typeof vi.fn>;
let meStatus: number;
let lineAccount = account;
let cachedAccount = account;

beforeEach(() => {
  vi.resetAllMocks();
  storage = new Map();
  meStatus = 200;
  lineAccount = account; cachedAccount = account;
  liff.permission.query.mockResolvedValue({ state: 'granted' });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  vi.stubGlobal('location', new URL('https://games.example/oshiri-kick/'));
  vi.stubGlobal('window', { open: vi.fn() });
  liff.isLoggedIn.mockReturnValue(true);
  liff.isInClient.mockReturnValue(true);
  liff.getIDToken.mockReturnValue('test-id-token');
  liff.isApiAvailable.mockReturnValue(true);
  request = vi.fn(async (url: string, options: RequestInit) => {
    if (url.endsWith('/config')) return Response.json({ liffId: 'test-liff', liffPath: '/oshiri-kick/', mini: true, guest: true });
    if (url.endsWith('/auth/line')) return Response.json({ token: 'fresh-session', user: lineAccount });
    if (url.endsWith('/me')) {
      const token = (options.headers as Record<string, string>).authorization;
      return token === 'Bearer expired-session' ? Response.json({}, { status: meStatus }) : Response.json({ user: cachedAccount });
    }
    throw new Error('Unexpected test request');
  });
  vi.stubGlobal('fetch', request);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const authCalls = () => request.mock.calls.filter(([url]) => String(url).endsWith('/auth/line'));

describe('LINE session startup', () => {
  it('signs a fresh LINE visitor in and saves the returned session', async () => {
    const platform = new Platform();
    await platform.boot();
    expect(platform.account).toEqual(account);
    expect(authCalls()).toHaveLength(1);
    expect(storage.get('minigames.token')).toBe('fresh-session');
  });

  it('recovers an expired cached session with the current LINE identity in the same startup', async () => {
    storage.set('minigames.token', 'expired-session');
    meStatus = 401;
    const platform = new Platform();
    await platform.boot();
    expect(platform.account).toEqual(account);
    expect(authCalls()).toHaveLength(1);
    expect(storage.get('minigames.token')).toBe('fresh-session');
  });

  it('keeps an existing valid session without replacing its account', async () => {
    storage.set('minigames.token', 'valid-session');
    const platform = new Platform();
    await platform.boot();
    expect(platform.account).toEqual(account);
    expect(authCalls()).toHaveLength(0);
    expect(storage.get('minigames.token')).toBe('valid-session');
  });

  it('does not treat a server failure as an expired session', async () => {
    storage.set('minigames.token', 'expired-session');
    meStatus = 503;
    await new Platform().boot();
    expect(authCalls()).toHaveLength(0);
    expect(storage.get('minigames.token')).toBe('expired-session');
  });

  it('does not attempt LINE authentication when LINE itself is signed out', async () => {
    storage.set('minigames.token', 'expired-session');
    meStatus = 401;
    liff.isLoggedIn.mockReturnValue(false);
    const platform = new Platform();
    await platform.boot();
    expect(platform.account).toBeNull();
    expect(authCalls()).toHaveLength(0);
  });
});

describe('LINE sign-in failure feedback and recovery', () => {
  it('reports failed initialization and retries it on a tap instead of doing nothing', async () => {
    liff.init.mockRejectedValueOnce(new Error('SDK error with private redirect details'));
    const platform = new Platform();
    await platform.boot();
    expect(platform.account).toBeNull();
    expect(platform.lineSignInError).toBe('init');
    expect(platform.lineSignInPending).toBe(false);
    await platform.signIn();
    expect(liff.init).toHaveBeenCalledTimes(2);
    expect(platform.account).toEqual(account);
    expect(platform.lineSignInError).toBeNull();
    expect(platform.lineSignInPending).toBe(false);
  });

  it('exits a stalled SDK initialization and allows retry', async () => {
    vi.useFakeTimers();
    liff.init.mockImplementationOnce(() => new Promise(() => {}));
    const platform = new Platform();
    const boot = platform.boot();
    await vi.advanceTimersByTimeAsync(12001);
    await boot;
    expect(platform.lineSignInError).toBe('init');
    expect(platform.lineSignInPending).toBe(false);
    await platform.signIn();
    expect(platform.account).toEqual(account);
  });

  it('shows a session failure if the server rejects the LINE token, then recovers', async () => {
    const original = request.getMockImplementation()!;
    request.mockImplementation(async (url: string, options: RequestInit) =>
      url.endsWith('/auth/line') ? Response.json({}, { status: 401 }) : original(url, options));
    const platform = new Platform();
    await platform.boot();
    expect(platform.lineSignInError).toBe('session');
    await platform.signIn();
    expect(platform.account).toBeNull();
    expect(platform.lineSignInError).toBe('session');
    request.mockImplementation(original);
    await platform.signIn();
    expect(platform.account).toEqual(account);
    expect(platform.lineSignInError).toBeNull();
  });

  it('does not silently succeed without an ID token', async () => {
    liff.getIDToken.mockReturnValue(null);
    const platform = new Platform();
    await platform.boot();
    await platform.signIn();
    expect(platform.lineSignInError).toBe('session');
    expect(platform.lineSignInPending).toBe(false);
    expect(authCalls()).toHaveLength(0);
  });

  it('does not let an optional profile permission query block sign-in indefinitely', async () => {
    vi.useFakeTimers();
    liff.permission.query.mockImplementation(() => new Promise(() => {}));
    const platform = new Platform();
    const boot = platform.boot();
    await vi.waitFor(() => expect(liff.permission.query).toHaveBeenCalled());
    await vi.advanceTimersByTimeAsync(3001);
    await boot;
    expect(platform.account).toEqual(account);
    expect(platform.lineSignInPending).toBe(false);
    expect(platform.canRequestLineProfile).toBe(false);
  });

  it('shows a failure on an authentication network error without exposing raw errors', async () => {
    const original = request.getMockImplementation()!;
    request.mockImplementation(async (url: string, options: RequestInit) => {
      if (url.endsWith('/auth/line')) throw new Error('private network details');
      return original(url, options);
    });
    const platform = new Platform();
    await platform.boot();
    await platform.signIn();
    expect(platform.lineSignInError).toBe('session');
    expect(platform.lineSignInPending).toBe(false);
  });

  it('refreshes changed deployment settings before retrying initialization', async () => {
    liff.init.mockRejectedValueOnce(new Error('wrong internal environment'));
    const platform = new Platform();
    await platform.boot();
    const original = request.getMockImplementation()!;
    request.mockImplementation(async (url: string, options: RequestInit) =>
      url.endsWith('/config') ? Response.json({ liffId: 'published-test-liff', mini: true, guest: true }) : original(url, options));
    await platform.signIn();
    expect(liff.init).toHaveBeenLastCalledWith({ liffId: 'published-test-liff' });
    expect(platform.account).toEqual(account);
  });

  it('shows progress and suppresses repeated taps while authenticating', async () => {
    liff.isLoggedIn.mockReturnValue(false);
    const platform = new Platform();
    await platform.boot();
    liff.isLoggedIn.mockReturnValue(true);
    const original = request.getMockImplementation()!;
    let finish!: (r: Response) => void;
    request.mockImplementation(async (url: string, options: RequestInit) =>
      url.endsWith('/auth/line') ? new Promise<Response>(resolve => { finish = resolve; }) : original(url, options));
    const first = platform.signIn();
    await vi.waitFor(() => expect(authCalls()).toHaveLength(1));
    expect(platform.lineSignInPending).toBe(true);
    await platform.signIn();
    expect(authCalls()).toHaveLength(1);
    finish(Response.json({ token: 'fresh-session', user: account }));
    await first;
    expect(platform.lineSignInPending).toBe(false);
    expect(platform.account).toEqual(account);
  });

  it('does not overwrite an already signed-in game account on a repeated login request', async () => {
    storage.set('minigames.token', 'valid-session');
    const platform = new Platform();
    await platform.boot();
    lineAccount = { ...account, id: 'different-line-user' };
    await platform.signIn();
    expect(platform.account).toEqual(account);
    expect(authCalls()).toHaveLength(0);
  });

  it('redirects an external browser but never calls liff.login inside LINE', async () => {
    liff.isLoggedIn.mockReturnValue(false);
    const platform = new Platform();
    await platform.boot();
    await platform.signIn();
    expect(liff.login).not.toHaveBeenCalled();
    expect(platform.lineSignInError).toBe('session');
    liff.isInClient.mockReturnValue(false);
    await platform.signIn();
    expect(liff.login).toHaveBeenCalledWith({ redirectUri: location.href });
    expect(platform.lineSignInPending).toBe(false);
  });
});

describe('LINE sharing', () => {
  it('uses the MINI App game path and invitation account after startup', async () => {
    const platform = new Platform();
    await platform.boot();
    expect(platform.shareUrl).toBe('https://miniapp.line.me/test-liff/oshiri-kick/?ref=test-player');
    liff.shareTargetPicker.mockResolvedValue({ status: 'success' });
    expect(await platform.shareToLine('Test score')).toBe('sent');
    expect(liff.shareTargetPicker).toHaveBeenCalledWith([{ type: 'text', text: `Test score\n${platform.shareUrl}` }], { isMultiple: true });
  });

  it('does not report a cancelled share as sent', async () => {
    const platform = new Platform();
    await platform.boot();
    liff.shareTargetPicker.mockResolvedValue(undefined);
    expect(await platform.shareToLine('Test score')).toBe('cancelled');
  });
});


describe('MINI App optional profile consent', () => {
  it('keeps openid-only login usable and offers consent without opening it on startup', async () => {
    liff.permission.query.mockResolvedValue({ state: 'prompt' });
    lineAccount = cachedAccount = { ...account, name: 'LINE' };
    const platform = new Platform();
    await platform.boot();
    expect(platform.account?.id).toBe(account.id);
    expect(platform.canRequestLineProfile).toBe(true);
    expect(liff.permission.requestAll).not.toHaveBeenCalled();
  });

  it('requests consent only on user action and uses a fresh verified token for the same account', async () => {
    liff.permission.query.mockResolvedValue({ state: 'prompt' });
    lineAccount = cachedAccount = { ...account, name: 'LINE' };
    const platform = new Platform();
    await platform.boot();
    liff.permission.requestAll.mockImplementation(async () => {
      liff.permission.query.mockResolvedValue({ state: 'granted' });
      liff.getIDToken.mockReturnValue('new-profile-id-token');
      lineAccount = cachedAccount = account;
    });
    expect(await platform.requestLineProfile()).toBe(true);
    const last = authCalls().at(-1)!;
    expect(JSON.parse(String(last[1].body))).toEqual({ idToken: 'new-profile-id-token' });
    expect(platform.account).toEqual(account);
    expect(platform.canRequestLineProfile).toBe(false);
    expect(platform.profileConsentPending).toBe(false);
  });

  it('preserves the account and balance when consent is cancelled', async () => {
    liff.permission.query.mockResolvedValue({ state: 'prompt' });
    lineAccount = cachedAccount = { ...account, name: 'LINE' };
    liff.permission.requestAll.mockRejectedValue(new Error('cancelled'));
    const platform = new Platform();
    await platform.boot();
    const previousToken = storage.get('minigames.token');
    expect(await platform.requestLineProfile()).toBe(false);
    expect(platform.account).toEqual(cachedAccount);
    expect(storage.get('minigames.token')).toBe(previousToken);
    expect(authCalls()).toHaveLength(1);
    expect(platform.profileConsentPending).toBe(false);
  });

  it('does not request consent again when profile was already granted', async () => {
    const platform = new Platform();
    await platform.boot();
    expect(await platform.requestLineProfile()).toBe(true);
    expect(liff.permission.requestAll).not.toHaveBeenCalled();
  });

  it('does not replace the account if LINE identity differs during profile sync', async () => {
    liff.permission.query.mockResolvedValue({ state: 'prompt' });
    lineAccount = cachedAccount = { ...account, name: 'LINE' };
    const platform = new Platform();
    await platform.boot();
    liff.permission.requestAll.mockImplementation(async () => {
      liff.permission.query.mockResolvedValue({ state: 'granted' });
      lineAccount = { ...account, id: 'another-player' };
    });
    expect(await platform.requestLineProfile()).toBe(false);
    expect(platform.account).toEqual(cachedAccount);
  });

  it('refreshes an old fallback name when consent was already granted', async () => {
    storage.set('minigames.token', 'valid-session');
    cachedAccount = { ...account, name: 'LINE' };
    request.mockImplementation(async (url: string) => {
      if (url.endsWith('/config')) return Response.json({ liffId: 'test-liff', mini: true, guest: true });
      if (url.endsWith('/auth/line')) { cachedAccount = account; return Response.json({ token: 'fresh-session', user: account }); }
      return Response.json({ user: cachedAccount });
    });
    const platform = new Platform();
    await platform.boot();
    expect(platform.account?.name).toBe(account.name);
    expect(authCalls()).toHaveLength(1);
    expect(liff.permission.requestAll).not.toHaveBeenCalled();
  });

  it('does not open consent when profile scope is unavailable', async () => {
    liff.permission.query.mockResolvedValue({ state: 'unavailable' });
    const platform = new Platform();
    await platform.boot();
    expect(platform.canRequestLineProfile).toBe(false);
    expect(await platform.requestLineProfile()).toBe(false);
    expect(liff.permission.requestAll).not.toHaveBeenCalled();
  });

  it('does not ask a guest account to grant LINE profile access', async () => {
    cachedAccount = { ...account, guest: true };
    storage.set('minigames.token', 'guest-session');
    liff.permission.query.mockResolvedValue({ state: 'prompt' });
    const platform = new Platform();
    await platform.boot();
    expect(platform.canRequestLineProfile).toBe(false);
    expect(await platform.requestLineProfile()).toBe(false);
    expect(liff.permission.requestAll).not.toHaveBeenCalled();
  });
});
