// The display face for canvas lettering: the same stack as the page's --mg-display
// (platform/client/type.css), which already switches with <html lang> so Chinese gets
// Chinese glyphs. The canvas redraws every frame, so it picks up the web font once it lands.
const FALLBACK = '"Arial Black", system-ui, sans-serif';
export const display = (): string => {
  if (typeof document === 'undefined') return FALLBACK;
  return getComputedStyle(document.documentElement).getPropertyValue('--mg-display').trim() || FALLBACK;
};
