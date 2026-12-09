import type { GameModule } from './game.ts';
import { SERVICE_NAMES, OPERATOR } from '../brand.ts';

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** The front page: every game on this server, one tap away. */
export function lobby(games: readonly GameModule[]): string {
  const cards = games.map(g => `<a class="card" href="./${esc(g.id)}/">
      <strong lang="ja">${esc(g.title[1])}</strong><span>${esc(g.title[0])}</span>
      <p lang="ja">${esc(g.blurb[1])}</p></a>`).join('\n');
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f5eddb"><title>${SERVICE_NAMES[1]}</title>
<style>
  :root { --paper: #f5eddb; --stock: #fff7e7; --ink: #26201c; --soft: #5f5044; --red: #ae2922; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--paper); color: var(--ink); font: 15px/1.5 system-ui, -apple-system, "Hiragino Sans", sans-serif; }
  main { max-width: 560px; margin: 0 auto; padding: 28px 16px calc(28px + env(safe-area-inset-bottom, 0px)); }
  h1 { margin: 0 0 4px; font-size: 26px; letter-spacing: .02em; }
  h1 + p { margin: 0 0 20px; color: var(--soft); font-size: 13px; }
  .card { display: block; margin-bottom: 12px; padding: 14px 16px; border: 2px solid var(--ink); background: var(--stock); color: inherit; text-decoration: none; box-shadow: 4px 4px 0 var(--ink); }
  .card:active { transform: translate(2px, 2px); box-shadow: 2px 2px 0 var(--ink); }
  .card strong { display: block; font-size: 19px; line-height: 1.3; }
  .card span { display: block; color: var(--red); font-size: 11px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; }
  .card p { margin: 6px 0 0; color: var(--soft); font-size: 13px; }
</style></head>
<body><main><h1>${SERVICE_NAMES[1]}</h1><p>提供・運営：${OPERATOR}</p>
${cards}
<footer><a href="/about/">サービス・運営者について</a> · <a href="/privacy/">プライバシーポリシー</a> · <a href="/terms/">利用規約</a></footer>
</main></body></html>`;
}
