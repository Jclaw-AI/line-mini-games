import './line.css';

/** True inside LINE's in-app browser. Also marks <html data-line> so CSS can lay the page out as a mini-app. */
export function markLine(): boolean {
  const inLine = /\bLine\//i.test(navigator.userAgent);
  if (inLine) document.documentElement.dataset.line = '';
  return inLine;
}
