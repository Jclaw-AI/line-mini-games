// The client side of the platform: sign-in (LINE through LIFF, or guest), the session, friends,
// sharing to LINE, and a plain score board. A game creates one `Platform` (or extends it) and
// calls `boot()`. All requests are relative, so the same build works wherever the game is mounted.

type Liff = typeof import('@line/liff').default;
export type ShareMessage = Parameters<Liff['shareTargetPicker']>[0][number];

/** What every game knows about the signed-in player. A game's server may add fields of its own. */
export interface CoreAccount { id: string; name: string; picture: string | null; coins: number; guest: boolean }
export interface Config { game?: string; liffId: string | null; liffPath?: string; guest: boolean; mini?: boolean }
/** A game as the home page lists it. `top` and `mine` are ready-to-show text. */
export interface GameCard { id: string; title: [string, string, string]; blurb: [string, string, string]; cover: string | null; top: string | null; mine: string | null }
export interface ScoreRow { id: string; name: string; picture: string | null; value: number; runs: number; place: number }
export interface ScoreResult<A> { score: number; coins: number; best: number; newBest: boolean; place: number | null; user: A }
/** Why a submit didn't go through: the server's check disagreed, the session expired, or no connection. */
export type SubmitError = { error: 'rejected' | 'signed_out' | 'network' };

const TOKEN = 'minigames.token';
const GUEST_KEY = 'minigames.guestKey';
/** Keys from before the platform existed; read once so nobody is signed out by the move. */
const LEGACY: Record<string, string> = { [TOKEN]: 'oshiri.token', [GUEST_KEY]: 'oshiri.guestKey' };

function read(key: string): string | null {
  try { return localStorage.getItem(key) ?? (LEGACY[key] ? localStorage.getItem(LEGACY[key]) : null); } catch { return null; }
}
function write(key: string, value: string | null): void {
  try {
    if (value === null) { localStorage.removeItem(key); if (LEGACY[key]) localStorage.removeItem(LEGACY[key]); }
    else localStorage.setItem(key, value);
  } catch { /* optional */ }
}

async function within<T>(task: Promise<T>, milliseconds: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('LINE request timed out')), milliseconds); }),
    ]);
  } finally { clearTimeout(timer); }
}

export class Platform<A extends CoreAccount = CoreAccount> {
  config: Config = { liffId: null, guest: false };
  account: A | null = null;
  /** Place on today's board, and how many friends the player has. */
  place: number | null = null;
  friends = 0;
  /** False when the server can't be reached; a game can still play offline. */
  reachable = false;
  private profilePermission: 'granted' | 'prompt' | 'unavailable' = 'unavailable';
  profileConsentPending = false;
  lineSignInPending = false;
  lineSignInError: 'init' | 'session' | null = null;
  protected token = read(TOKEN);
  protected liff: Liff | null = null;
  private listeners = new Set<() => void>();

  /** Called after anything about the account or connection changes. */
  onChange(fn: () => void): void { this.listeners.add(fn); }
  protected changed(): void { this.listeners.forEach(fn => fn()); }

  get canRequestLineProfile(): boolean {
    return !!this.account && !this.account.guest && this.config.mini === true && (this.profilePermission === 'prompt' || (this.profilePermission === 'granted' && this.account.name === 'LINE'));
  }

  get inLine(): boolean { return !!this.liff?.isInClient(); }
  get canShareToLine(): boolean { return !!this.liff?.isApiAvailable('shareTargetPicker'); }
  /** Link to the game carrying the player's id, so whoever opens it becomes their friend. */
  get shareUrl(): string {
    // Under a LIFF app shared by the whole site, the link must say which game (liffPath).
    const base = this.config.liffId ? `https://${this.config.mini ? 'miniapp' : 'liff'}.line.me/${this.config.liffId}${this.config.liffPath ?? ''}` : location.origin + location.pathname;
    return this.account ? `${base}?ref=${encodeURIComponent(this.account.id)}` : base;
  }

  /** Load the server's settings, start LIFF when configured, and restore the session. */
  async boot(): Promise<void> {
    try {
      this.config = await this.call<Config>('GET', '/config');
      this.reachable = true;
    } catch {
      this.changed();
      return;
    }
    const restoringSession = !!this.token;
    if (this.config.liffId) {
      this.lineSignInPending = true;
      this.changed();
      try {
        await this.initializeLine();
        await this.checkProfilePermission();
        // Inside LINE the user is already signed in; elsewhere they come back here after liff.login().
        if (this.liff?.isLoggedIn() && !this.token && !await this.lineSession()) this.lineSignInError = 'session';
      } catch {
        // Never log raw SDK errors: redirect details can contain authentication data.
        this.lineSignInError = 'init';
      }
    }
    if (this.token) await this.refresh();
    // A cached token can expire while LINE is still signed in. Recover after the
    // server rejects it, without replacing valid sessions or reacting to outages.
    if (restoringSession && !this.token && this.liff?.isLoggedIn()) {
      if (!await this.lineSession()) this.lineSignInError = 'session';
      if (this.token) await this.refresh();
    }
    // A user may have granted profile consent after an openid-only session was saved.
    if (restoringSession && this.account && !this.account.guest && this.account.name === 'LINE' && this.profilePermission === 'granted') {
      await this.lineSession(this.account.id);
      if (this.token) await this.refresh();
    }
    this.lineSignInPending = false;
    if (this.account) this.lineSignInError = null;
    this.changed();
  }

  private async initializeLine(): Promise<void> {
    if (this.liff) return;
    const id = this.config.liffId;
    if (!id) throw new Error('LINE is not configured');
    this.liff = await within((async () => {
      const { default: liff } = await import('@line/liff');
      await liff.init({ liffId: id });
      return liff;
    })(), 12000);
  }

  private async checkProfilePermission(): Promise<void> {
    if (!this.config.mini || !this.liff?.isLoggedIn()) return;
    try { this.profilePermission = (await within(this.liff.permission.query('profile'), 3000)).state; }
    catch { this.profilePermission = 'unavailable'; }
  }

  /** Optional, user-initiated consent. Identity still comes from server-verified tokens. */
  async requestLineProfile(): Promise<boolean> {
    if (!this.account || this.account.guest || !this.config.mini || !this.liff?.isLoggedIn() || this.profileConsentPending) return false;
    const userId = this.account.id;
    this.profileConsentPending = true;
    this.changed();
    try {
      await this.checkProfilePermission();
      if (this.profilePermission === 'prompt') {
        await this.liff.permission.requestAll();
        await this.checkProfilePermission();
      }
      if (this.profilePermission !== 'granted') return false;
      if (!await this.lineSession(userId)) return false;
      await this.refresh();
      return true;
    } catch { return false; }
    finally { this.profileConsentPending = false; this.changed(); }
  }

  /** Sign in with LINE (redirects outside the LINE app). */
  async signIn(): Promise<void> {
    if (this.lineSignInPending || this.account) return;
    this.lineSignInPending = true;
    this.lineSignInError = null;
    this.changed();
    let stage: 'init' | 'session' = 'init';
    try {
      // Retry initialization and re-read settings, including after an operations config fix.
      const config = await this.call<Config>('GET', '/config');
      if (config.liffId !== this.config.liffId) this.liff = null;
      this.config = config;
      await this.initializeLine();
      const liff = this.liff!;
      stage = 'session';
      if (!liff.isLoggedIn()) {
        // liff.login() is for external browsers, not the LIFF browser.
        if (liff.isInClient()) { this.lineSignInError = 'session'; return; }
        return liff.login({ redirectUri: location.href });
      }
      await this.checkProfilePermission();
      if (!await this.lineSession()) { this.lineSignInError = 'session'; return; }
      await this.refresh();
      if (!this.account) this.lineSignInError = 'session';
    } catch { this.lineSignInError = stage; }
    finally { this.lineSignInPending = false; this.changed(); }
  }

  async signInGuest(name: string): Promise<void> {
    let key = read(GUEST_KEY);
    if (!key) {
      key = Array.from(crypto.getRandomValues(new Uint8Array(18)), b => b.toString(16).padStart(2, '0')).join('');
      write(GUEST_KEY, key);
    }
    const res = await this.call<{ token: string; user: A }>('POST', '/auth/guest', { name, key });
    this.setToken(res.token);
    this.account = res.user;
    await this.refresh();
  }

  async signOut(): Promise<void> {
    try { await this.call('POST', '/auth/logout'); } catch { /* already gone */ }
    if (this.liff?.isLoggedIn() && !this.liff.isInClient()) this.liff.logout();
    this.dropSession();
    this.changed();
  }

  /** Re-read the account from the server. */
  async refresh(): Promise<void> {
    try {
      const me = await this.call<{ user: A; place?: number | null; friends?: number }>('GET', '/me');
      this.account = me.user;
      this.place = me.place ?? null;
      this.friends = me.friends ?? 0;
      this.onMe(me as unknown as Record<string, unknown>);
    } catch (err) {
      if ((err as { status?: number }).status === 401) this.dropSession();
    }
    this.changed();
  }
  /** For a game whose `me` carries more than the account. */
  protected onMe(_me: Record<string, unknown>): void { /* nothing by default */ }

  /** Send a finished round to the server's `verify`; it answers with the score it accepted. */
  async submitScore(round: Record<string, unknown>): Promise<ScoreResult<A> | SubmitError> {
    if (!this.account) return { error: 'signed_out' };
    try {
      const r = await this.call<ScoreResult<A>>('POST', '/scores', round);
      this.account = r.user;
      this.place = r.place;
      this.changed();
      return r;
    } catch (err) {
      return this.failed(err);
    }
  }

  /** The plain board: each player's best score, for everyone or friends, today or this week. */
  scores(scope: 'all' | 'friends' = 'all', period: 'today' | 'week' = 'today'): Promise<{ rows: ScoreRow[]; mine: ScoreRow | null }> {
    return this.call('GET', `/rank?scope=${scope}&period=${period}`);
  }

  /** Every game on this server (the home page's list). */
  async games(): Promise<GameCard[]> {
    return (await this.call<{ games: GameCard[] }>('GET', '/games')).games;
  }

  /** If the page was opened from a friend's share link (?ref=…), become friends. Returns who sent it. */
  async acceptInvite(): Promise<{ id: string; name: string; picture: string | null } | null> {
    const ref = new URLSearchParams(location.search).get('ref');
    return ref && this.account && ref !== this.account.id ? this.befriend(ref) : null;
  }

  async befriend(ref: string): Promise<{ id: string; name: string; picture: string | null } | null> {
    try {
      const r = await this.call<{ friend: { id: string; name: string; picture: string | null } }>('POST', '/friends', { ref });
      this.friends += 1;
      return r.friend;
    } catch {
      return null;
    }
  }

  /** Share to LINE: the friend picker inside LIFF (with `messages`), otherwise LINE's share page (with `text`). */
  async shareToLine(text: string, messages?: ShareMessage[]): Promise<'sent' | 'opened' | 'cancelled'> {
    if (this.liff && this.canShareToLine) {
      const res = await this.liff.shareTargetPicker(messages ?? [{ type: 'text', text: `${text}\n${this.shareUrl}` }], { isMultiple: true }).catch(() => undefined);
      return res ? 'sent' : 'cancelled';
    }
    window.open(`https://line.me/R/share?text=${encodeURIComponent(`${text}\n${this.shareUrl}`)}`, '_blank', 'noopener');
    return 'opened';
  }

  /** Open the game's websocket (the server's `socket`). Null when signed out. */
  protected socket(onMsg: (m: unknown) => void, onClose: (code: number) => void): { send: (m: object) => void; raw: WebSocket; token: string } | null {
    if (!this.token) return null;
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${location.pathname.replace(/[^/]*$/, '')}ws`);
    ws.addEventListener('message', e => { try { onMsg(JSON.parse(String(e.data))); } catch { /* ignore */ } });
    ws.addEventListener('close', e => onClose(e.code));
    return { send: m => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); }, raw: ws, token: this.token };
  }

  private async lineSession(expectedUserId?: string): Promise<boolean> {
    const idToken = this.liff?.getIDToken();
    if (!idToken) return false;
    // The access token lets the server read the name and picture right after the player consents,
    // while the ID token can still be the nameless one issued before.
    const accessToken = this.liff?.getAccessToken?.() ?? undefined;
    try {
      const res = await this.call<{ token: string; user: A }>('POST', '/auth/line', { idToken, accessToken });
      if (expectedUserId && res.user.id !== expectedUserId) return false;
      this.setToken(res.token);
      this.account = res.user;
      return true;
    } catch (err) {
      // An expired cached ID token: sign in again to get a fresh one.
      if ((err as { status?: number }).status === 401 && this.liff && !this.liff.isInClient()) this.liff.logout();
      return false;
    }
  }

  protected setToken(token: string | null): void {
    this.token = token;
    write(TOKEN, token);
  }

  protected dropSession(): void {
    this.setToken(null);
    this.account = null;
  }

  /** Turn a failed request into the reason a game shows. */
  protected failed(err: unknown): SubmitError {
    const status = (err as { status?: number }).status;
    if (status === 401) { this.dropSession(); this.changed(); return { error: 'signed_out' }; }
    return { error: status === 422 || status === 400 ? 'rejected' : 'network' };
  }

  /** `path` is relative to the game's api, e.g. '/me'. */
  protected async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (this.token) headers.authorization = `Bearer ${this.token}`;
    const res = await fetch(`./api${path}`, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw Object.assign(new Error(`${res.status}`), { status: res.status });
    return res.json() as Promise<T>;
  }
}
