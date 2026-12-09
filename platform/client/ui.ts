// Two small pieces of page every game needs: who is signed in (with the sign-in buttons when
// nobody is), and a score board. Plain DOM, styled by ui.css; a game may restyle or replace them.
import './ui.css';
import { locale, LOCALES } from './lang';
import type { CoreAccount, Platform, ScoreRow } from './sdk';
import { LINE_SIGN_IN_TEXT } from './line-sign-in';

export type Lang = 0 | 1 | 2;
const T = {
  line: ['Sign in with LINE', 'LINEでログイン', '用 LINE 登录'],
  guest: ['Play as guest', 'ゲストで遊ぶ', '以访客身份玩'],
  name: ['Your name', 'なまえ', '你的名字'],
  go: ['OK', '決定', '确定'],
  profile: ['Show LINE name', 'LINEの名前を表示', '显示 LINE 昵称'],
  profileAsk: ['Show your LINE picture and name on the rankings?', 'ランキングにLINEのアイコンと名前を表示しますか？', '在排行榜上显示你的 LINE 头像和昵称？'],
  profileYes: ['Show', '表示する', '显示'],
  profilePending: ['Confirming…', '確認中…', '正在确认…'],
  profileFailed: ['Name update was not completed. You can keep playing and try again.', '名前の更新は完了しませんでした。そのまま遊ぶか、再度お試しください。', '昵称更新未完成，你可以继续玩或重试。'],
  out: ['Sign out', 'ログアウト', '退出登录'],
  coins: ['coins', 'コイン', '金币'],
  offline: ['Offline: scores are not saved', 'オフライン：記録は保存されません', '离线：成绩不会保存'],
  empty: ['No scores yet. Be the first.', 'まだ記録なし。最初の一人になろう。', '还没有成绩，来当第一个。'],
} as const;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

/** Where the account bar may put its pieces. Without them everything goes in `host`, as one bar. */
export interface AccountPlaces {
  /** Signed in: a compact chip (picture, name, coins) with a menu, e.g. in the page's top right. */
  corner?: HTMLElement;
  /** The privacy policy and terms of use, e.g. at the foot of the page. */
  legal?: HTMLElement;
}

/** The privacy policy and terms links. */
function legalLinks(l: Lang): HTMLElement {
  const legal = el('nav', 'mg-legal');
  for (const [path, labels] of [
    ['privacy', ['Privacy policy', 'プライバシーポリシー', '隐私政策']],
    ['terms', ['Terms of use', '利用規約', '使用条款']],
  ] as const) {
    const link = el('a', '', labels[l]);
    link.href = `/${path}/?lang=${LOCALES[locale()]}`;
    legal.append(link);
  }
  return legal;
}

/** A round picture, or the name's first character when there is none. Styled by ui.css (.mg-face). */
export function avatar(name: string, picture: string | null): HTMLElement {
  const face = el('span', 'mg-face');
  if (picture && /^https:\/\//.test(picture)) {
    const img = el('img'); img.src = picture; img.alt = ''; img.referrerPolicy = 'no-referrer'; img.decoding = 'async';
    face.append(img);
  } else face.textContent = Array.from(name.trim())[0] ?? '?';
  return face;
}

/** Keeps `host` showing the account, or the ways to sign in. Call once; it follows the platform. */
export function accountBar<A extends CoreAccount>(host: HTMLElement, platform: Platform<A>, lang: () => Lang = () => 1, places: AccountPlaces = {}): void {
  host.classList.add('mg-account');
  const { corner, legal } = places;
  corner?.classList.add('mg-corner');
  let open = false;
  // A tap anywhere else closes the chip's menu.
  document.addEventListener('click', e => {
    if (open && corner && !e.composedPath().includes(corner)) { open = false; paint(); }
  });
  const profileButton = (target: HTMLElement, l: Lang) => {
    if (!platform.canRequestLineProfile) return;
    const profile = el('button', 'mg-link', platform.profileConsentPending ? T.profilePending[l] : T.profile[l]);
    profile.type = 'button'; profile.disabled = platform.profileConsentPending;
    profile.addEventListener('click', async () => {
      if (!await platform.requestLineProfile()) {
        const note = el('span', 'mg-note', T.profileFailed[lang()]);
        note.setAttribute('role', 'status'); target.append(note);
      }
    });
    target.append(profile);
  };
  const signOut = (l: Lang) => {
    const out = el('button', 'mg-link', T.out[l]);
    out.type = 'button';
    out.addEventListener('click', () => { open = false; void platform.signOut(); });
    return out;
  };
  function paint() {
    const l = lang(), a = platform.account;
    host.replaceChildren();
    corner?.replaceChildren();
    if (legal) legal.replaceChildren(legalLinks(l)); else host.append(legalLinks(l));
    if (!platform.reachable) return void host.append(el('span', 'mg-note', T.offline[l]));
    if (a && corner) {
      const chip = el('button', 'mg-chip');
      chip.type = 'button';
      chip.setAttribute('aria-expanded', String(open));
      chip.setAttribute('aria-haspopup', 'true');
      const who = el('span', 'mg-who');
      who.append(el('strong', '', a.name), el('span', 'mg-coins', `${a.coins.toLocaleString()} ${T.coins[l]}`));
      chip.append(avatar(a.name, a.picture), who);
      chip.addEventListener('click', () => { open = !open; paint(); });
      corner.append(chip);
      // Not shared yet: ask in the page, where it is seen. LINE's consent screen opens only on this tap.
      if (platform.canRequestLineProfile) {
        const ask = el('div', 'mg-ask');
        const yes = el('button', 'mg-button mg-line', platform.profileConsentPending ? T.profilePending[l] : T.profileYes[l]);
        yes.type = 'button'; yes.disabled = platform.profileConsentPending;
        yes.addEventListener('click', async () => {
          if (!await platform.requestLineProfile()) {
            const note = el('span', 'mg-note', T.profileFailed[lang()]);
            note.setAttribute('role', 'status'); host.append(note);
          }
        });
        ask.append(el('span', '', T.profileAsk[l]), yes);
        host.append(ask);
      }
      if (open) {
        const menu = el('div', 'mg-menu');
        profileButton(menu, l);
        menu.append(signOut(l));
        corner.append(menu);
      }
      return;
    }
    if (a) {
      host.append(el('strong', '', a.name), el('span', 'mg-coins', `${a.coins} ${T.coins[l]}`), signOut(l));
      profileButton(host, l);
      return;
    }
    open = false;
    if (platform.config.liffId) {
      const b = el('button', 'mg-button mg-line', platform.lineSignInPending ? LINE_SIGN_IN_TEXT.pending[l] : T.line[l]);
      b.type = 'button'; b.disabled = platform.lineSignInPending;
      b.addEventListener('click', () => void platform.signIn());
      host.append(b);
      if (platform.lineSignInError) {
        const note = el('span', 'mg-note', LINE_SIGN_IN_TEXT[platform.lineSignInError][l]);
        note.setAttribute('role', 'status'); host.append(note);
      }
    }
    if (platform.config.guest) {
      const form = el('form', 'mg-guest');
      const input = el('input');
      input.placeholder = T.name[l]; input.maxLength = 20; input.required = true; input.setAttribute('aria-label', T.name[l]);
      const b = el('button', 'mg-button', T.guest[l]);
      form.append(input, b);
      form.addEventListener('submit', e => { e.preventDefault(); void platform.signInGuest(input.value).catch(() => input.focus()); });
      host.append(form);
    }
  }
  platform.onChange(paint);
  // A page that changes language asks for a repaint with this event.
  host.addEventListener('mg-repaint', paint);
  paint();
}

/** Fill `host` (an <ol>) with a board. `format` turns a score into text. */
export function scoreBoard(host: HTMLElement, rows: ScoreRow[], me: string | null, format: (value: number) => string, lang: Lang = 1): void {
  host.classList.add('mg-board');
  host.replaceChildren();
  if (!rows.length) return void host.append(el('li', 'mg-note', T.empty[lang]));
  for (const row of rows) {
    const li = el('li', row.id === me ? 'mg-me' : '');
    li.append(el('b', '', String(row.place)), el('span', 'mg-name', ''), el('strong', '', format(row.value)));
    li.querySelector('.mg-name')!.append(avatar(row.name, row.picture), el('span', '', row.name));
    host.append(li);
  }
}
