import './desk.css';
import { locale as siteLocale, setLocale } from '../../../platform/client/lang';
import { setHant } from '../../../platform/client/hant';
import { onSound, setSoundOn, soundButton, soundOn } from '../../../platform/client/sound';
import type { Flight, Phase } from './flight';
import { roundCoins } from './flight';
import { CAST_NAMES } from './castinfo';
import type { Names } from './geo';

/** Where this round kicks off and which way it flies, plus where it came down once known. */
export interface Trip {
  start: Names;
  heading: Names;
  /** Landmark nearest the landing spot and its distance in km. */
  /** Where the flight came down, in words (see whereIs). */
  where?: Names;
  /** Prefecture and town from the GSI reverse geocoder, or 'sea'. */
  area?: { pref: Names; town: string } | 'sea';
  /** Relay progress, shown in place of the edition number and on the title venue line. */
  badge?: Names;
}

type Actions = { tap: () => void; home: () => void; sound: (enabled: boolean) => void; language?: (lang: number) => void; screen?: (screen: 'title' | 'game' | 'result') => void };
const LOCALES = ['en', 'ja', 'zh-Hans'] as const;
const COPY = {
  brand: ['Oshiri Kick', 'おしりキック選手権', '踢屁股锦标赛'],
  series: ['Kick, fly, land somewhere real', '蹴って飛ばす ご当地飛距離バトル', '一脚踢飞，落在真实的地方'],
  language: ['Language', '言語', '语言'],
  sound: ['Sound', 'サウンド', '音效'],
  soundOn: ['Sound on', '音あり', '音效开'],
  soundOff: ['Sound off', '音なし', '音效关'],
  allGames: ['‹ Games', '‹ 一覧', '‹ 列表'],
  quit: ['Back to the front page', 'タイトルへ戻る', '返回首页'],
  issue: ['Daily', '日刊', '日刊'],
  edition: ['Distances in real kilometres', '距離はすべて実寸km', '距离全是真实公里'],
  intro: ['Kick a passer-by glued to their phone from a real spot in Japan. Hold to charge, slide to aim, let go, then kick again in mid-air. Where they land is a real place.', '日本の実在の場所から、スマホに夢中な通行人を一発。押して溜めて、スライドで狙って、離して蹴る。空中でもう一発。着地するのは本当にある場所です。', '从日本真实的地点，把低头看手机的路人一脚踢飞。按住蓄力、滑动瞄准、松手开踢，空中还能再补一脚。落地点是真实存在的地方。'],
  start: ['Start', 'スタート', '开始'],
  space: ['Space', 'スペース', '空格'],
  spaceHint: ['to start · tap to play', 'で開始・タップでも操作', '键开始，也可轻触操作'],
  venueLabel: ['Kick-off point', '出発地点', '出发地点'],
  canvasLabel: ['Oshiri Kick arcade illustration', 'おしりキックのイラスト', '翘臀飞踢游戏画面'],
  gameCanvas: ['Kick and flight view', 'キックと飛行の画面', '踢击与飞行画面'],
  canvasFallback: ['The illustrated playfield requires canvas support. Timing controls are below the playfield.', 'プレイ画面には Canvas 対応が必要です。タイミング操作は画面の下にあります。', '游戏画面需要支持 Canvas。计时操作位于游戏画面下方。'],
  how: ['How to play', '遊び方', '玩法指南'],
  manual: ['One finger. Five things to know.', '指一本。覚えるのは5つだけ。', '一根手指，记住五件事。'],
  angle: ['Angle', '角度', '角度'],
  power: ['Power', 'パワー', '力量'],
  follow: ['Follow-up', '追いキック', '补踢'],
  angleCard: ['Hold to charge', '長押しで溜める', '按住蓄力'],
  powerCard: ['Let go to kick', '離して蹴る', '松手开踢'],
  followCard: ['Tap again in the air', '空中でもう一発', '空中再补一脚'],
  angleGuide: ['Press anywhere and keep holding: the bar fills. Slide your finger up or down to change the angle.', '画面のどこでも長押し。バーが溜まる。指を上下にずらすと角度が変わる。', '按住画面任意位置，力量条会涨；手指上下滑动可以改角度。'],
  powerGuide: ['Let go when the bar is in the red. Above 90% at 35–50° it is a Super Kick. Hold too long and the leg cramps.', 'バーが赤に入ったら指を離す。90％超え・35〜50°でスーパーキック。溜めすぎると足がつる。', '力量条进红区就松手。90% 以上、35–50° 是超级踢；按太久脚会抽筋。'],
  bounceCard: ['Tap just before landing', '着地の直前にタップ', '落地前一瞬再点'],
  bounceGuide: ['They bounce instead of landing, up to five times. The closer to the ground, the higher.', '着地せずに弾む。最大5回。地面ぎりぎりほど高く弾む。', '不落地而是弹起来，最多五次；越贴近地面弹得越高。'],
  shoeCard: ['Coins buy shoes', 'コインで靴を買う', '金币换鞋'],
  shoeGuide: ['Distance, daily missions and the collection pay coins. Each pair kicks differently.', '飛距離・今日のお題・図鑑でコインが貯まる。靴ごとに蹴り味が変わる。', '飞行距离、每日任务和图鉴都给金币；每双鞋踢法不同。'],
  tagline: ['One kick. How far across Japan?', '一発蹴って、日本のどこまで飛ぶ？', '一脚下去，能飞到日本哪里？'],
  followGuide: ['When the shrinking ring meets the red one, tap. Right on the rear flies farthest.', '縮む輪が赤い輪に重なったらタップ。おしり直撃がいちばん伸びる。', '收缩的圈和红圈重合时点一下，正中屁股飞得最远。'],
  stageLabel: ['Kick stages', 'キックの手順', '踢击阶段'],
  aim: ['Aim and charge', '狙って溜める', '瞄准蓄力'],
  charge: ['Charging', '溜めてる', '蓄力中'],
  airborne: ['Watch the rings', '輪をよく見よう', '观察圆环'],
  boosted: ['Bounce on landing', '着地でバウンド', '落地还能弹'],
  bounce: ['Bounce', 'バウンド', '弹跳'],
  landing: ['Coming in to land', 'まもなく着地', '即将落地'],
  landed: ['That’s a landing!', '着地成功！', '成功落地！'],
  pressAngle: ['Press and hold to charge, slide up or down to aim, let go to kick.', '押して溜める・上下にスライドで角度・離して蹴る。', '按住蓄力，上下滑动调角度，松手开踢。'],
  pressAngleMouse: ['Point to aim, hold the button to charge, release to kick.', 'マウスで狙って、押したまま溜めて、離して蹴る。', '鼠标指向瞄准，按住蓄力，松开开踢。'],
  pressPowerMouse: ['Release above 90% for a Super Kick. Keep pointing to adjust.', '90％超えで離すとスーパーキック。マウスで角度も調整。', '超过 90% 时松开是超级踢，移动鼠标还能调角度。'],
  pressPower: ['Let go at the peak. Hold too long and the leg cramps, then they turn round.', '一番溜まった瞬間に離す。溜めすぎると足がつって、相手に気づかれる。', '蓄满的瞬间松手。蓄太久会抽筋，还会被对方发现。'],
  pressFollow: ['Tap or press Space when the rings meet.', '輪が重なったらタップ、またはスペース。', '圆环重合时轻触或按空格。'],
  watch: ['Tap just before touching down to bounce.', '着地の直前にタップすると弾む。', '落地前一瞬点一下，就能弹起来。'],
  settling: ['No input needed. The distance is settling.', '操作は不要。飛距離を計測中。', '无需操作，正在测量距离。'],
  tally: ['The sports desk is tallying your score.', '号外に載せる記録を集計中。', '体育编辑部正在统计成绩。'],
  lockAngle: ['Start charging', '溜め開始', '开始蓄力'],
  kick: ['Kick!', 'キック！', '踢出！'],
  hold: ['Stand by', '集計を待つ', '请稍候'],
  current: ['Current', '現在', '当前'],
  best: ['Best', '最高記録', '最佳'],
  extra: ['Sports extra', 'スポーツ号外', '体育号外'],
  fieldReport: ['Flight report', '飛行速報', '飞行快报'],
  record: ['New personal best', '自己ベスト更新', '刷新个人纪录'],
  meters: ['km', 'km', '公里'],
  gameDistance: ['Kicked from', '出発', '出发'],
  realDistance: ['Landed in', '着地点', '落地点'],
  sea: ['In the sea', '海の上', '海上'],
  locating: ['Checking the map…', '地図で確認中…', '正在查地图…'],
  chains: ['Chain hits', '連鎖ヒット', '连锁命中'],
  coins: ['Coins earned', '獲得コイン', '获得金币'],
  replay: ['Play again', 'もう一度', '再玩一次'],
  menu: ['Title menu', 'タイトルへ', '返回标题'],
  privacy: ['Privacy policy', 'プライバシーポリシー', '隐私政策'],
  terms: ['Terms of use', '利用規約', '使用条款'],
  footer: ['Map tiles and place names: GSI Japan', '地図・地名：国土地理院', '地图与地名：日本国土地理院'],
  footerRight: ['Distances are straight-line', '距離は直線距離', '距离按直线计算'],
} as const;

type CopyKey = keyof typeof COPY;
const FINE_POINTER = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
const decimal = LOCALES.map(locale => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const integer = LOCALES.map(locale => new Intl.NumberFormat(locale));

function text(node: HTMLElement, value: string): void {
  if (node.textContent !== value) node.textContent = value;
}

export class Desk {
  readonly canvas: HTMLCanvasElement;
  private language: 0 | 1 | 2 = 0;
  /** Chinese shown in Traditional characters: the same copy as index 2, converted on screen (hant.ts). */
  private hant = false;
  private silent = false;
  private readonly root: HTMLElement;
  private readonly refs: Record<string, HTMLElement>;
  private readonly languageButtons: HTMLButtonElement[];
  private readonly soundButton: HTMLButtonElement;
  private readonly hud: HTMLElement;
  private readonly results: HTMLElement;
  private readonly start: HTMLButtonElement;
  private readonly action: HTMLButtonElement;
  private readonly steps: HTMLElement[];
  private readonly gauges: HTMLElement[];
  private readonly angleMeter: HTMLMeterElement;
  private readonly powerMeter: HTMLMeterElement;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private screen: 'title' | 'game' | 'result' = 'title';
  private lastCue = '';
  private snapshot?: [Flight, number, boolean];
  private coinStart = 0;
  private resultRecord = false;

  /** The judges' coin total for this round, once known; it includes bonuses the card can't work out. */
  coinOverride: number | null = null;

  trip: Trip | null = null;

  setTrip(trip: Trip): void {
    this.trip = trip;
    this.paintVenue();
  }

  private paintVenue(): void {
    if (!this.trip) return;
    const l = this.language;
    const base = [`${this.trip.start[l]} · heading ${this.trip.heading[l].toLowerCase()}`, `${this.trip.start[l]}・${this.trip.heading[l]}へ`, `${this.trip.start[l]} · 向${this.trip.heading[l]}`][l];
    text(this.refs.venue, this.trip.badge ? `${base} — ${this.trip.badge[l]}` : base);
  }
  /** A real player's name to use as the passer-by in the headline, instead of a stock character. */
  victimName: string | null = null;

  get lang(): number { return this.language; }
  get muted(): boolean { return this.silent; }
  private readonly onScreen?: (screen: 'title' | 'game' | 'result') => void;

  constructor(actions: Actions) {
    this.onScreen = actions.screen;
    const template = document.querySelector<HTMLTemplateElement>('#desk-template')!;
    const host = document.querySelector<HTMLElement>('#game-container')!;
    this.root = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
    this.refs = Object.fromEntries(Array.from(this.root.querySelectorAll<HTMLElement>('[data-ref]'), el => [el.dataset.ref!, el]));
    this.canvas = this.refs.canvas as HTMLCanvasElement;
    this.languageButtons = Array.from(this.root.querySelectorAll('[data-lang]'));
    this.soundButton = this.root.querySelector('[data-sound]')!;
    this.hud = this.root.querySelector('.game-hud')!;
    this.results = this.root.querySelector('.results')!;
    this.start = this.root.querySelector('.start-controls button')!;
    this.action = this.refs.action as HTMLButtonElement;
    this.steps = Array.from(this.root.querySelectorAll('[data-step]'));
    this.gauges = Array.from(this.root.querySelectorAll('[data-gauge]'));
    this.angleMeter = this.refs.angleMeter as HTMLMeterElement;
    this.powerMeter = this.refs.powerMeter as HTMLMeterElement;
    // The language is one choice for the whole site (platform/client/lang).
    const chosen = siteLocale();
    this.language = Math.min(chosen, 2) as 0 | 1 | 2;
    this.hant = chosen === 3;
    // One sound setting for the whole site (platform/client/sound); it started as this game's own.
    this.silent = !soundOn();
    this.languageButtons.forEach((button, index) => button.addEventListener('click', () => {
      this.hant = index === 3;
      this.language = Math.min(index, 2) as 0 | 1 | 2;
      setLocale(index);
      this.localize();
      actions.language?.(this.language);
      if (this.snapshot) this.update(...this.snapshot);
    }));
    // Phones show one language button that cycles EN → 日本語 → 简体 → 繁體.
    const cycle = this.root.querySelector<HTMLButtonElement>('[data-lang-cycle]');
    cycle?.addEventListener('click', () => this.languageButtons[((this.hant ? 3 : this.language) + 1) % this.languageButtons.length].click());
    this.soundButton.addEventListener('click', () => setSoundOn(this.silent));
    onSound(on => {
      this.silent = !on;
      this.paintSound();
      actions.sound(on);
    });
    // During a kick the masthead is hidden: leave and sound sit in the corner of the playfield.
    this.refs.playTools.append(soundButton('play-tool', () => this.hant ? 3 : this.language));
    this.root.querySelector('[data-quit]')!.addEventListener('click', () => actions.home());
    this.root.querySelectorAll('button[data-tap]').forEach(button => button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') !== 'true') actions.tap();
    }));
    this.root.querySelector('[data-home]')!.addEventListener('click', () => actions.home());
    host.replaceChildren(this.root);
    this.localize();
  }

  private copy(key: CopyKey): string { return COPY[key][this.language]; }

  private localize(): void {
    document.documentElement.lang = this.hant ? 'zh-Hant' : LOCALES[this.language];
    this.root.querySelectorAll<HTMLAnchorElement>('[data-legal]').forEach(link => {
      link.href = `/${link.dataset.legal}/?lang=${document.documentElement.lang}`;
    });
    setHant(this.hant, this.root);
    this.root.querySelectorAll<HTMLElement>('[data-copy]').forEach(el => text(el, this.copy(el.dataset.copy as CopyKey)));
    this.root.querySelectorAll<HTMLElement>('[data-label]').forEach(el => el.setAttribute('aria-label', this.copy(el.dataset.label as CopyKey)));
    this.canvas.setAttribute('aria-label', this.copy(this.screen === 'game' ? 'gameCanvas' : 'canvasLabel'));
    this.languageButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === (this.hant ? 3 : this.language))));
    const cycle = this.root.querySelector<HTMLElement>('[data-lang-cycle]');
    if (cycle) { cycle.textContent = this.hant ? '繁體' : ['EN', '日本語', '简体'][this.language]; cycle.setAttribute('aria-label', this.copy('language')); }
    this.paintSound();
    this.paintVenue();
    // The edition is today's date in Japan, like a real daily.
    const today = new Date(Date.now() + 9 * 3600_000);
    const m = today.getUTCMonth() + 1, d = today.getUTCDate();
    text(this.refs.issueDate, [`${m}/${d}`, `${m}月${d}日号`, `${m}月${d}日`][this.language]);
    this.lastCue = '';
  }

  private paintSound(): void {
    this.soundButton.setAttribute('aria-label', this.copy('sound'));
    this.soundButton.setAttribute('aria-pressed', String(!this.silent));
    text(this.refs.soundText, this.copy(this.silent ? 'soundOff' : 'soundOn'));
  }

  private distance(value: number): string {
    return `${decimal[this.language].format(Math.max(0, value))} ${this.copy('meters')}`;
  }

  update(f: Flight, best: number, newBest: boolean): void {
    if (this.root.dataset.phase !== f.phase) this.root.dataset.phase = f.phase;
    if (!this.snapshot) this.snapshot = [f, best, newBest];
    else { this.snapshot[0] = f; this.snapshot[1] = best; this.snapshot[2] = newBest; }
    const screen = f.phase === 'title' ? 'title' : f.phase === 'result' ? 'result' : 'game';
    const changed = this.screen !== screen;
    if (changed) {
      this.screen = screen;
      this.root.dataset.screen = screen;
      this.onScreen?.(screen);
      this.hud.hidden = screen !== 'game';
      this.results.hidden = screen !== 'result';
      this.canvas.setAttribute('aria-label', this.copy(screen === 'game' ? 'gameCanvas' : 'canvasLabel'));
      this.lastCue = '';
      if (screen === 'result') {
        this.coinStart = f.time;
        this.resultRecord = false;
      }
    }
    if (screen === 'game') this.paintGame(f, best);
    if (screen === 'result') {
      this.resultRecord ||= newBest;
      this.paintResult(f, this.resultRecord);
    }
    if (changed) {
      const focus = screen === 'title' ? this.start : screen === 'game' ? this.action : this.refs.headline;
      // The action remains focusable during the non-interactive landing phases.
      focus.focus({ preventScroll: screen !== 'result' });
    }
  }

  private paintGame(f: Flight, best: number): void {
    const cue = f.phase === 'flight' && f.followed ? 'boosted' : f.phase;
    if (this.lastCue !== cue) {
      this.lastCue = cue;
      const cues: Record<Exclude<Phase, 'title' | 'result'> | 'boosted', [CopyKey, CopyKey, CopyKey]> = {
        angle: ['aim', 'pressAngle', 'lockAngle'], power: ['charge', 'pressPower', 'kick'],
        flight: ['airborne', 'pressFollow', 'follow'], boosted: ['boosted', 'watch', 'bounce'],
        skid: ['landing', 'settling', 'hold'], dizzy: ['landed', 'tally', 'hold'],
      };
      const [title, hint, label] = cues[cue as keyof typeof cues];
      text(this.refs.phaseTitle, this.copy(title));
      // Mouse players get mouse wording; touch keeps the swipe wording.
      const mouse = FINE_POINTER && (hint === 'pressAngle' || hint === 'pressPower');
      text(this.refs.phaseHint, this.copy(mouse ? (hint === 'pressAngle' ? 'pressAngleMouse' : 'pressPowerMouse') : hint));
      text(this.refs.actionText, this.copy(label));
      const stage = cue === 'angle' ? 0 : cue === 'power' ? 1 : 2;
      const complete = cue === 'skid' || cue === 'dizzy';
      this.action.setAttribute('aria-disabled', String(complete));
      this.steps.forEach((step, i) => {
        step.dataset.done = String(i < stage || complete);
        if (i === stage && !complete) step.setAttribute('aria-current', 'step');
        else step.removeAttribute('aria-current');
      });
      this.gauges.forEach((gauge, i) => gauge.dataset.active = String(i === stage));
    }
    const angle = Math.round(Math.max(15, Math.min(75, f.angle)) * 10) / 10;
    const power = Math.round(100 * Math.max(0, Math.min(1, f.power)));
    if (this.angleMeter.value !== angle) {
      this.angleMeter.value = angle;
      this.gauges[0].style.setProperty('--value', `${(angle - 15) / 60 * 100}%`);
    }
    if (this.powerMeter.value !== power) {
      this.powerMeter.value = power;
      this.gauges[1].style.setProperty('--value', `${power}%`);
    }
    text(this.refs.angleText, `${angle.toFixed(1)}°`);
    text(this.refs.powerText, `${power}%`);
    text(this.refs.current, this.distance(f.x / 100));
    text(this.refs.best, this.distance(best));
  }

  private paintResult(f: Flight, newBest: boolean): void {
    const lang = this.language;
    const person = this.victimName ?? CAST_NAMES[f.cast % CAST_NAMES.length][lang];
    const trip = this.trip;
    const start = trip ? trip.start[lang] : '';
    const where = trip?.where;
    const spot = where?.[lang] ?? '';
    const headline = trip?.area === 'sea'
      ? [`${person} splashes into the sea!`, `${person}、海にドボン！`, `${person}扑通掉进海里！`][lang]
      : f.x < 50 || !where
        ? [`${person} barely leaves ${start}`, `${person}、${start}からほぼ動かず`, `${person}几乎没离开${start}`][lang]
        : [`${person} lands ${spot}!`, `${person}、${spot}に着地！`, `${person}落在${spot}！`][lang];
    const area = !trip?.area ? this.copy('locating') : trip.area === 'sea' ? this.copy('sea') : `${trip.area.pref[lang]} ${trip.area.town}`;
    const round = String(f.round + 1).padStart(2, '0');
    const score = Math.max(0, f.x / 100);
    const coinTotal = this.coinOverride ?? roundCoins({ distance: score, chains: f.chains, superKick: f.superKick, best: f.topHit, bonus: f.bonus, godAngle: f.godAngle });
    const progress = this.reducedMotion.matches ? 1 : Math.min(1, Math.max(0, f.time - this.coinStart) / 0.8);
    text(this.refs.headline, headline);
    text(this.refs.round, trip?.badge ? trip.badge[lang] : [`Cast No. ${round}`, `出場者 No. ${round}`, `选手 No. ${round}`][lang]);
    text(this.refs.score, decimal[lang].format(score));
    // The big number already shows the distance; this cell says where the kick started.
    text(this.refs.gameDistance, trip ? [`${trip.start[0]}, ${trip.heading[0].toLowerCase()}`, `${trip.start[1]}・${trip.heading[1]}へ`, `${trip.start[2]} · 向${trip.heading[2]}`][lang] : this.distance(score));
    text(this.refs.realDistance, area);
    text(this.refs.chains, integer[lang].format(f.chains));
    text(this.refs.coins, integer[lang].format(Math.floor(coinTotal * (1 - (1 - progress) ** 3))));
    text(this.refs.coinTotal, integer[lang].format(coinTotal));
    this.refs.record.hidden = !newBest;
  }
}
