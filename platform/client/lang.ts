// One language choice for the whole site: the home page and every game read and write it here.
// Copy is written in three languages (English, Japanese, Simplified Chinese); Traditional
// Chinese is the Chinese copy converted on screen (hant.ts).
import { setHant } from './hant';
import './type';

export const LOCALES = ['en', 'ja', 'zh-Hans', 'zh-Hant'] as const;
/** What the language button shows for each. */
export const LOCALE_LABELS = ['EN', '日本語', '简体', '繁體'] as const;
export type Copy = readonly [en: string, ja: string, zh: string];

const KEY = 'minigames.language';
/** The first game's own key, from before the choice was shared. */
const LEGACY = 'oshiri.desk.language';

function saved(): number {
  try { return LOCALES.indexOf((localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY) ?? '') as typeof LOCALES[number]); } catch { return -1; }
}

/** Index into LOCALES: the remembered choice, otherwise the device's language. */
export function locale(): number {
  const s = saved();
  if (s >= 0) return s;
  const nav = navigator.language.toLowerCase();
  return nav.startsWith('ja') ? 1 : /^zh-(tw|hk|mo|hant)/.test(nav) ? 3 : nav.startsWith('zh') ? 2 : 0;
}

/** Index into a Copy triple (Traditional Chinese reads the Chinese entry). */
export const lang = (): 0 | 1 | 2 => Math.min(locale(), 2) as 0 | 1 | 2;
export const t = (copy: Copy): string => copy[lang()];

/** Remember a choice for every page on the site. */
export function setLocale(index: number): void {
  const value = LOCALES[((index % LOCALES.length) + LOCALES.length) % LOCALES.length];
  try { localStorage.setItem(KEY, value); localStorage.setItem(LEGACY, value); } catch { /* optional */ }
}

/** Call after painting text: sets <html lang> and switches Traditional conversion on or off for `root`. */
export function applyLocale(root: HTMLElement = document.body): void {
  const index = locale();
  document.documentElement.lang = LOCALES[index];
  setHant(index === 3, root);
}
