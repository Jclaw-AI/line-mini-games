// Shoes, daily missions and the collection: rules shared by the game and the judges' server.
import type { Mods, Replay } from './flight.ts';

type Copy = readonly [string, string, string];

export interface Shoe {
  names: Copy;
  /** The one thing this pair does. */
  perk: Copy;
  /** Coins in the shop; null = cannot be bought (a gift). */
  price: number | null;
  mods: Mods;
  /** Multiplier on the coins a round pays. */
  coins: number;
}

const base: Mods = { shoe: 0, air: 0, aero: 0 };
/** One pair is worn per round. Index = shoe id. */
export const SHOES: readonly Shoe[] = [
  { names: ['Toilet sandals', '便所サンダル', '厕所拖鞋'], perk: ['Nothing special. They were by the door.', '特になし。玄関にあった。', '没什么特别的，门口捡的。'], price: 0, mods: base, coins: 1 },
  { names: ['School slippers', '上履き', '室内鞋'], perk: ['Kick power +5%', 'キック力 +5%', '踢力 +5%'], price: 100, mods: { ...base, shoe: 1 }, coins: 1 },
  { names: ['Spring boots', 'バネ靴', '弹簧靴'], perk: ['One more bounce, and each one higher', 'バウンドが1回増えて、高く弾む', '多弹一次，而且弹得更高'], price: 300, mods: { ...base, spring: 1 }, coins: 1 },
  { names: ['Safety boots', '安全靴', '安全靴'], perk: ['Super Kick from 80% power', 'パワー80%からスーパーキック', '力量 80% 就能超级踢'], price: 600, mods: { ...base, sweet: 1 }, coins: 1 },
  { names: ['Rocket geta', 'ロケット下駄', '火箭木屐'], perk: ['One more, lighter kick in the air', '空中でもう一発（軽め）蹴れる', '空中多补一脚（力道减半）'], price: 1200, mods: { ...base, air: 1 }, coins: 1 },
  { names: ['Golden slippers', '黄金のスリッパ', '黄金拖鞋'], perk: ['Coins ×1.5', 'コイン1.5倍', '金币 1.5 倍'], price: 2500, mods: base, coins: 1.5 },
  { names: ['Perfect-attendance sandals', '皆勤賞のわらじ', '全勤草鞋'], perk: ['Kick power +5%, coins ×1.2. Yours after 7 days in a row.', 'キック力+5%、コイン1.2倍。7日連続で遊ぶともらえる。', '踢力 +5%，金币 1.2 倍。连续玩 7 天赠送。'], price: null, mods: { ...base, shoe: 1 }, coins: 1.2 },
  { names: ['Iron geta', '鉄下駄', '铁木屐'], perk: ['Kick power +10%. Heavy, and worth it.', 'キック力 +10%。重いが、効く。', '踢力 +10%。很重，但值得。'], price: 900, mods: { ...base, shoe: 2 }, coins: 1 },
  { names: ['Tengu geta', '天狗の一本歯', '天狗单齿木屐'], perk: ['One more bounce and one more kick in the air', 'バウンドも空中キックも1回ずつ増える', '弹跳和空中补踢各多一次'], price: 4000, mods: { ...base, spring: 1, air: 1 }, coins: 1 },
  { names: ['Legendary sneakers', '伝説のスニーカー', '传说运动鞋'], perk: ['Kick power +10%, Super Kick from 80%, coins ×1.3', 'キック力+10%、80%からスーパーキック、コイン1.3倍', '踢力 +10%，80% 就能超级踢，金币 1.3 倍'], price: 8000, mods: { ...base, shoe: 2, sweet: 1 }, coins: 1.3 },
];
export const STREAK_SHOE = 6;

/** What a pair does, as numbers for the shop: kick power in %, bounces and air kicks per flight, coin rate. */
/** Timed bounces a flight allows in plain shoes: flight.ts MAX_SPRINGS (a test keeps the two equal). */
export const BASE_BOUNCES = 5;
export interface ShoeStats { power: number; bounces: number; air: number; superFrom: number; coins: number }
export function stats(id: number): ShoeStats {
  const s = shoe(id);
  return { power: 100 + 5 * s.mods.shoe, bounces: BASE_BOUNCES + (s.mods.spring ?? 0), air: 1 + s.mods.air, superFrom: s.mods.sweet ? 80 : 90, coins: s.coins };
}
/** Shop order: cheapest first, gifts last. */
export const SHOP_ORDER: readonly number[] = SHOES.map((_, i) => i).sort((a, b) => (SHOES[a].price ?? Infinity) - (SHOES[b].price ?? Infinity) || a - b);

export function shoe(id: number): Shoe {
  return SHOES[Number.isInteger(id) && id >= 0 && id < SHOES.length ? id : 0];
}
export const owns = (owned: number, id: number) => (owned & (1 << id)) !== 0;

/** The cheapest pair not yet owned: what the result page counts down to. */
export function nextShoe(owned: number): number | null {
  let best: number | null = null;
  SHOES.forEach((s, i) => {
    if (s.price === null || owns(owned, i)) return;
    if (best === null || s.price < SHOES[best].price!) best = i;
  });
  return best;
}

// --- Daily missions ----------------------------------------------------

export interface Mission { names: Copy; done: (r: Replay) => boolean }
/** Three groups; each day draws one from each, the same three for everyone. */
const GROUPS: readonly (readonly Mission[])[] = [
  [
    { names: ['Fly 40 km', '40km 飛ばす', '踢飞 40 公里'], done: r => r.distance >= 40 },
    { names: ['Fly 80 km', '80km 飛ばす', '踢飞 80 公里'], done: r => r.distance >= 80 },
    { names: ['Fly 120 km', '120km 飛ばす', '踢飞 120 公里'], done: r => r.distance >= 120 },
  ],
  [
    { names: ['Bounce twice in one kick', '1回のキックで2バウンド', '一脚弹两次'], done: r => r.springs >= 2 },
    { names: ['Bounce four times in one kick', '1回のキックで4バウンド', '一脚弹四次'], done: r => r.springs >= 4 },
    { names: ['Knock into two people', '通行人に2回ぶつける', '撞到两个路人'], done: r => r.chains >= 2 },
    { names: ['Make a perfect bounce', 'ナイスバウンドを決める', '打出一次完美弹跳'], done: r => r.perfects >= 1 },
  ],
  [
    { names: ['Land a Super Kick', 'スーパーキックを決める', '踢出一次超级踢'], done: r => r.superKick },
    { names: ['Pass under a torii gate', '鳥居をくぐる', '穿过一座鸟居'], done: r => r.bonus >= 1 },
    { names: ['Hit the rear with a follow-up', '追いキックでおしり直撃', '补踢正中屁股'], done: r => r.best === 'butt' || r.best === 'godlike' },
    { names: ['Follow up right at the top', '最高点でジャスト追いキック', '最高点完美补踢'], done: r => r.best === 'just' || r.best === 'godlike' },
  ],
];
export const MISSION_COINS = 30;
export const MISSION_SWEEP = 100;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h;
}

/** Today's three missions for a JST day like '2026-11-29'. */
export function missionsFor(day: string): Mission[] {
  return GROUPS.map((group, i) => group[hash(`${day}/${i}`) % group.length]);
}

// --- Collection --------------------------------------------------------

export const FIND_ZONES = ['paddy', 'river', 'houses', 'forest', 'factory', 'coast'] as const;
export const FIND_SIGHTS = ['crow', 'plane', 'ufo', 'kite', 'deer', 'tako', 'shachi', 'gull', 'climber'] as const;
export const FIND_TOTAL = FIND_ZONES.length * 6 + FIND_SIGHTS.length;
export const FIND_COINS = 10;
export const ROW_COINS = 100;
export const landKey = (zone: string, cast: number) => `L:${zone}:${cast}`;
export const sightKey = (kind: string) => `S:${kind}`;

/** The collection keys a round may claim: the landing for the server's cast, and the sights met. */
export function claims(zone: unknown, sights: unknown, cast: number): string[] {
  const out: string[] = [];
  if (typeof zone === 'string' && (FIND_ZONES as readonly string[]).includes(zone)) out.push(landKey(zone, cast));
  if (Array.isArray(sights)) for (const s of sights.slice(0, FIND_SIGHTS.length)) {
    if (typeof s === 'string' && (FIND_SIGHTS as readonly string[]).includes(s) && !out.includes(sightKey(s))) out.push(sightKey(s));
  }
  return out;
}
