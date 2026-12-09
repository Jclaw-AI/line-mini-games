# Building a game on the mini-games platform

Read this before designing or writing the game. It is the contract between a game and the
platform it runs on. The platform already provides sign-in (LINE and guest), accounts, coins,
friends, a leaderboard, hosting and deployment. **Do not build any of those again.**

## Where the game lives

- The game is the folder `games/<id>/` of the mini-games repository; `<id>` is also its URL: `/<id>/`.
- It is served from a sub-path. **Every URL the game uses must be relative** (`./assets/x.png`,
  never `/assets/x.png`). `vite.config.js` sets `base: './'`; keep it.
- It is played on phones, mostly inside LINE's in-app browser: **portrait first**, one thumb,
  touch targets at least 44 px, no hover-only controls, no keyboard-only controls. Nothing
  important under the top or bottom 60 px (LINE's bars and the home indicator).
- Call `markLine()` from `platform/client/line` once at start-up. It applies the in-app layout
  rules (no text selection, no pull-to-refresh, safe-area padding).

## Client: `platform/client/sdk`

```ts
import { Platform } from '../../../platform/client/sdk';
const platform = new Platform();
await platform.boot();               // settings, LIFF, restores the session
platform.account                     // { id, name, picture, coins, guest } or null
platform.onChange(() => repaint());  // account or connection changed
await platform.submitScore(round);   // sends the finished round to the server's verify
await platform.scores('all', 'today')// board rows: { place, name, value }
await platform.acceptInvite();       // ?ref=… share links make two players friends
await platform.shareToLine(text);    // LINE's friend picker, or its share page
```

- Sign-in UI: `accountBar(element, platform)` from `platform/client/ui` shows the account, or
  the LINE / guest sign-in buttons. `scoreBoard(olElement, rows, myId, format)` renders a board.
- The game must stay playable signed out and offline; only saving the score needs an account.
- `submitScore` answers `{ score, coins, best, newBest, place, user }` or `{ error }`. Show the
  server's `score`, not the client's guess.

## Languages

The site has one language choice shared by the home page and every game
(`platform/client/lang`): English, Japanese, Simplified Chinese and Traditional Chinese.

- Write every line the player reads as a triple `[English, Japanese, Chinese]` and show it with
  `t(copy)`. Write the Chinese entry in Simplified; Traditional is produced from it on screen.
- After painting text call `applyLocale()`. Give the game a language button that calls
  `setLocale(locale() + 1)` and repaints, labelled `LOCALE_LABELS[locale()]`.
- Do not hard-code text in `index.html`; fill it from the copy table so it follows the choice.
- The game's `title` and `blurb` in `server/module.ts` are the same kind of triple.

## Server: `games/<id>/server/module.ts`

The module default-exports a `GameModule` (`platform/server/game.ts`). The one thing a game must
write is `verify`:

```ts
verify(user, round, since) {
  // round: whatever the client passed to submitScore. since: ms since this player's last accepted round.
  // Return null to reject, or what the round is worth.
  return { score, coins };
}
```

- **Never trust a score sent by the client.** Send what the player did (inputs, timings) and
  compute the score on the server with the same rule file the client uses. Put those rules in
  `src/rules.ts` (no DOM, no Node APIs) and import it from both sides.
- Reject rounds that could not have been played in the time since the last one (`since`).
- A higher score ranks higher. For "lower is better" games, return a score that grows as the
  player does better.
- Coins go into one purse shared by every game. Keep payouts small: a good round of an existing
  game pays roughly 10 to 200.
- A game that needs more than a score board (inventory, rooms, its own tables) adds `account`,
  `api` and `socket` to its module; see `games/oshiri-kick/server/module.ts`. Its tables go in
  the shared database, named `<id with underscores>_…`.

## Registering and running

- `games.ts` at the repository root lists every game; `scripts/new-game.mjs` adds the entry.
- `npm run server` (repository root) serves all games on port 3390; `npm run dev -w <id>` runs
  this game's dev page with the API proxied.
- `npm run build` and `npm test` at the root must pass for every game.

## What a finished game has

- Plays start to finish with one thumb in a 375×812 portrait viewport, and in 360×600.
- Works signed out; signed in, a round is saved, pays coins and appears on the board.
- A `src/rules.ts` shared by client and server, with a test.
- Every visible line in all three written languages, following the site's language choice.
- No absolute URLs, no secrets in the code, no third-party login or analytics of its own.
