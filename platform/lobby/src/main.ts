// The home page: pick a game. Signing in here signs the player in to every game, and inside
// LINE that happens by itself.
import './style.css';
import { SERVICE_NAMES, OPERATOR } from '../../brand';
import { Platform } from '../../client/sdk';
import type { GameCard } from '../../client/sdk';
import { markLine } from '../../client/line';
import { accountBar } from '../../client/ui';
import { applyLocale, lang, locale, LOCALE_LABELS, setLocale } from '../../client/lang';

const T = {
  title: SERVICE_NAMES,
  tagline: ['Quick games to play with friends on LINE', 'LINEの友だちと、すぐ遊べる', '和 LINE 好友马上开玩'],
  pick: ['Pick a game', 'ゲームをえらぶ', '选一个游戏'],
  play: ['Play', 'あそぶ', '开始玩'],
  top: ['Today’s best', '今日の1位', '今日第一'],
  mine: ['Your best', '自己ベスト', '我的最佳'],
  none: ['No one has played today', '今日はまだ誰も遊んでいません', '今天还没有人玩'],
  loading: ['Loading…', '読み込み中…', '加载中…'],
  failed: ['Could not load the games. Pull down to try again.', 'ゲーム一覧を読み込めませんでした。もう一度開いてください。', '游戏列表加载失败，请重新打开。'],
  foot: ['One sign-in and one coin purse for every game.', 'ログインとコインは、すべてのゲームで共通です。', '所有游戏共用一个登录和一个金币钱包。'],
  operator: ['Provided and operated by', '提供・運営', '提供与运营'],
  about: ['About this service / operator', 'サービス・運営者について', '服务与运营方说明'],
} as const;

const $ = (id: string) => document.getElementById(id)!;

markLine();
const platform = new Platform();
let games: GameCard[] | null = null;
let failed = false;

function card(g: GameCard): HTMLLIElement {
  const l = lang();
  const li = document.createElement('li');
  const a = document.createElement('a');
  a.className = 'card';
  a.href = `./${g.id}/`;
  const art = document.createElement('div');
  art.className = 'art';
  if (g.cover) {
    const img = document.createElement('img');
    img.src = g.cover; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
    art.append(img);
  } else {
    // No picture: the title's first character, large, on the accent colour.
    art.classList.add('plain');
    art.textContent = Array.from(g.title[1])[0] ?? '?';
  }
  const body = document.createElement('div');
  body.className = 'body';
  const title = document.createElement('h3');
  title.textContent = g.title[l];
  const blurb = document.createElement('p');
  blurb.textContent = g.blurb[l];
  const facts = document.createElement('dl');
  const fact = (label: string, value: string, cls = '') => {
    const row = document.createElement('div');
    if (cls) row.className = cls;
    const dt = document.createElement('dt'); dt.textContent = label;
    const dd = document.createElement('dd'); dd.textContent = value;
    row.append(dt, dd);
    facts.append(row);
  };
  if (g.top) fact(T.top[l], g.top); else fact(T.top[l], T.none[l], 'quiet');
  if (g.mine) fact(T.mine[l], g.mine, 'mine');
  const go = document.createElement('span');
  go.className = 'go';
  go.textContent = `${T.play[l]} →`;
  body.append(title, blurb, facts, go);
  a.append(art, body);
  li.append(a);
  return li;
}

function paint(): void {
  const l = lang();
  document.title = T.title[l];
  $('title').textContent = T.title[l];
  $('tagline').textContent = T.tagline[l];
  $('pick').textContent = T.pick[l];
  $('foot').textContent = T.foot[l];
  $('operator').textContent = `${T.operator[l]}：${OPERATOR}`;
  const about = $('about') as HTMLAnchorElement;
  about.textContent = T.about[l];
  about.href = `/about/?lang=${['en', 'ja', 'zh-Hans', 'zh-Hant'][locale()]}`;
  $('lang').textContent = LOCALE_LABELS[locale()];
  $('status').textContent = failed ? T.failed[l] : games ? '' : T.loading[l];
  $('cards').replaceChildren(...(games ?? []).map(card));
  applyLocale();
}

async function load(): Promise<void> {
  try { games = await platform.games(); failed = false; } catch { failed = !games; }
  paint();
}

$('lang').addEventListener('click', () => {
  setLocale(locale() + 1);
  paint();
  accountPaint();
});

// The account bar repaints itself on account changes; a language change needs a nudge.
const accountHost = $('account');
accountBar(accountHost, platform, lang, { corner: $('me'), legal: $('legal') });
function accountPaint(): void { accountHost.dispatchEvent(new Event('mg-repaint')); }

paint();
void platform.boot().then(async () => {
  await platform.acceptInvite();
  await load();
});
// Signing in or out changes "your best" on the cards.
let signedIn = false;
platform.onChange(() => {
  const now = !!platform.account;
  if (now !== signedIn) { signedIn = now; void load(); }
});
