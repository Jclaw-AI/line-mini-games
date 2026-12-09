// Traditional Chinese. The game's Chinese copy is written once, in Simplified; this turns it
// into Traditional (Taiwan wording) on the way to the screen: page text as it is inserted,
// canvas lettering as it is drawn, and anything shared out through tw(). The converter is
// only fetched when Traditional is chosen.

type Convert = (text: string) => string;
let convert: Convert | null = null;
let loading: Promise<void> | null = null;
let on = false;
let observer: MutationObserver | null = null;
let patched = false;
const cache = new Map<string, string>();
const CJK = /[㐀-鿿]/;

/** Simplified in, Traditional out while Traditional is on; anything else comes back untouched. */
export function tw(text: string): string {
  if (!on || !convert || !CJK.test(text)) return text;
  let out = cache.get(text);
  if (out === undefined) {
    out = convert(text);
    if (cache.size > 4000) cache.clear();
    cache.set(text, out);
  }
  return out;
}

/** Text in another script on purpose (the Japanese logo, the 简体中文 button, a name field) is left alone. */
const skip = (node: Node): boolean => !!(node.parentElement?.closest('[lang="ja"], [lang="zh-Hans"], input, textarea, script, style'));

function walk(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    if (!skip(root)) { const next = tw(root.nodeValue ?? ''); if (next !== root.nodeValue) root.nodeValue = next; }
    return;
  }
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = it.nextNode(); n; n = it.nextNode()) {
    if (skip(n)) continue;
    const next = tw(n.nodeValue ?? '');
    if (next !== n.nodeValue) n.nodeValue = next;
  }
}

function patchCanvas(): void {
  if (patched) return;
  patched = true;
  const proto = CanvasRenderingContext2D.prototype;
  const { fillText, strokeText, measureText } = proto;
  proto.fillText = function (text: string, ...rest: [number, number, number?]) { fillText.call(this, tw(text), ...rest); };
  proto.strokeText = function (text: string, ...rest: [number, number, number?]) { strokeText.call(this, tw(text), ...rest); };
  proto.measureText = function (text: string) { return measureText.call(this, tw(text)); };
}

export function setHant(enabled: boolean, root: HTMLElement): void {
  on = enabled;
  observer?.disconnect();
  observer = null;
  if (!enabled) return;
  const start = (): void => {
    if (!on) return;
    patchCanvas();
    walk(root);
    observer = new MutationObserver(list => {
      for (const m of list) {
        if (m.type === 'characterData') walk(m.target);
        else m.addedNodes.forEach(walk);
      }
    });
    observer.observe(root, { childList: true, characterData: true, subtree: true });
  };
  if (convert) return start();
  loading ??= import('opencc-js/cn2t').then(m => { convert = m.Converter({ from: 'cn', to: 'twp' }); }).catch(() => { loading = null; });
  void loading.then(start);
}
