// One sound setting for the whole site: turned off in one game, it is off in every game and on the
// next visit. Each game's own audio follows it.
const KEY = 'minigames.sound';
const listeners = new Set<(on: boolean) => void>();

function read(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    if (v !== null) return v !== 'off';
    // oshiri-kick kept its own setting before there was a shared one.
    return localStorage.getItem('oshiri.desk.muted') !== '1';
  } catch { return true; }
}
let on = read();

/** Whether sound is on. */
export function soundOn(): boolean { return on; }

/** Turn sound on or off everywhere. */
export function setSoundOn(value: boolean): void {
  if (value === on) return;
  on = value;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* still applies to this page */ }
  for (const fn of listeners) fn(on);
}

/** Follow the setting; returns a function that stops following. */
export function onSound(fn: (on: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Another tab or game page changed it.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', e => {
    if (e.key !== KEY) return;
    const next = read();
    if (next !== on) { on = next; for (const fn of listeners) fn(on); }
  });
}

const LABEL = { on: ['Sound on', 'サウンドオン', '声音开', '聲音開'], off: ['Sound off', 'サウンドオフ', '声音关', '聲音關'] } as const;
const ICON_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/></svg>';

/**
 * A button that shows and flips the shared setting, with a speaker icon. `lang` is the copy index
 * (0 en, 1 ja, 2 zh-Hans, 3 zh-Hant). It keeps itself up to date while it is in the page.
 */
export function soundButton(className: string, lang: () => number, onToggle?: (on: boolean) => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  const paint = () => {
    b.innerHTML = on ? ICON_ON : ICON_OFF;
    b.setAttribute('aria-pressed', String(on));
    const i = Math.min(3, Math.max(0, lang()));
    b.setAttribute('aria-label', (on ? LABEL.on : LABEL.off)[i]);
    b.title = (on ? LABEL.on : LABEL.off)[i];
  };
  b.addEventListener('click', () => { setSoundOn(!on); onToggle?.(on); });
  const stop = onSound(() => { if (!b.isConnected) return stop(); paint(); });
  paint();
  return b;
}
