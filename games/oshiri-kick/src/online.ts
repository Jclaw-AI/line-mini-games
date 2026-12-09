/// <reference types="vite/client" />
import { tw } from '../../../platform/client/hant';
import { Platform } from '../../../platform/client/sdk';
import type { Config, ShareMessage, SubmitError } from '../../../platform/client/sdk';
export type { Config, SubmitError };
import type { Trap } from './flight';

export interface Account {
  id: string; name: string; picture: string | null; coins: number; best: number; guest: boolean; nextCast: number;
  /** Bitmask of owned shoe ids and the pair being worn (gear.ts). */
  owned: number; wear: number;
  /** Days played in a row, whether today already counts, the JST day, and today's mission mask. */
  streak: number; playedToday: boolean; day: string; missions: number;
  /** Collection keys found so far. */
  finds: string[];
}
/** What a round earned besides its own coins. */
export interface Rewards { first: boolean; streak: number; gift: number | null; missions: number[]; finds: string[]; rows: number; extra: number }
export interface RankRow { id: string; name: string; picture: string | null; value: number; runs: number; place: number }
export type RankKind = 'distance' | 'kicks' | 'kicked';
export interface BoardRow { id: string; name: string; picture: string | null; distance: number; chains: number; start: string | null; heading: number | null; lat: number | null; lng: number | null }
export interface KickedBy { count: number; top: { id: string; name: string; distance: number; picture: string | null } | null }
export interface RunResult { distance: number; chains: number; coins: number; newBest: boolean; place: number | null; user: Account; rewards: Rewards }
export interface RacePlayer { id: string; name: string; picture: string | null; trap: Trap['kind'] | null }
export type RaceMsg =
  | { t: 'room'; room: number; phase: 'lobby' | 'countdown' | 'live' | 'done'; max: number; startIn: number | null; players: RacePlayer[] }
  | { t: 'start'; room: number; traps: Trap[]; players: RacePlayer[] }
  | { t: 'peer'; id: string; x: number; y: number; r: number; ph: string }
  | { t: 'result'; rows: { id: string; name: string; distance: number | null; place: number; bonus: number }[]; user: Account | null };

/** Talks to the platform (sign-in, friends, sharing) and to this game's own routes. */
export class Online extends Platform<Account> {
  kickedBy: KickedBy = { count: 0, top: null };

  protected override onMe(me: Record<string, unknown>): void {
    this.kickedBy = (me.kickedBy as KickedBy | undefined) ?? { count: 0, top: null };
  }

  async submit(taps: number[], angle: number, victimId: string | null, start: string, heading: number, from: { lat: number; lng: number } | null, found: { zone: string | null; sights: string[] }): Promise<RunResult | SubmitError> {
    if (!this.account) return { error: 'signed_out' };
    try {
      const r = await this.call<RunResult>('POST', '/runs', { taps, angle, victimId, start, heading, from, zone: found.zone, sights: found.sights });
      this.account = r.user;
      this.place = r.place;
      this.changed();
      return r;
    } catch (err) {
      return this.failed(err);
    }
  }

  /** Buy a pair of shoes (it goes straight on), or change into one already owned. */
  async buy(shoe: number, owned: boolean): Promise<boolean> {
    try {
      const r = await this.call<{ user: Account }>('POST', '/shop', owned ? { wear: shoe } : { shoe });
      this.account = r.user;
      this.changed();
      return true;
    } catch {
      return false;
    }
  }

  board(): Promise<{ day: string; rows: BoardRow[] }> {
    return this.call('GET', '/board');
  }

  rank(kind: RankKind, scope: 'all' | 'friends', period: 'today' | 'week'): Promise<{ rows: RankRow[]; mine: RankRow | null }> {
    return this.call('GET', `/rank?kind=${kind}&scope=${scope}&period=${period}`);
  }

  spotlight(): Promise<{ kicked: RankRow | null }> {
    return this.call('GET', '/spotlight');
  }

  /** Share a result: LINE's friend picker inside LIFF (a newspaper-style card), otherwise LINE's share page. */
  share(text: string, distance: string, shot?: string): Promise<'sent' | 'opened' | 'cancelled'> {
    text = tw(text); distance = tw(distance);
    // LINE only shows pictures served over https.
    const image = shot && location.protocol === 'https:' ? new URL(`assets/landing/${shot}.png`, document.baseURI).href : undefined;
    return this.shareToLine(text, [flex(text, distance, this.shareUrl, image)]);
  }

  /** Open the race socket. The server matches us into a public room of up to four. */
  race(onMsg: (m: RaceMsg) => void, onClose: (code: number) => void): { send: (m: object) => void; close: () => void } | null {
    const s = this.socket(m => onMsg(m as RaceMsg), onClose);
    if (!s) return null;
    s.raw.addEventListener('open', () => s.send({ t: 'join', token: s.token }));
    return {
      send: s.send,
      close: () => { s.send({ t: 'leave' }); s.raw.close(); },
    };
  }
}

/** A newspaper-style Flex bubble for the share picker. */
function flex(text: string, distance: string, url: string, image?: string): ShareMessage {
  return {
    type: 'flex',
    altText: text,
    contents: {
      type: 'bubble',
      size: 'kilo',
      styles: { header: { backgroundColor: '#ae2922' }, body: { backgroundColor: '#fff7e7' } },
      ...(image ? { hero: { type: 'image' as const, url: image, size: 'full', aspectRatio: '20:13', aspectMode: 'cover' as const } } : {}),
      header: { type: 'box', layout: 'vertical', paddingAll: '12px', contents: [
        { type: 'text', text: 'おしりキック選手権', color: '#fff7e7', weight: 'bold', size: 'sm' },
      ] },
      body: { type: 'box', layout: 'vertical', spacing: 'sm', contents: [
        { type: 'text', text: distance, weight: 'bold', size: '3xl', color: '#26201c' },
        { type: 'text', text, wrap: true, size: 'sm', color: '#5f5044' },
      ] },
      footer: { type: 'box', layout: 'vertical', contents: [
        { type: 'button', style: 'primary', color: '#26201c', height: 'sm', action: { type: 'uri', label: '蹴り返す', uri: url } },
      ] },
    },
  };
}
