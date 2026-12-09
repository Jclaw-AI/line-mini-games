// Loads the web fonts behind type.css for the page's language, and again whenever <html lang>
// changes, so a page fetches one script's fonts, not all three. Imported by lang.ts, which every
// page uses; nothing else needs to call it.
import './type.css';

type Script = 'ja' | 'sc' | 'tc';
const sheets: Record<Script, () => Promise<unknown>> = {
  ja: () => import('./fonts/ja.css'),
  sc: () => import('./fonts/sc.css'),
  tc: () => import('./fonts/tc.css'),
};
const loaded = new Set<Script>();

/** Which sheet a language needs: Japanese and English share one. */
export const scriptFor = (lang: string): Script =>
  lang.startsWith('zh-Hant') ? 'tc' : lang.startsWith('zh') ? 'sc' : 'ja';

/** Fetch the fonts for `lang` (default: the page's) once. */
export function loadType(lang = document.documentElement.lang): void {
  const script = scriptFor(lang);
  if (loaded.has(script)) return;
  loaded.add(script);
  sheets[script]().catch(() => loaded.delete(script)); // offline: the fallback stack still reads fine
}

if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
  loadType();
  new MutationObserver(() => loadType()).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
}
