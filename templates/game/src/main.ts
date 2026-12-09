import './style.css';
import { Platform } from '../../../platform/client/sdk';
import type { ScoreRow } from '../../../platform/client/sdk';
import { markLine } from '../../../platform/client/line';
import { accountBar, scoreBoard } from '../../../platform/client/ui';
import { applyLocale, lang, locale, LOCALE_LABELS, setLocale, t } from '../../../platform/client/lang';
import type { Copy } from '../../../platform/client/lang';
import { scoreFor, TARGET_MS } from './rules.ts';

// Every line the player reads, in English, Japanese and Chinese. The language is the site's one
// choice (platform/client/lang), so it follows the player in from the home page.
const T = {
  title: ['Exactly Ten Seconds', 'ぴったり10秒', '正好十秒'],
  back: ['← All games', '← ゲーム一覧', '← 全部游戏'],
  how: ['Press to start. Press again when you think it is 10.00 seconds. The clock hides part-way.', 'ボタンを押してスタート。10.00秒だと思ったところでもう一度押す。時計は途中で隠れます。', '按一下开始，觉得到 10.00 秒时再按一下。秒表中途会藏起来。'],
  start: ['Start', 'スタート', '开始'],
  stop: ['Stop', 'ストップ', '停'],
  again: ['Again', 'もう一回', '再来一次'],
  board: ['Today’s ranking', '今日のランキング', '今日排行'],
  sec: ['s', '秒', '秒'],
  pts: ['pts', '点', '分'],
  coins: ['coins', 'コイン', '金币'],
  best: ['New best!', '自己ベスト！', '刷新个人最佳！'],
  signIn: ['Sign in to keep your score', 'ログインすると記録が残ります', '登录后才会保存成绩'],
  offline: ['Could not send it', '送信できませんでした', '发送失败'],
  refused: ['The score was not accepted', '記録できませんでした', '成绩未被接受'],
} satisfies Record<string, Copy>;

markLine();
const platform = new Platform();
const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const clock = $('clock'), go = $<HTMLButtonElement>('go'), result = $('result'), board = $('board');

let startedAt = 0;
let frame = 0;
let played = false;
/** What the result line says, kept as pieces so it can be repainted in another language. */
let outcome: { elapsed: number; score: number; coins?: number; best?: boolean; note?: Copy } | null = null;
let rows: ScoreRow[] = [];

function paint(): void {
  document.title = t(T.title);
  $('title').textContent = t(T.title);
  $('back').textContent = t(T.back);
  $('how').textContent = t(T.how);
  $('boardTitle').textContent = t(T.board);
  $('lang').textContent = LOCALE_LABELS[locale()];
  go.textContent = t(startedAt ? T.stop : played ? T.again : T.start);
  if (outcome) {
    const off = (outcome.elapsed - TARGET_MS) / 1000;
    const parts = [`${off >= 0 ? '+' : ''}${off.toFixed(2)} ${t(T.sec)}`, `${outcome.score} ${t(T.pts)}`];
    if (outcome.coins !== undefined) parts.push(`+${outcome.coins} ${t(T.coins)}`);
    if (outcome.best) parts.push(t(T.best));
    if (outcome.note) parts.push(t(outcome.note));
    result.textContent = parts.join('・');
  } else result.textContent = '';
  scoreBoard(board, rows, platform.account?.id ?? null, value => `${value} ${t(T.pts)}`, lang());
  $('account').dispatchEvent(new Event('mg-repaint'));
  applyLocale();
}

async function showBoard(): Promise<void> {
  if (!platform.reachable) return;
  try { rows = (await platform.scores('all', 'today')).rows; } catch { /* the board is optional */ }
  paint();
}

function tick(): void {
  const elapsed = performance.now() - startedAt;
  // The clock shows for three seconds, then the player is on their own.
  clock.textContent = elapsed < 3000 ? (elapsed / 1000).toFixed(2) : '?.??';
  frame = requestAnimationFrame(tick);
}

go.addEventListener('click', async () => {
  if (!startedAt) {
    startedAt = performance.now();
    outcome = null;
    paint();
    tick();
    return;
  }
  const elapsed = Math.round(performance.now() - startedAt);
  cancelAnimationFrame(frame);
  startedAt = 0;
  played = true;
  clock.textContent = (elapsed / 1000).toFixed(2);
  outcome = { elapsed, score: scoreFor(elapsed), note: platform.account ? undefined : T.signIn };
  paint();
  if (!platform.account) return;
  const r = await platform.submitScore({ elapsed });
  // The server's score is the one that counts.
  outcome = 'error' in r ? { ...outcome, note: r.error === 'network' ? T.offline : T.refused } : { elapsed, score: r.score, coins: r.coins, best: r.newBest };
  await showBoard();
});

$('lang').addEventListener('click', () => { setLocale(locale() + 1); paint(); });
accountBar($('account'), platform, lang);
paint();
void platform.boot().then(async () => {
  await platform.acceptInvite();
  await showBoard();
});
platform.onChange(() => void showBoard());
