import { LINE_SIGN_IN_TEXT } from '../../../platform/client/line-sign-in';
import { drawPerson, drawShoe } from './cast';
import { CAST_NAMES, CAST_ROLES, statLine } from './castinfo';
import { drawSight } from './gags';
import { FIND_COINS, FIND_SIGHTS, FIND_TOTAL, FIND_ZONES, landKey, MISSION_COINS, MISSION_SWEEP, missionsFor, nextShoe, owns, ROW_COINS, SHOES, SHOP_ORDER, sightKey, stats } from './gear';
import './social.css';
import { castFor } from './flight';
import type { Trap } from './flight';
import { CITIES, cityOf, destination, distanceKm, HEADINGS, headingTo, routeStops, startById, STARTS, whereIs } from './geo';
import type { City, Start } from './geo';
import { showRoute } from './map';

/** What the picker hands back: one kick from a landmark, or a relay toward a goal city. */
export interface TripChoice { mode: 'single' | 'relay'; start: Start; heading: number; goal: City | null; resume: boolean }
/** A relay in progress, as the picker shows it. */
export interface RelayView { origin: Start; goal: City; from: { lat: number; lng: number }; legs: number; km: number; done: boolean; heading: number }
import type { Account, Online, RaceMsg, RacePlayer, RankKind, RankRow, RunResult, SubmitError } from './online';

type L = 0 | 1 | 2;
type Line = readonly [string, string, string];
type Fn = (...a: never[]) => Line;
const COPY = {
  lineProfile: ['Show LINE name', 'LINEの名前を表示', '显示 LINE 昵称'],
  lineProfilePending: ['Confirming…', '確認中…', '正在确认…'],
  lineProfileFailed: ['Name update was not completed. You can keep playing and try again.', '名前の更新は完了しませんでした。そのまま遊ぶか、再度お試しください。', '昵称更新未完成，你可以继续玩或重试。'],
  signInLine: ['Sign in with LINE', 'LINEでログイン', '用 LINE 登录'],
  signInGuest: ['Join as guest', 'ゲストで参加', '以游客身份加入'],
  guestTitle: ['Pick a name', '名前を決める', '起个名字'],
  guestHint: ['Shown on the ranking. Up to 20 characters.', 'ランキングに表示されます。20文字まで。', '会显示在排行榜上，最多 20 个字。'],
  guestGo: ['Join', '参加する', '加入'],
  offline: ['Offline', 'オフライン', '离线'],
  boardBtn: ['Ranking', 'ランキング', '排行榜'],
  raceBtn: ['Kick race', 'みんなで対戦', '多人赛踢'],
  raceSub: ['Up to 4 · auto match', '最大4人・自動マッチ', '最多 4 人 · 自动匹配'],
  shopBtn: ['Sneaker shop', 'シューズ店', '球鞋店'],
  noPlace: ['Not ranked today', '今日はまだ記録なし', '今天还没成绩'],
  revenge: ['Kick back', 'やり返す', '踢回去'],
  rivalClear: ['Back to passers-by', '通行人に戻す', '换回路人'],
  boardTitle: ['Rankings', 'ランキング', '排行榜'],
  boardNote: ['Days change at midnight Japan time. Tap Kick to make that person your next passer-by.', '日付は日本時間の0時で切り替え。「蹴る」でその人を次の通行人に。', '按日本时间 0 点换日。点“踢”就让对方当你的下一个路人。'],
  scopeAll: ['All Japan', '全国', '全国'],
  scopeFriends: ['Friends', '友だち', '好友'],
  kindDistance: ['Farthest', '飛距離', '最远'],
  kindKicks: ['Most kicks', '蹴った回数', '踢人次数'],
  kindKicked: ['Most kicked', '蹴られ王', '被踢王'],
  periodToday: ['Today', '今日', '今天'],
  periodWeek: ['This week', '今週', '本周'],
  explainDistance: ['Longest single kick.', '一発の最長飛距離。', '单次最远距离。'],
  explainKicks: ['How many rounds they played.', '蹴った回数。', '踢了多少次。'],
  explainKicked: ['Picked as the passer-by by other players. The most kicked is the most loved.', '他のプレイヤーに通行人として選ばれた回数。蹴られるほど人気者。', '被别人选成路人的次数。被踢得越多越受欢迎。'],
  inviteNote: ['No friends here yet. Send the game on LINE: whoever opens it becomes your friend, and you are the first passer-by they kick.', 'まだ友だちがいません。LINEで送ると、開いた人が友だちになり、最初に蹴る相手はあなたになります。', '还没有好友。用 LINE 发出去：打开的人会成为你的好友，而且他第一个踢的就是你。'],
  inviteBtn: ['Invite on LINE', 'LINEで誘う', '用 LINE 邀请'],
  boardEmpty: ['No kicks yet today. Be the first.', '今日はまだ誰も蹴っていません。一番乗りを。', '今天还没人踢，抢个头名吧。'],
  kickThem: ['Kick', '蹴る', '踢'],
  you: ['You', 'あなた', '你'],
  shopTitle: ['Shoe shop', 'シューズ店', '鞋店'],
  shopNote: ['One pair per kick. Coins come from distance, missions and discoveries.', '履けるのは一足だけ。コインは飛距離・お題・図鑑で貯まります。', '一次只能穿一双。金币来自距离、每日任务和图鉴。'],
  wearing: ['Wearing', '着用中', '穿着中'],
  wear: ['Put on', '履く', '穿上'],
  giftOnly: ['Not for sale', '非売品', '非卖品'],
  bookBtn: ['Collection', '図鑑', '图鉴'],
  bookTitle: ['Landing collection', '着地図鑑', '落地图鉴'],
  bookNote: ['Every new entry pays 10 coins. Land one passer-by on all six grounds for 100 more.', '新しく見つけるたびに10コイン。同じ通行人で6種類そろえると100コイン。', '每发现一个新的得 10 金币；同一个路人集齐六种落地再得 100。'],
  bookSights: ['Met in the air', '空で出会ったもの', '空中遇到的'],
  dailyTitle: ['Today’s missions', '今日のお題', '今日任务'],
  sweep: ['All three done', 'お題3つ達成ボーナス', '三个任务全清奖励'],
  firstToday: ['First kick today: coins ×2', '今日の初キック：コイン2倍', '今日首踢：金币翻倍'],
  doubleReady: ['First kick today pays double', '今日の初キックはコイン2倍', '今天第一脚金币翻倍'],
  guestGoal: ['Sign in and your coins buy shoes.', 'ログインするとコインが貯まり、靴と交換できます。', '登录后金币可以累计，用来换鞋。'],
  allShoes: ['Every pair owned.', '靴は全部そろった。', '所有鞋都到手了。'],
  toShop: ['To the shop', '店へ行く', '去鞋店'],
  short: ['Not enough coins', 'コイン不足', '金币不够'],
  statPower: ['Kick', 'キック', '踢力'],
  statBounce: ['Bounces', 'バウンド', '弹跳'],
  statAir: ['Air', '追撃', '补踢'],
  statSuper: ['Super from', 'スーパー', '超级踢'],
  statCoin: ['Coins', 'コイン', '金币'],
  bookCast: ['Passers-by', '蹴った通行人', '踢过的路人'],
  signOut: ['Sign out', 'ログアウト', '退出登录'],
  needSignIn: ['Sign in to save scores, enter the ranking and race.', 'ログインすると記録・ランキング・対戦が使えます。', '登录后才能保存成绩、上榜和对战。'],
  raceTitle: ['Kick race', 'みんなで対戦', '多人赛踢'],
  raceIntro: ['You join a public room automatically, up to 4 players. Once 2 are in, everyone kicks at once. During the countdown you can lay one trap in the other players’ streets.', '公開ルームに自動で入ります（最大4人）。2人そろうと全員同時にキック。カウントダウン中に、相手の通りへ罠をひとつ置けます。', '自动进入公开房间（最多 4 人）。凑齐 2 人后大家同时开踢。倒计时期间可以在对手的街上放一个陷阱。'],
  trapCrow: ['Release a crow', 'カラスを放つ', '放出乌鸦'],
  trapVending: ['Drop a vending machine', '自販機を置く', '扔台贩卖机'],
  trapSet: ['Trap set', '罠をしかけた', '陷阱已放好'],
  raceLeave: ['Leave', '退出する', '退出'],
  raceResult: ['Race result', '対戦結果', '对战结果'],
  raceAgain: ['Race again', 'もう一戦', '再来一局'],
  raceGone: ['Connection lost. Try again.', '接続が切れました。もう一度どうぞ。', '连接断开了，请再试一次。'],
  raceLive: ['Race on. Kick!', '対戦中。蹴れ！', '比赛中，快踢！'],
  noFinish: ['No landing', '記録なし', '无成绩'],
  notSaved: ['Not saved. Sign in to enter the ranking.', '未保存。ログインでランキングに参加。', '未保存，登录后才能上榜。'],
  rejected: ['The judges could not verify this round.', '審判がこのラウンドを確認できませんでした。', '裁判未能核验这一局。'],
  checking: ['The judges are checking…', '審判が確認中…', '裁判核验中…'],
  signedOut: ['Signed out, so this one was not saved. Sign in again.', 'ログインが切れたため保存されませんでした。もう一度ログインを。', '登录已过期，这一局没有保存。请重新登录。'],
  offlineSave: ['No connection, so this one was not saved.', '通信できず、保存されませんでした。', '网络不通，这一局没有保存。'],
  share: ['Send on LINE', 'LINEで送る', '发到 LINE'],
  close: ['Close', '閉じる', '关闭'],
  change: ['Change', '変更', '更改'],
  mapLabel: ['Map of the flight from the start to the landing spot', '出発地点から着地点までの地図', '从出发点到落地点的地图'],
  tripTitle: ['Where to kick from', 'どこから蹴る？', '从哪里开踢'],
  modeSingle: ['One kick', '一発勝負', '单发'],
  modeRelay: ['Relay', 'リレー', '接力'],
  noteSingle: ['Pick a city, a landmark and a direction. Distances are real: Tokyo Station to Yokohama is about 28 km.', '街・名所・方角を選ぼう。距離は実寸。東京駅から横浜まではおよそ28km。', '选城市、地标和方向。距离是真实的：东京站到横滨约 28 公里。'],
  noteRelay: ['Each kick starts where the last one landed. Pick a goal city and keep kicking until you get there.', '前回の着地点から次のキック。ゴールの街を決めて、たどり着くまで蹴り続けよう。', '每一脚都从上一脚的落点开始。选个目标城市，一路踢到为止。'],
  tripCity: ['City', '街', '城市'],
  tripGoal: ['Goal', 'ゴール', '目标'],
  tripHeading: ['Direction · tap the map to aim', '方角・地図をタップでも', '方向 · 也可以点地图'],
  tripGo: ['Kick from here', 'ここから蹴る', '就从这里踢'],
  relayStart: ['Start the relay', 'リレー開始', '开始接力'],
  relayResume: ['Keep going', '続きから', '继续接力'],
  relayNew: ['Start over', '最初から', '重新开始'],
  routeMapLabel: ['Map of the kick direction', 'キックの方角の地図', '踢的方向地图'],
} as const satisfies Record<string, Line>;
const FN = {
  coins: (n: number) => [`${n} coins`, `${n} コイン`, `${n} 金币`],
  place: (n: number) => [`Today #${n}`, `今日 ${n}位`, `今日第 ${n} 名`],
  kickedBy: (n: number, who: string, d: string) => [`${n} ${n === 1 ? 'person' : 'people'} kicked you today. Farthest: ${who}, ${d} m.`, `今日あなたは ${n} 人に蹴られました。最長は ${who} の ${d} m。`, `今天有 ${n} 个人踢了你，最远的是 ${who}，${d} 米。`],
  rival: (name: string) => [`Next passer-by: ${name}`, `次の通行人：${name}`, `下一个路人：${name}`],
  rankValue: (kind: RankKind, v: number) => kind === 'distance' ? [`${v.toFixed(2)} km`, `${v.toFixed(2)} km`, `${v.toFixed(2)} 公里`] : [`${v}×`, `${v}回`, `${v} 次`],
  spotlight: (name: string, n: number) => [`Most kicked this week: ${name}, ${n} times`, `今週の蹴られ王：${name}（${n}回）`, `本周被踢王：${name}（${n} 次）`],
  challenge: (name: string) => [`${name} sent you a challenge. They are your first passer-by.`, `${name}から挑戦状。最初の通行人は${name}です。`, `${name}向你发来挑战，第一个路人就是${name}。`],
  inviteText: (name: string) => [`${name} is waiting to be kicked. Open it and kick back.`, `${name}が蹴られるのを待っています。開いて蹴り返そう。`, `${name}正等着被踢，打开踢回去吧。`],
  buy: (p: number) => [`Buy · ${p}`, `${p} で買う`, `${p} 购买`],
  waiting: (n: number, max: number) => [`Waiting for players · ${n}/${max}`, `参加者を待っています・${n}/${max}`, `等待玩家 · ${n}/${max}`],
  countdown: (s: number) => [`Starting in ${s}`, `${s} 秒後にスタート`, `${s} 秒后开始`],
  judged: (d: string, n: number | null) => [`The judges recorded ${d} km${n ? ` · today #${n}` : ''}`, `審判の記録は ${d} km${n ? `・今日 ${n}位` : ''}`, `裁判记录为 ${d} 公里${n ? ` · 今日第 ${n} 名` : ''}`],
  verified: (n: number | null) => n ? [`Verified · today #${n}`, `審判確認済み・今日 ${n}位`, `裁判已确认 · 今日第 ${n} 名`] : ['Verified', '審判確認済み', '裁判已确认'],
  shareText: (name: string, d: string) => [`I kicked ${name} ${d} m at the Oshiri Kick Championship. Can you beat that?`, `おしりキック選手権で${name}を ${d} m 蹴り飛ばした。超えられる？`, `我在翘臀飞踢锦标赛把${name}踢飞了 ${d} 米，你能超过吗？`],
  trapBy: (name: string) => [`${name}’s trap`, `${name}の罠`, `${name}的陷阱`],
  route: (list: string) => [`On the way: ${list}`, `この方向に：${list}`, `沿途：${list}`],
  path: (from: string, to: string) => [`${from} → ${to}`, `${from} → ${to}`, `${from} → ${to}`],
  goalKm: (city: string, km: number) => [`${city} is about ${km} km away`, `${city}まで約 ${km} km`, `距${city}约 ${km} 公里`],
  relayNow: (legs: number, km: string, goal: string, left: number) => [`Kick ${legs + 1} · ${km} km so far · ${left} km to ${goal}`, `${legs + 1}本目・累計 ${km} km・${goal}まであと ${left} km`, `第 ${legs + 1} 脚 · 累计 ${km} 公里 · 距${goal}还有 ${left} 公里`],
  relayDone: (goal: string, legs: number, km: string) => [`Reached ${goal} in ${legs} kicks, ${km} km`, `${legs}本で${goal}に到着・合計 ${km} km`, `${legs} 脚踢到${goal}，共 ${km} 公里`],
  bonus: (n: number) => [`+${n} coins`, `+${n} コイン`, `+${n} 金币`],
  bookCount: (n: number, all: number) => [`${n} / ${all} found`, `${n} / ${all} 発見`, `已发现 ${n} / ${all}`],
  streak: (n: number, left: number) => [`Day ${n} in a row · gift in ${left}`, `連続${n}日目・あと${left}日でごほうび`, `连续第 ${n} 天 · 再 ${left} 天有奖励`],
  streakNone: (left: number) => [`Play ${left} days in a row for a gift pair`, `${left}日連続で遊ぶと靴がもらえる`, `连续玩 ${left} 天送一双鞋`],
  gift: (name: string) => [`Seven days in a row! You got the ${name}.`, `7日連続！「${name}」をもらった`, `连续七天！获得「${name}」`],
  missionDone: (name: string, n: number) => [`Mission done: ${name} +${n}`, `お題クリア「${name}」+${n}`, `任务完成「${name}」+${n}`],
  newFinds: (n: number, coins: number, have: number, all: number) => [`${n} new in the collection +${coins} · ${have}/${all}`, `新発見 ${n}件 +${coins}・図鑑 ${have}/${all}`, `新发现 ${n} 个 +${coins} · 图鉴 ${have}/${all}`],
  rowDone: (n: number) => [`A full row in the collection +${n}`, `図鑑の1列がそろった +${n}`, `图鉴集齐一行 +${n}`],
  goal: (left: number, name: string) => [`${left} more coins for the ${name}`, `あと ${left} コインで「${name}」`, `再攒 ${left} 金币就能换「${name}」`],
  canBuy: (name: string) => [`You can buy the ${name}`, `「${name}」が買える！`, `可以换「${name}」了！`],
} satisfies Record<string, Fn>;
type Key = keyof typeof COPY;

const ZONE_NAMES: Record<typeof FIND_ZONES[number], Line> = {
  paddy: ['Paddy', '水田', '水田'], river: ['River', '川', '河'], houses: ['Roof', '屋根', '屋顶'],
  forest: ['Tree', '木', '树'], factory: ['Chimney', '煙突', '烟囱'], coast: ['Beach', '砂浜', '沙滩'],
};
const SIGHT_NAMES: Record<typeof FIND_SIGHTS[number], Line> = {
  crow: ['Saluting crow', '敬礼カラス', '敬礼的乌鸦'], plane: ['Airliner', '旅客機', '客机'], ufo: ['UFO', 'UFO', 'UFO'],
  kite: ['Kite', '凧', '风筝'], deer: ['Nara deer', '奈良の鹿', '奈良的鹿'], tako: ['Takoyaki', 'たこ焼き', '章鱼烧'],
  shachi: ['Golden shachi', '金のしゃちほこ', '金鯱'], gull: ['Harbour gull', '港のカモメ', '港口海鸥'], climber: ['Fuji climber', '富士の登山客', '富士山登山客'],
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};
const fmt = (d: number) => d.toFixed(2);
const KM = ['km', 'km', '公里'] as const;

/** Variant 0-5 of the passer-by drawing, stable for a player. */
export function variantOf(id: string): number {
  return castFor(id);
}

export interface Rival { id: string; name: string; variant: number; picture?: string | null }
export interface RaceHooks {
  /** The server started the race: begin a round with these traps now. */
  start(traps: Trap[], players: RacePlayer[]): void;
  peer(id: string, x: number, y: number, r: number, ph: string): void;
  ended(): void;
  /** The player picked a kick-off point, direction and mode. */
  trip(choice: TripChoice): void;
  /** Moments worth a sound: a payout of `n` reward lines, a purchase, a change of shoes, a refusal. */
  sound(kind: 'payout' | 'buy' | 'wear' | 'nope', n?: number): void;
}

/**
 * Everything around the game that needs an account: sign-in, the daily ranking,
 * kick-back, the sneaker shop, sharing and the public race rooms.
 */
export class Social {
  lang: L = 0;
  rival: Rival | null = null;
  /** Live while a race round runs; the player can't start a solo round meanwhile. */
  racing = false;
  private readonly root: HTMLElement;
  private readonly x: Record<string, HTMLElement>;
  private readonly sheets: Record<string, HTMLDialogElement>;
  private socket: ReturnType<Online['race']> = null;
  private raceState: RaceMsg | null = null;
  private countdownTimer = 0;
  private toastTimer = 0;
  private lastResult: { name: string; distance: number; text?: string; shot?: () => string } | null = null;
  private players = new Map<string, string>();
  private board = { scope: 'all' as 'all' | 'friends', kind: 'distance' as RankKind, period: 'today' as 'today' | 'week' };
  private spot: RankRow | null = null;
  private pickStart: Start = STARTS[0];
  private pickHeading = STARTS[0].heading;
  private pickCity: City = CITIES[0];
  private pickMode: 'single' | 'relay' = 'single';
  private pickGoal: City = CITIES.find(c => c.id === 'osaka')!;
  private relay: RelayView | null = null;

  constructor(private readonly online: Online, private readonly hooks: RaceHooks) {
    this.root = document.querySelector<HTMLElement>('.desk')!;
    this.x = Object.fromEntries(Array.from(this.root.querySelectorAll<HTMLElement>('[data-x]'), n => [n.dataset.x!, n]));
    this.sheets = Object.fromEntries(Array.from(this.root.querySelectorAll<HTMLDialogElement>('dialog[data-sheet]'), d => [d.dataset.sheet!, d]));
    this.root.querySelectorAll<HTMLElement>('[data-open]').forEach(b => b.addEventListener('click', () => this.open(b.dataset.open!)));
    this.root.querySelectorAll<HTMLElement>('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog')!.close()));
    for (const d of Object.values(this.sheets)) d.addEventListener('click', e => { if (e.target === d) d.close(); });
    this.sheets.race.addEventListener('close', () => { if (!this.racing && this.raceState?.t !== 'result') this.leaveRace(); });
    this.x.revenge.addEventListener('click', () => {
      const top = this.online.kickedBy.top;
      if (top) this.setRival({ id: top.id, name: top.name, variant: variantOf(top.id), picture: top.picture });
    });
    this.x.rivalClear.addEventListener('click', () => this.setRival(null));
    this.x.trapCrow.addEventListener('click', () => this.trap('crow'));
    this.x.trapVending.addEventListener('click', () => this.trap('vending'));
    this.x.raceLeave.addEventListener('click', () => { this.leaveRace(); this.sheets.race.close(); });
    this.x.raceAgain.addEventListener('click', () => this.joinRace());
    this.x.share.addEventListener('click', () => void this.share());
    this.x.scopeSwitch.querySelectorAll<HTMLElement>('[data-scope]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.scope === 'friends' && !this.online.account) { this.signIn(); return; }
      this.board.scope = b.dataset.scope === 'friends' ? 'friends' : 'all';
      void this.paintBoard();
    }));
    this.x.kindSwitch.querySelectorAll<HTMLElement>('[data-kind]').forEach(b => b.addEventListener('click', () => {
      this.board.kind = b.dataset.kind as RankKind;
      void this.paintBoard();
    }));
    this.x.kindSwitch.querySelectorAll<HTMLElement>('[data-period]').forEach(b => b.addEventListener('click', () => {
      this.board.period = b.dataset.period === 'week' ? 'week' : 'today';
      void this.paintBoard();
    }));
    this.x.inviteBtn.addEventListener('click', () => void this.invite());
    this.x.spotlightKick.addEventListener('click', () => {
      if (this.spot && this.spot.id !== this.online.account?.id) this.setRival({ id: this.spot.id, name: this.spot.name, variant: variantOf(this.spot.id), picture: this.spot.picture });
    });
    this.x.tripGo.addEventListener('click', () => this.chooseTrip(false));
    this.x.modeSwitch.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b => b.addEventListener('click', () => {
      this.pickMode = b.dataset.mode === 'relay' ? 'relay' : 'single';
      if (this.pickMode === 'relay') this.pickHeading = headingTo(this.pickStart, this.pickGoal);
      this.paintTrip();
    }));
    this.x.signOut.addEventListener('click', () => { void this.online.signOut(); this.sheets.shop.close(); });
    this.x.guestForm.addEventListener('submit', e => {
      e.preventDefault();
      const name = (this.x.guestName as HTMLInputElement).value;
      void this.online.signInGuest(name).then(() => this.sheets.signin.close()).catch(() => this.toast(this.t('rejected')));
    });
    online.onChange(() => this.paint());
    this.paint();
  }

  private t(key: Key): string { return COPY[key][this.lang]; }
  private f<K extends keyof typeof FN>(key: K, ...args: Parameters<typeof FN[K]>): string {
    return (FN[key] as (...a: unknown[]) => Line)(...args)[this.lang];
  }

  setLang(lang: number): void {
    this.lang = (lang === 1 || lang === 2 ? lang : 0) as L;
    this.paint();
  }

  /** Repaint every account-dependent piece of the page. */
  paint(): void {
    this.root.querySelectorAll<HTMLElement>('[data-s]').forEach(n => { n.textContent = this.t(n.dataset.s as Key); });
    this.root.querySelectorAll<HTMLElement>('[data-s-label]').forEach(n => n.setAttribute('aria-label', this.t(n.dataset.sLabel as Key)));
    const a = this.online.account;
    this.paintAccount(a);
    this.x.placeText.textContent = a ? (this.online.place ? this.f('place', this.online.place) : this.t('noPlace')) : '';
    this.x.coinText.textContent = a ? this.f('coins', a.coins) : '';
    const kb = this.online.kickedBy;
    this.x.kicked.hidden = !a || !kb.top;
    if (kb.top) this.x.kickedText.textContent = this.f('kickedBy', kb.count, kb.top.name, fmt(kb.top.distance));
    const spot = this.spot;
    this.x.spotlight.hidden = !spot || spot.value < 1;
    if (spot) {
      this.x.spotlightText.textContent = this.f('spotlight', spot.name, spot.value);
      this.x.spotlightKick.hidden = !this.online.account || spot.id === this.online.account.id;
    }
    this.x.rival.hidden = !this.rival;
    if (this.rival) this.x.rivalText.textContent = this.f('rival', this.rival.name);
    this.root.querySelectorAll<HTMLButtonElement>('[data-open="race"], [data-open="shop"], [data-open="board"]').forEach(b => { b.disabled = !this.online.reachable; });
    this.paintDaily(a);
    if (this.sheets.shop.open) this.paintShop();
    if (this.sheets.book.open) this.paintBook();
    if (this.sheets.race.open) this.paintRace();
  }

  private paintAccount(a: Account | null): void {
    const box = this.x.account;
    box.replaceChildren();
    if (!this.online.reachable) { box.append(el('span', 'account-note', this.t('offline'))); return; }
    if (a) {
      const chip = el('button', 'account-chip');
      chip.type = 'button';
      chip.addEventListener('click', () => this.open('shop'));
      if (a.picture) {
        const img = el('img');
        img.src = a.picture; img.alt = ''; img.width = img.height = 28; img.referrerPolicy = 'no-referrer';
        chip.append(img);
      } else chip.append(el('span', 'avatar', [...a.name][0] ?? '?'));
      const label = el('span', 'account-text');
      label.append(el('strong', '', a.name), el('small', '', this.f('coins', a.coins)));
      chip.append(label);
      box.append(chip);
      if (this.online.canRequestLineProfile) {
        const profile = el('button', 'profile-link', this.t(this.online.profileConsentPending ? 'lineProfilePending' : 'lineProfile'));
        profile.type = 'button'; profile.disabled = this.online.profileConsentPending;
        profile.addEventListener('click', async () => {
          if (!await this.online.requestLineProfile()) this.toast(this.t('lineProfileFailed'));
        });
        box.append(profile);
      }
      return;
    }
    const btn = el('button', 'line-button', this.online.lineSignInPending ? LINE_SIGN_IN_TEXT.pending[this.lang] : this.config().liffId ? this.t('signInLine') : this.t('signInGuest'));
    btn.type = 'button';
    btn.disabled = this.online.lineSignInPending;
    btn.addEventListener('click', () => this.signIn());
    box.append(btn);
    if (this.online.lineSignInError) {
      const note = el('span', 'account-note', LINE_SIGN_IN_TEXT[this.online.lineSignInError][this.lang]);
      note.setAttribute('role', 'status'); box.append(note);
    }
  }

  private config() { return this.online.config; }

  signIn(): void {
    if (this.config().liffId) void this.online.signIn();
    else if (this.config().guest) this.sheets.signin.showModal();
  }

  private open(name: string): void {
    if (!this.online.account && name !== 'board' && name !== 'trip') { this.signIn(); return; }
    const sheet = this.sheets[name];
    if (name === 'trip') this.paintTrip();
    if (name === 'board') void this.paintBoard();
    if (name === 'shop') this.paintShop();
    if (name === 'book') this.paintBook();
    if (name === 'race') this.joinRace();
    if (!sheet.open) sheet.showModal();
  }

  private setRival(r: Rival | null): void {
    this.rival = r;
    this.paint();
    if (r) this.toast(this.f('rival', r.name));
  }

  private async paintBoard(): Promise<void> {
    const { scope, kind, period } = this.board;
    const l = this.lang;
    this.x.scopeSwitch.querySelectorAll<HTMLElement>('[data-scope]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.scope === scope)));
    this.x.kindSwitch.querySelectorAll<HTMLElement>('[data-kind]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === kind)));
    this.x.kindSwitch.querySelectorAll<HTMLElement>('[data-period]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.period === period)));
    this.x.boardExplain.textContent = this.t(kind === 'distance' ? 'explainDistance' : kind === 'kicks' ? 'explainKicks' : 'explainKicked');
    const list = this.x.boardList;
    let data: { rows: RankRow[]; mine: RankRow | null } = { rows: [], mine: null };
    try { data = await this.online.rank(kind, scope, period); } catch { /* shown empty */ }
    // A newer click may have changed the tabs while this was loading.
    if (kind !== this.board.kind || scope !== this.board.scope || period !== this.board.period) return;
    const me = this.online.account?.id;
    const lonely = scope === 'friends' && data.rows.filter(r => r.id !== me).length === 0;
    this.x.invite.hidden = !lonely;
    list.replaceChildren();
    if (!data.rows.length && !lonely) list.append(el('li', 'empty', this.t('boardEmpty')));
    for (const row of data.rows) list.append(this.rankRow(row, kind, me));
    // Your own line, pinned under the list when you are outside the top 50.
    const mineShown = !!data.mine && !data.rows.some(r => r.id === me);
    this.x.boardMine.hidden = !mineShown;
    this.x.boardMine.replaceChildren(...(mineShown && data.mine ? [this.rankRow(data.mine, kind, me)] : []));
    void l;
  }

  private rankRow(row: RankRow, kind: RankKind, me: string | undefined): HTMLLIElement {
    const li = el('li', row.id === me ? 'mine' : '');
    li.append(el('span', row.place <= 3 ? 'rank top' : 'rank', String(row.place).padStart(2, '0')));
    const who = el('span', 'who');
    const name = el('span', 'who-name');
    if (row.picture) {
      const img = el('img');
      img.src = row.picture; img.alt = ''; img.width = img.height = 22; img.referrerPolicy = 'no-referrer'; img.loading = 'lazy';
      name.append(img);
    } else name.append(el('span', 'avatar', [...row.name][0] ?? '?'));
    name.append(el('strong', '', row.name));
    who.append(name);
    if (row.id === me) who.append(el('small', '', this.t('you')));
    li.append(who, el('span', 'dist', this.f('rankValue', kind, row.value)));
    if (row.id !== me && me) {
      const kick = el('button', 'kick-them', this.t('kickThem'));
      kick.type = 'button';
      kick.addEventListener('click', () => { this.setRival({ id: row.id, name: row.name, variant: variantOf(row.id), picture: row.picture }); this.sheets.board.close(); });
      li.append(kick);
    } else li.append(el('span'));
    return li;
  }

  /** This week's most-kicked player on the title screen: curiosity, then a kick. */
  async loadSpotlight(): Promise<void> {
    try { this.spot = (await this.online.spotlight()).kicked; } catch { this.spot = null; }
    this.paint();
  }

  /** A friend's share link was opened: they become your first passer-by. */
  challenge(friend: { id: string; name: string; picture: string | null }): void {
    this.rival = { id: friend.id, name: friend.name, variant: variantOf(friend.id), picture: friend.picture };
    this.paint();
    this.toast(this.f('challenge', friend.name));
  }

  private async invite(): Promise<void> {
    const name = this.online.account?.name ?? '';
    await this.online.share(this.f('inviteText', name), this.t('inviteBtn'));
  }


  private paintShop(): void {
    const a = this.online.account;
    const list = this.x.shopList;
    list.replaceChildren();
    if (!a) return;
    this.x.shopCoins.textContent = this.f('coins', a.coins);
    const plain = stats(0);
    for (const id of SHOP_ORDER) {
      const pair = SHOES[id], st = stats(id);
      const mine = owns(a.owned, id);
      const li = el('li');
      if (a.wear === id) li.classList.add('on');
      const icon = el('canvas', 'shoe-icon');
      icon.width = 112; icon.height = 88;
      const c = icon.getContext('2d');
      if (c) drawShoe(c, id === 9 ? 58 : 50, id === 2 || id === 8 ? 56 : 66, id === 9 ? 1.8 : 2, id);
      const text = el('div');
      // The numbers, so pairs can be compared at a glance; what beats the sandals is marked.
      const chips = el('p', 'stats');
      const chip = (key: Key, value: string, up: boolean) => { const s = el('span', up ? 'up' : ''); s.append(this.t(key), ' ', el('b', '', value)); chips.append(s); };
      chip('statPower', String(st.power), st.power > plain.power);
      chip('statBounce', String(st.bounces), st.bounces > plain.bounces);
      chip('statAir', String(st.air), st.air > plain.air);
      chip('statSuper', `${st.superFrom}%`, st.superFrom < plain.superFrom);
      chip('statCoin', `×${st.coins}`, st.coins > plain.coins);
      text.append(el('strong', '', pair.names[this.lang]), el('p', '', pair.perk[this.lang]));
      const label = a.wear === id ? this.t('wearing') : mine ? this.t('wear') : pair.price === null ? this.t('giftOnly') : this.f('buy', pair.price);
      const btn = el('button', `ink-button ${mine ? 'secondary' : 'primary'} buy`, label);
      btn.type = 'button';
      btn.disabled = a.wear === id || (!mine && (pair.price === null || a.coins < pair.price));
      if (!mine && pair.price !== null && a.coins < pair.price) btn.title = this.t('short');
      btn.addEventListener('click', () => { btn.disabled = true; this.hooks.sound(mine ? 'wear' : 'buy'); void this.online.buy(id, mine); });
      li.append(icon, text, btn, chips);
      list.append(li);
    }
  }

  /** Title screen: today's three missions and the streak. */
  private paintDaily(a: Account | null): void {
    this.x.daily.hidden = !a;
    this.x.bookText.textContent = a ? `${a.finds.length}/${FIND_TOTAL}` : '';
    if (!a) return;
    const left = 7 - a.streak % 7;
    this.x.streakText.textContent = a.playedToday ? this.f('streak', a.streak, left) : a.streak ? `${this.f('streak', a.streak + 1, left - 1 || 7)}` : this.f('streakNone', 7);
    const list = this.x.dailyList;
    list.replaceChildren();
    missionsFor(a.day).forEach((m, i) => {
      const done = (a.missions & (1 << i)) !== 0;
      const li = el('li', done ? 'done' : '');
      li.append(el('i', 'tick', done ? '✓' : ''), el('span', '', m.names[this.lang]), el('small', '', `+${MISSION_COINS}`));
      list.append(li);
    });
    if (!a.playedToday) list.append(el('li', 'double', this.t('doubleReady')));
  }

  private paintBook(): void {
    const a = this.online.account;
    if (!a) return;
    const have = new Set(a.finds);
    this.x.bookCount.textContent = this.f('bookCount', a.finds.length, FIND_TOTAL);
    const grid = this.x.bookGrid;
    grid.replaceChildren();
    for (let cast = 0; cast < 6; cast++) {
      const got = FIND_ZONES.filter(zone => have.has(landKey(zone, cast))).length;
      const head = el('div', got === FIND_ZONES.length ? 'book-head full' : 'book-head');
      const face = el('canvas', 'book-face');
      face.width = face.height = 120;
      const fc = face.getContext('2d');
      if (fc) drawPerson(fc, 46, 224, { variant: cast, scale: 1.9, pose: 'idle' });
      const who = el('div');
      who.append(el('strong', '', CAST_NAMES[cast][this.lang]), el('small', '', `${CAST_ROLES[cast][this.lang]}・${statLine(cast, this.lang)}`));
      head.append(face, who, el('b', '', `${got}/${FIND_ZONES.length}`));
      grid.append(head);
      for (const zone of FIND_ZONES) {
        const cell = el('div', have.has(landKey(zone, cast)) ? 'cell' : 'cell unknown');
        if (have.has(landKey(zone, cast))) {
          const img = el('img');
          img.src = `${import.meta.env.BASE_URL}assets/landing/${zone}-${cast}.png`; img.alt = ZONE_NAMES[zone][this.lang]; img.loading = 'lazy';
          cell.append(img, el('small', '', ZONE_NAMES[zone][this.lang]));
        } else cell.append(el('span', '', '?'), el('small', '', ZONE_NAMES[zone][this.lang]));
        grid.append(cell);
      }
    }
    const sights = this.x.bookSightList;
    sights.replaceChildren();
    for (const kind of FIND_SIGHTS) {
      const known = have.has(sightKey(kind));
      const li = el('li', known ? '' : 'unknown');
      const pic = el('canvas', 'sight-icon');
      pic.width = 144; pic.height = 112;
      const pc = pic.getContext('2d');
      if (pc) {
        pc.translate(72, 62); pc.scale(1.5, 1.5); pc.lineCap = pc.lineJoin = 'round';
        drawSight(pc, kind, 0);
        // Not met yet: only the outline of what is out there.
        if (!known) { pc.setTransform(1, 0, 0, 1, 0, 0); pc.globalCompositeOperation = 'source-in'; pc.fillStyle = '#a99a86'; pc.fillRect(0, 0, 144, 112); }
      }
      li.append(pic, el('span', '', known ? SIGHT_NAMES[kind][this.lang] : '？？？'));
      sights.append(li);
    }
  }

  // --- Kick-off point ----------------------------------------------------

  setPick(start: Start, heading: number, mode: 'single' | 'relay', goal: City | null): void {
    this.pickStart = start;
    this.pickCity = cityOf(start);
    this.pickHeading = heading;
    this.pickMode = mode;
    if (goal) this.pickGoal = goal;
  }

  /** The relay in progress (or null), shown in the picker with "keep going" / "start over". */
  setRelay(relay: RelayView | null): void {
    this.relay = relay;
  }

  private chooseTrip(resume: boolean): void {
    this.hooks.trip({ mode: this.pickMode, start: this.pickStart, heading: this.pickHeading, goal: this.pickMode === 'relay' ? this.pickGoal : null, resume });
    this.sheets.trip.close();
  }

  private chip(label: string, pressed: boolean, onClick: () => void): HTMLButtonElement {
    const b = el('button', 'chip', label);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(pressed));
    b.addEventListener('click', onClick);
    return b;
  }

  private paintTrip(): void {
    const l = this.lang;
    const relay = this.pickMode === 'relay';
    this.x.modeSwitch.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === this.pickMode)));
    this.x.modeNote.textContent = this.t(relay ? 'noteRelay' : 'noteSingle');
    // A relay already under way: offer to continue it.
    const live = relay && this.relay && !this.relay.done ? this.relay : null;
    const status = this.x.relayStatus;
    status.hidden = !live;
    status.replaceChildren();
    if (live) {
      const left = Math.round(distanceKm(live.from, live.goal));
      status.append(el('p', '', this.f('relayNow', live.legs, live.km.toFixed(1), live.goal.names[l], left)));
      const go = el('button', 'ink-button primary', this.t('relayResume'));
      go.type = 'button';
      go.addEventListener('click', () => this.chooseTrip(true));
      status.append(go);
    }
    this.x.tripGo.textContent = this.t(relay ? (live ? 'relayNew' : 'relayStart') : 'tripGo');
    const cities = this.x.cityList;
    cities.replaceChildren(...CITIES.map(c => this.chip(c.names[l], c === this.pickCity, () => {
      this.pickCity = c;
      this.pickStart = c.landmarks[0];
      this.pickHeading = relay ? headingTo(this.pickStart, this.pickGoal) : this.pickStart.heading;
      this.paintTrip();
    })));
    this.x.goalBox.hidden = !relay;
    if (relay) {
      this.x.goalList.replaceChildren(...CITIES.filter(c => c !== this.pickCity).map(c => this.chip(
        `${c.names[l]} ${Math.round(distanceKm(this.pickStart, c))} km`, c === this.pickGoal, () => {
          this.pickGoal = c;
          this.pickHeading = headingTo(this.pickStart, c);
          this.paintTrip();
        })));
      if (this.pickGoal === this.pickCity) this.pickGoal = CITIES.find(c => c !== this.pickCity)!;
    }
    const list = this.x.startList;
    list.replaceChildren();
    for (const st of this.pickCity.landmarks) {
      const li = el('li');
      const b = el('button', 'start-pick');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(st.id === this.pickStart.id));
      b.append(el('strong', '', st.names[this.lang]), el('small', '', st.spot[this.lang]));
      b.addEventListener('click', () => {
        this.pickStart = st;
        this.pickHeading = relay ? headingTo(st, this.pickGoal) : st.heading;
        this.paintTrip();
      });
      li.append(b);
      list.append(li);
    }
    const compass = this.x.compass;
    compass.replaceChildren();
    // A 3x3 grid: the eight headings around a centre marker.
    for (const h of [7, 0, 1, 6, -1, 2, 5, 4, 3]) {
      if (h < 0) { compass.append(el('span', 'compass-center', this.pickStart.names[this.lang])); continue; }
      const b = el('button', 'compass-dir', HEADINGS[h][this.lang]);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(h === this.pickHeading));
      b.addEventListener('click', () => { this.pickHeading = h; this.paintTrip(); });
      compass.append(b);
    }
    const stops = routeStops(this.pickStart, this.pickHeading, 60).slice(1).filter(st => !st.names[0].endsWith(' km'));
    const names = stops.slice(0, 4).map(st => st.names[l]);
    const goalLine = relay ? this.f('goalKm', this.pickGoal.names[l], Math.round(distanceKm(this.pickStart, this.pickGoal))) : '';
    this.x.routePreview.textContent = [names.length ? this.f('route', names.join(l === 0 ? ', ' : '・')) : '', goalLine].filter(Boolean).join(' / ');
    const end = destination(this.pickStart, this.pickHeading, 60);
    const dots = stops.map(st => destination(this.pickStart, this.pickHeading, st.x / 100));
    void showRoute(this.x.routeMap, this.pickStart, end, dots, relay ? this.pickGoal : null, p => {
      this.pickHeading = headingTo(this.pickStart, p);
      this.paintTrip();
    }).catch(() => { this.x.routeMap.hidden = true; });
  }

  // --- Result card -------------------------------------------------------

  /** Called when a solo round lands; shows the judges' verdict once the server answers. */
  resultPending(name: string, distance: number, text?: string, shot?: () => string): void {
    this.lastResult = { name, distance, text, shot };
    this.x.verdict.textContent = this.online.account ? this.t('checking') : this.t('notSaved');
    this.x.verdict.dataset.state = this.online.account ? 'pending' : 'local';
    this.x.share.hidden = false;
    this.x.rewards.replaceChildren();
    this.x.rewards.hidden = !!this.online.account || !this.online.reachable;
    if (!this.online.account) this.x.rewards.append(el('p', 'reward', this.t('guestGoal')));
  }

  /** Race rounds are judged in the race sheet; clear the solo verdict from the card. */
  resultRace(): void {
    this.lastResult = null;
    this.x.verdict.textContent = '';
    this.x.verdict.dataset.state = '';
    this.x.share.hidden = true;
    this.x.rewards.hidden = true;
  }

  resultVerdict(r: RunResult | SubmitError, local: number): void {
    const v = this.x.verdict;
    if ('error' in r) {
      v.textContent = this.t(r.error === 'rejected' ? 'rejected' : r.error === 'signed_out' ? 'signedOut' : 'offlineSave');
      v.dataset.state = r.error === 'rejected' ? 'bad' : 'local';
      return;
    }
    // The server's replay is the record; say so if it came out different from this screen.
    const differs = Math.abs(r.distance - local) > 0.005;
    v.textContent = differs ? this.f('judged', r.distance.toFixed(2), r.place) : this.f('verified', r.place);
    v.dataset.state = 'ok';
    this.paintRewards(r);
  }

  /** Under the verdict: what this round earned on top, and how far the next pair of shoes is. */
  private paintRewards(r: RunResult): void {
    const box = this.x.rewards, w = r.rewards, a = r.user;
    box.replaceChildren();
    box.hidden = false;
    const line = (text: string, cls = '') => box.append(el('p', `reward ${cls}`, text));
    if (w.first) line(`${this.t('firstToday')}・${this.f('streak', w.streak, 7 - w.streak % 7)}`, 'first');
    if (w.gift !== null) line(this.f('gift', SHOES[w.gift].names[this.lang]), 'gift');
    const today = missionsFor(a.day);
    for (const i of w.missions) line(this.f('missionDone', today[i].names[this.lang], MISSION_COINS));
    if (w.missions.length && a.missions === 7) line(`${this.t('sweep')} +${MISSION_SWEEP}`, 'gift');
    if (w.finds.length) line(this.f('newFinds', w.finds.length, w.finds.length * FIND_COINS, a.finds.length, FIND_TOTAL));
    if (w.rows) line(this.f('rowDone', w.rows * ROW_COINS), 'gift');
    if (box.childElementCount) this.hooks.sound('payout', box.childElementCount);
    const next = nextShoe(a.owned);
    const goal = el('div', 'goal');
    if (next === null) goal.append(el('span', '', this.t('allShoes')));
    else {
      const pair = SHOES[next], price = pair.price!;
      const icon = el('canvas', 'shoe-icon');
      icon.width = 112; icon.height = 88;
      const c = icon.getContext('2d');
      if (c) drawShoe(c, 50, next === 2 ? 56 : 66, 2, next);
      const text = el('div');
      if (a.coins >= price) {
        const go = el('button', 'ink-button primary buy', this.t('toShop'));
        go.type = 'button';
        go.addEventListener('click', () => this.open('shop'));
        text.append(el('strong', '', this.f('canBuy', pair.names[this.lang])), el('small', '', pair.perk[this.lang]));
        goal.append(icon, text, go);
      } else {
        const bar = el('div', 'goal-bar');
        const fill = el('i');
        fill.style.width = `${Math.round(100 * a.coins / price)}%`;
        bar.append(fill);
        text.append(el('strong', '', this.f('goal', price - a.coins, pair.names[this.lang])), el('small', '', pair.perk[this.lang]), bar);
        goal.append(icon, text);
      }
    }
    box.append(goal);
  }

  private async share(): Promise<void> {
    if (!this.lastResult) return;
    const d = fmt(this.lastResult.distance);
    await this.online.share(this.lastResult.text ?? this.f('shareText', this.lastResult.name, d), `${d} km`, this.lastResult.shot?.());
  }

  // --- Race --------------------------------------------------------------

  private joinRace(): void {
    this.leaveRace();
    this.raceState = null;
    this.paintRace();
    this.socket = this.online.race(m => this.onRace(m), code => {
      this.socket = null;
      if (this.raceState?.t !== 'result') {
        this.racing = false;
        this.raceState = null;
        if (code !== 1000 && code !== 1005) this.x.raceStatus.textContent = this.t('raceGone');
        this.hooks.ended();
      }
    });
  }

  private leaveRace(): void {
    this.socket?.close();
    this.socket = null;
    clearInterval(this.countdownTimer);
    if (this.racing) { this.racing = false; this.hooks.ended(); }
  }

  private trap(kind: Trap['kind']): void {
    this.socket?.send({ t: 'trap', kind });
    this.toast(this.t('trapSet'));
  }

  sendPos(x: number, y: number, r: number, ph: string): void {
    if (this.racing) this.socket?.send({ t: 'pos', x, y, r, ph });
  }

  raceDone(taps: number[], angle: number): void {
    if (this.racing) this.socket?.send({ t: 'done', taps, angle });
  }

  trapHit(owner: string | undefined): void {
    if (owner) this.toast(this.f('trapBy', owner));
  }

  nameOf(id: string): string { return this.players.get(id) ?? ''; }

  private onRace(m: RaceMsg): void {
    if (m.t === 'peer') { this.hooks.peer(m.id, m.x, m.y, m.r, m.ph); return; }
    this.raceState = m;
    if (m.t === 'start') {
      this.players = new Map(m.players.map(p => [p.id, p.name]));
      this.racing = true;
      clearInterval(this.countdownTimer);
      this.sheets.race.close();
      this.toast(this.t('raceLive'));
      this.hooks.start(m.traps, m.players);
      return;
    }
    if (m.t === 'result') {
      this.racing = false;
      if (m.user) void this.online.refresh();
      this.hooks.ended();
      this.socket?.close();
      this.socket = null;
      if (!this.sheets.race.open) this.sheets.race.showModal();
    }
    if (m.t === 'room') {
      clearInterval(this.countdownTimer);
      if (m.phase === 'countdown' && m.startIn !== null) {
        const at = performance.now() + m.startIn;
        this.countdownTimer = window.setInterval(() => {
          const s = Math.max(0, Math.ceil((at - performance.now()) / 1000));
          this.x.raceStatus.textContent = this.f('countdown', s);
        }, 250);
      }
    }
    this.paintRace();
  }

  private paintRace(): void {
    const m = this.raceState;
    const roster = this.x.roster;
    roster.replaceChildren();
    const result = m?.t === 'result';
    this.x.raceIntro.hidden = result;
    this.x.trapRow.hidden = !(m?.t === 'room' && m.phase === 'countdown');
    this.x.raceAgain.hidden = !result;
    this.x.raceHeading.textContent = result ? this.t('raceResult') : this.t('raceTitle');
    if (m?.t === 'room') {
      const mine = m.players.find(p => p.id === this.online.account?.id);
      (this.x.trapCrow as HTMLButtonElement).disabled = (this.x.trapVending as HTMLButtonElement).disabled = !!mine?.trap;
      if (m.phase === 'lobby') this.x.raceStatus.textContent = this.f('waiting', m.players.length, m.max);
      for (let i = 0; i < m.max; i++) {
        const p = m.players[i];
        const li = el('li', p ? '' : 'open');
        li.append(el('span', 'rank', String(i + 1).padStart(2, '0')), el('strong', '', p ? p.name : '—'));
        li.append(el('span', 'dist', p?.trap ? this.t(p.trap === 'crow' ? 'trapCrow' : 'trapVending') : ''));
        if (p?.id === this.online.account?.id) li.classList.add('mine');
        roster.append(li);
      }
    } else if (result) {
      this.x.raceStatus.textContent = '';
      for (const r of m.rows) {
        const li = el('li', r.id === this.online.account?.id ? 'mine' : '');
        li.append(el('span', 'rank', String(r.place).padStart(2, '0')), el('strong', '', r.name),
          el('span', 'dist', r.distance === null ? this.t('noFinish') : `${fmt(r.distance)} ${KM[this.lang]}`),
          el('span', 'bonus', r.bonus ? this.f('bonus', r.bonus) : ''));
        roster.append(li);
      }
    }
  }

  toast(text: string): void {
    const t = this.x.toast;
    t.textContent = text;
    t.dataset.on = 'true';
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => { t.dataset.on = 'false'; }, 2200);
  }
}
