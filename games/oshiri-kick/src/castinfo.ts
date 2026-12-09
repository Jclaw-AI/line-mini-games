// The six passers-by: comic names (puns in Japanese) and the body that changes how they fly.
import type { Names } from './geo';
import { CAST_STATS } from './flight';

export const CAST_NAMES: readonly Names[] = [
  ['Overtime Sugio', '残業 しすぎ夫', '加班过度男'],
  ['Menda Nobiru', '麺田 のびる', '面田伸'],
  ['Dosukoi Taro', 'どすこい 太郎', '嘿咻太郎'],
  ['Grandpa Koshi-Itazo', '腰いた蔵 じいちゃん', '腰疼藏爷爷'],
  ['Yoroshiku Ro', '夜露死苦 郎', '夜露死苦郎'],
  ['Tsundoku Yamazumi', '積読 山積', '囤书山积'],
];

/** Who they are, in one line: what they do. */
export const CAST_ROLES: readonly Names[] = [
  ['salaryman, 3rd all-nighter', '終電を三日逃した会社員', '连续三天错过末班车的社畜'],
  ['ramen shop owner', 'ラーメン屋の大将', '拉面店老板'],
  ['sumo apprentice', '見習い力士', '相扑学徒'],
  ['retired, walks daily', '散歩が日課の隠居', '每天散步的退休大爷'],
  ['delinquent, polite inside', '根は礼儀正しい不良', '内心有礼貌的不良少年'],
  ['bookworm, mid-chapter', '読みかけの読書家', '正读到一半的书虫'],
];

/** "Flies like": 1-5 stars from how light the body is. */
export function flyStars(cast: number): number {
  const w = CAST_STATS[cast % CAST_STATS.length].weight;
  return Math.max(1, Math.min(5, Math.round(5 - (w - 45) / 22)));
}

export function statLine(cast: number, lang: number): string {
  const s = CAST_STATS[cast % CAST_STATS.length];
  const stars = '★'.repeat(flyStars(cast)) + '☆'.repeat(5 - flyStars(cast));
  return [`${s.height} cm · ${s.weight} kg · flies ${stars}`, `${s.height}cm・${s.weight}kg・飛びやすさ${stars}`, `${s.height}厘米 · ${s.weight}公斤 · 好飞度${stars}`][lang] ?? '';
}
