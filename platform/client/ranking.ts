// A full ranking sheet every game can open: today or this week, everyone or friends, the top 50
// with faces, your own row pinned at the bottom when you are further down, and a nudge to invite
// friends when the friends board is empty. Plain DOM over the game, styled by ranking.css.
import './ranking.css';
import { tw } from './hant';
import { t as pick, type Copy } from './lang';
import type { CoreAccount, Platform, ScoreRow } from './sdk';

const T = {
  title: ['Rankings', 'ランキング', '排行榜'],
  today: ['Today', '今日', '今日'], week: ['This week', '今週', '本周'],
  all: ['Everyone', 'みんな', '所有玩家'], friends: ['Friends', 'フレンド', '好友'],
  you: ['You', 'あなた', '你'],
  loading: ['Loading…', '読み込み中…', '加载中…'],
  failed: ['Could not load the rankings.', 'ランキングを読み込めませんでした。', '排行榜加载失败。'],
  empty: ['No scores yet. Be the first!', 'まだ記録なし。１位を取ろう！', '还没有成绩，来拿第一吧！'],
  signIn: ['Sign in to see how your friends did.', 'ログインするとフレンドの順位が見られます。', '登录后可以看到好友排名。'],
  lonely: ['No friends here yet. Send the game on LINE: whoever opens it joins your board.', 'まだフレンドがいません。LINEで送ると、開いた人があなたのランキングに入ります。', '还没有好友。用 LINE 分享，打开的人就会进入你的排行榜。'],
  invite: ['Invite friends on LINE', 'LINEで友だちを誘う', '用 LINE 邀请好友'],
  close: ['Close', '閉じる', '关闭'],
  runs: ['{n} plays', '{n}回', '{n}次'],
} as const satisfies Record<string, Copy>;

/** Copy in the player's language, Traditional when they chose it. */
const t = (c: Copy) => tw(pick(c));
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

export interface RankingOptions {
  /** The game's name, shown in the heading. */
  title: string;
  /** How a score reads ("3,420", "54.1 km"). */
  format?: (value: number) => string;
  /** What to share when the friends board is empty. */
  inviteText?: string;
  /** Called when the sheet closes. */
  onClose?: () => void;
}

/** Open the ranking sheet over `host`. Returns a function that closes it. */
export function openRanking<A extends CoreAccount>(host: HTMLElement, platform: Platform<A>, opts: RankingOptions): () => void {
  const format = opts.format ?? ((v: number) => v.toLocaleString());
  let scope: 'all' | 'friends' = 'all', period: 'today' | 'week' = 'today', req = 0;
  const sheet = el('div', 'mg-ranking');
  sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
  const card = el('section', 'mg-ranking-card');
  const head = el('header');
  const h = el('h2', '', `${opts.title} · ${t(T.title)}`);
  const close = el('button', 'mg-ranking-close', '×'); close.type = 'button'; close.setAttribute('aria-label', t(T.close));
  head.append(h, close);
  const tabs = (items: [string, Copy][], pick: (v: string) => void, now: () => string) => {
    const row = el('div', 'mg-ranking-tabs');
    for (const [value, label] of items) {
      const b = el('button', '', t(label)); b.type = 'button'; b.dataset.v = value;
      b.addEventListener('click', () => { pick(value); paintTabs(); load(); });
      row.append(b);
    }
    const paintTabs = () => row.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === now())));
    paintTabs();
    return row;
  };
  const periodTabs = tabs([['today', T.today], ['week', T.week]], v => { period = v as typeof period; }, () => period);
  const scopeTabs = tabs([['all', T.all], ['friends', T.friends]], v => { scope = v as typeof scope; }, () => scope);
  const list = el('ol', 'mg-ranking-list');
  const mine = el('div', 'mg-ranking-mine');
  const note = el('div', 'mg-ranking-note');
  card.append(head, periodTabs, scopeTabs, list, mine, note);
  sheet.append(card);
  host.append(sheet);
  const row = (r: ScoreRow, me: string | null) => {
    const li = el('li', `${r.id === me ? 'me' : ''} ${r.place <= 3 ? `top top${r.place}` : ''}`);
    const face = el('span', 'face');
    if (r.picture && /^https:\/\//.test(r.picture)) { const img = el('img'); img.src = r.picture; img.alt = ''; img.referrerPolicy = 'no-referrer'; face.append(img); }
    else face.textContent = (r.name.trim()[0] ?? '?').toUpperCase();
    const who = el('span', 'who'); who.append(el('strong', '', r.id === me ? `${r.name}（${t(T.you)}）` : r.name), el('small', '', t(T.runs).replace('{n}', String(r.runs))));
    li.append(el('b', 'place', r.place <= 3 ? ['🥇', '🥈', '🥉'][r.place - 1] : String(r.place)), face, who, el('strong', 'value', format(r.value)));
    return li;
  };
  const load = () => {
    const my = ++req, me = platform.account?.id ?? null;
    list.replaceChildren(el('li', 'mg-ranking-empty', t(T.loading))); mine.replaceChildren(); note.replaceChildren();
    if (scope === 'friends' && !platform.account) { list.replaceChildren(el('li', 'mg-ranking-empty', t(T.signIn))); return; }
    platform.scores(scope, period).then(data => {
      if (my !== req) return;
      list.replaceChildren(...(data.rows.length ? data.rows.map(r => row(r, me)) : [el('li', 'mg-ranking-empty', t(T.empty))]));
      // You, pinned below the list when you are not in it.
      if (data.mine && !data.rows.some(r => r.id === data.mine!.id)) mine.append(row(data.mine, me));
      // Nobody on your friends board yet: the way to fill it.
      if (scope === 'friends' && data.rows.filter(r => r.id !== me).length === 0) {
        note.append(el('p', '', t(T.lonely)));
        const b = el('button', 'mg-ranking-invite', t(T.invite)); b.type = 'button';
        b.addEventListener('click', () => { void platform.shareToLine(opts.inviteText ?? opts.title); });
        note.append(b);
      }
    }).catch(() => { if (my === req) list.replaceChildren(el('li', 'mg-ranking-empty', t(T.failed))); });
  };
  const shut = () => { sheet.remove(); document.removeEventListener('keydown', esc); opts.onClose?.(); };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') shut(); };
  close.addEventListener('click', shut);
  sheet.addEventListener('click', e => { if (e.target === sheet) shut(); });
  document.addEventListener('keydown', esc);
  load();
  close.focus({ preventScroll: true });
  return shut;
}
