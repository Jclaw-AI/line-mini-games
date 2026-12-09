#!/usr/bin/env node
// Create a new game from the starter template and register it with the server.
//
//   node scripts/new-game.mjs <id>
//   node scripts/new-game.mjs <id> --opengame <path to an OpenGame checkout> --archetype <module>
//
// With --opengame, OpenGame's own scaffold (templates/core, then the archetype's module and docs,
// exactly as its prompt copies them) is laid down first and the platform files go on top, so the
// OpenGame agent starts in a folder that already knows how to sign in, submit scores and deploy.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const id = args[0];
const flag = name => { const i = args.indexOf(`--${name}`); return i > 0 ? args[i + 1] : undefined; };
if (!id || !/^[a-z][a-z0-9-]{1,30}$/.test(id)) {
  console.error('usage: node scripts/new-game.mjs <id> [--opengame <dir> --archetype <platformer|top_down|grid_logic|tower_defense|ui_heavy>]\n<id>: lowercase letters, digits and hyphens; it becomes the URL /<id>/');
  process.exit(1);
}
const dest = join(root, 'games', id);
if (existsSync(dest)) { console.error(`games/${id} already exists`); process.exit(1); }
mkdirSync(dest, { recursive: true });

const opengame = flag('opengame');
if (opengame) {
  const base = join(resolve(opengame), 'agent-test');
  const archetype = flag('archetype') ?? 'ui_heavy';
  const moduleSrc = join(base, 'templates/modules', archetype, 'src');
  if (!existsSync(join(base, 'templates/core')) || !existsSync(moduleSrc)) { console.error(`no OpenGame templates for "${archetype}" under ${base}`); process.exit(1); }
  cpSync(join(base, 'templates/core'), dest, { recursive: true });
  cpSync(moduleSrc, join(dest, 'src'), { recursive: true });
  mkdirSync(join(dest, 'docs/gdd'), { recursive: true });
  cpSync(join(base, 'docs/gdd/core.md'), join(dest, 'docs/gdd/core.md'));
  for (const doc of ['asset_protocol.md', 'debug_protocol.md']) cpSync(join(base, 'docs', doc), join(dest, 'docs', doc));
  cpSync(join(base, 'docs/modules', archetype), join(dest, 'docs/modules', archetype), { recursive: true });
  // OpenGame's scaffold keeps its own entry, page and package; the platform adds only what is new.
  const keep = new Set(['index.html', 'package.json', 'tsconfig.json', 'src/main.ts', 'src/style.css']);
  cpSync(join(root, 'templates/game'), dest, { recursive: true, filter: src => !keep.has(src.slice(join(root, 'templates/game').length + 1)) });
  cpSync(join(root, 'opengame/PLATFORM.md'), join(dest, 'docs/platform.md'));
  // Its package joins the workspace under the game's id and gains the platform. The workspace
  // root supplies TypeScript, Vite and Vitest; OpenGame's jsdom/canvas test harness is dropped
  // (canvas is a native module that does not build everywhere), so tests are plain node tests.
  const pkgFile = join(dest, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgFile, 'utf8'));
  pkg.name = id;
  pkg.version = '0.1.0';
  pkg.dependencies = { ...pkg.dependencies, '@mini-games/platform': '*' };
  for (const dep of ['typescript', 'vite', 'vitest', '@vitest/coverage-v8', 'canvas', 'jsdom', '@types/jsdom']) delete pkg.devDependencies?.[dep];
  pkg.scripts = { dev: 'vite', typecheck: 'tsc --noEmit && tsc --noEmit -p server/tsconfig.json', build: 'npm run typecheck && vite build', test: 'vitest run' };
  writeFileSync(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`);
  rmSync(join(dest, 'src/test'), { recursive: true, force: true });
  // Its TypeScript settings also see the platform's client code.
  const tsFile = join(dest, 'tsconfig.json');
  const ts = JSON.parse(readFileSync(tsFile, 'utf8').replace(/\/\*[^]*?\*\//g, ''));
  ts.compilerOptions = { ...ts.compilerOptions, types: ['vite/client'] };
  ts.include = ['src', '../../platform/client'];
  ts.exclude = ['src/**/*.test.ts'];
  writeFileSync(tsFile, `${JSON.stringify(ts, null, 2)}\n`);
} else {
  cpSync(join(root, 'templates/game'), dest, { recursive: true });
}

// Fill in the id everywhere the template mentions it.
const walk = dir => readdirSync(dir).flatMap(name => {
  const file = join(dir, name);
  return name === 'node_modules' ? [] : statSync(file).isDirectory() ? walk(file) : [file];
});
for (const file of walk(dest)) {
  if (!/\.(ts|js|mjs|json|html|css|md)$/.test(file)) continue;
  const text = readFileSync(file, 'utf8');
  if (text.includes('__GAME_ID__')) writeFileSync(file, text.replaceAll('__GAME_ID__', id));
}

// Register it: one import and one entry in games.ts.
const gamesFile = join(root, 'games.ts');
const name = id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
let games = readFileSync(gamesFile, 'utf8');
games = games.replace(/\n\nconst games/, `\nimport ${name} from './games/${id}/server/module.ts';\n\nconst games`)
  .replace(/= \[([^\]]*)\];/, (_, list) => `= [${list.trim() ? `${list.trim()}, ` : ''}${name}];`);
writeFileSync(gamesFile, games);

console.log(`games/${id} created and added to games.ts.
Next:
  npm install                     # link it into the workspace
  npm run build -w ${id}
  npm run server                  # then open http://localhost:3390/${id}/${opengame ? `
OpenGame: run its agent inside games/${id}, and tell it to read docs/platform.md first.` : ''}`);
