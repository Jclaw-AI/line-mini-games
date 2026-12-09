<p align="center">
  <img src="docs/brand/hero.png" alt="line-mini-games — A platform and a playable sample for web mini games on LINE MINI App / LIFF" width="100%">
</p>

<p align="center"><b>A platform and a playable sample for web mini games on LINE MINI App / LIFF</b></p>

<p align="center">
  <a href="https://github.com/Jclaw-AI/line-mini-games/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Jclaw-AI/line-mini-games/ci.yml?branch=main&style=for-the-badge&label=CI&labelColor=0A0D14&color=00D2FF"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/License-MIT-2E5BFF?style=for-the-badge&labelColor=0A0D14"></a>
  <a href="https://apirouter.jp/register?utm_source=github&utm_medium=readme&utm_campaign=line-mini-games"><img alt="Powered by APIRouter" src="https://img.shields.io/badge/Powered_by-APIRouter-2E5BFF?style=for-the-badge&labelColor=0A0D14"></a>
  <a href="https://jclawai.net"><img alt="JClawAI" src="https://img.shields.io/badge/JClawAI-open_source-00D2FF?style=for-the-badge&labelColor=0A0D14"></a>
</p>

<p align="center"><a href="README.md">日本語</a> · <b>English</b> · <a href="#quick-start">Quick start</a> · <a href="#running-inside-line">Running inside LINE</a> · <a href="https://jclawai.net">jclawai.net</a></p>

A base for web mini games played inside LINE. One server hosts many games and takes care of LINE sign-in, accounts, coins, friends, leaderboards and sharing to LINE.
A game only has to say, on the server, what one round is worth; it then ships with a leaderboard.

It comes with a playable sample, **Oshiri Kick Championship**: hold to charge, let go to kick a passer-by, and see which real place in Japan they land in.

## Features

- **LINE and guest sign-in**: automatic inside LINE; in an ordinary browser, LINE login or a guest account (for testing, can be switched off in production)
- **One account everywhere**: one account and coin balance across all games; friends connect through share links (`?ref=`)
- **Leaderboards for free**: personal bests, all / friends, today / this week; a game writes one `verify()`
- **LINE MINI App and LIFF**: three values in `.env`; a game can also get its own LIFF app
- **Small to run**: Node.js 22 and SQLite (`node:sqlite`), no external database, one Docker image
- **Four languages**: Japanese, English, Simplified and Traditional Chinese, one choice shared across the site

## Under the hood

- **Scores are recomputed on the server.** The client sends what the player did, not a score. The sample shares a fixed-step flight simulation (`games/oshiri-kick/src/flight.ts`) between client and server; the server replays the same inputs to get the distance, so a forged score never reaches the board.
- **LINE checks the ID token.** The server sends the LIFF ID token to LINE's verify endpoint with the channel ID; names and pictures never come from the client's word. When a player consents to share their profile later, the access token is checked to belong to the same channel and user first.
- **One LIFF app for every game.** A LIFF app whose endpoint is the site root covers the home page and every game under it. Share links (`https://miniapp.line.me/<LIFF ID>/<game id>/`, or `liff.line.me` for LIFF) reopen the right game.
- **No hanging start-up.** LIFF init gives up after 12 s, optional permission checks after 3 s and API calls after 15 s; a failure never overwrites an existing game account.
- **A game is one module.** `GameModule` (`platform/server/game.ts`) is the seam; add your own API routes, account fields or a WebSocket (the sample's four-player race) when you need them.

## Quick start

Requires Node.js 22.18 or later.

```bash
git clone https://github.com/Jclaw-AI/line-mini-games.git
cd line-mini-games
npm install
npm run build        # every game and the home page
npm run server       # http://localhost:3390
```

`http://localhost:3390/` lists the games; the sample is at `/oshiri-kick/`. Guest sign-in is on outside production, so you can play without any LINE setup.
`npm test` runs every test, `npm run typecheck` the type checks, and `npm run dev -w oshiri-kick` a front-end dev server (keep `npm run server` running).

## Running inside LINE

You need a channel on LINE Developers and this server on an HTTPS URL. Option A is the quickest to try; use option B to be listed as a LINE MINI App.

**A. LINE Login channel + LIFF app**

1. In the [LINE Developers console](https://developers.line.biz/console/), create a provider and a **LINE Login** channel (app type: web app).
2. On the channel's LIFF tab, add a LIFF app: size Full; endpoint URL = this server's root with a trailing `/`; scopes `openid` and `profile`; Share target picker on.
3. Put the **Channel ID** (Basic settings) and the **LIFF ID** into `.env` (`cp .env.example .env`), leave `LINE_MINI` empty, restart the server.
4. Open `https://liff.line.me/<LIFF ID>` in LINE on your phone. While the channel is in development only its admins and testers can sign in.

**B. LINE MINI App**

1. Create a **LINE MINI App** channel; it includes LIFF and login, no separate LINE Login channel needed.
2. It has three internal channels, Developing, Review and Published, each with its own Channel ID and LIFF ID. Set the Developing endpoint URL to this server's root.
3. Make sure consent covers `openid` and `profile` and `shareTargetPicker` is enabled.
4. Put the Developing IDs into `.env` with `LINE_MINI=1`, and open `https://miniapp.line.me/<LIFF ID>` in LINE.
5. When you go public, switch the server to the **Published** IDs. Never mix the three.

New Japanese MINI Apps may grant only `openid` at first; the platform creates the account named "LINE" and offers a "show my LINE name" button that asks for the extra consent. Declining does not stop anyone from playing.
Register `/terms/` and `/privacy/` of your live server in the console before review. See LINE's docs: [MINI App development](https://developers.line.biz/en/docs/line-mini-app/develop/develop-overview/), [console guide](https://developers.line.biz/en/docs/line-mini-app/discover/console-guide/), [adding a LIFF app](https://developers.line.biz/en/docs/liff/registering-liff-apps/), [consent simplification](https://developers.line.biz/en/docs/line-mini-app/develop/channel-consent-simplification/).

**Local debugging.** LIFF endpoints must be HTTPS, so expose your local server with a tunnel (`cloudflared tunnel --url http://localhost:3390` or `ngrok http 3390`), set that URL as the endpoint, and open the LIFF URL in LINE. `/api/config` shows whether the LIFF ID is loaded; `/health` shows the server state.

## Environment variables

| Variable | Description |
| --- | --- |
| `LINE_CHANNEL_ID` | Channel ID; the server verifies ID tokens with it |
| `LIFF_ID` | LIFF ID; enables "Sign in with LINE" |
| `LINE_MINI` | `1` for a LINE MINI App (share links on `miniapp.line.me`) |
| `<any of the above>_<GAME_ID>` | Per-game override, e.g. `LIFF_ID_OSHIRI_KICK` |
| `ALLOW_GUEST` | `1` enables guest sign-in; defaults to on outside `NODE_ENV=production`. Use `0` for a public service |
| `PORT` / `DATA_DIR` | Default `3390` / `data` (database `mini-games.db`) |
| `OPENAI_*` / `REASONING_MODEL_*` | Only for generating games with OpenGame; the games themselves call no AI API |

## Adding a game

`node scripts/new-game.mjs <id>` creates `games/<id>` from `templates/game` (stop a hidden clock at exactly 10 seconds) and registers it in `games.ts`; it is served at `/<id>/`.
A game provides `games/<id>/server/module.ts`: id, names, the built client, and `verify(user, round, since)`; optionally `account`, `api` and `socket`. See [opengame/PLATFORM.md](opengame/PLATFORM.md).

## Making games with AI (optional)

[OpenGame](https://github.com/leigest519/OpenGame), an external open-source agent, generates a game from one sentence; `node scripts/new-game.mjs <id> --opengame <dir>` prepares it to run on this platform ([opengame/README.md](opengame/README.md)).
The agent and its planning model use the OpenAI-compatible API, configured by `OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL` and `REASONING_MODEL_BASE_URL` / `REASONING_MODEL_API_KEY` / `REASONING_MODEL_NAME` in `.env`. The default is APIRouter (`https://apirouter.jp/v1`); official APIs and other compatible services work as well.

## Powered by APIRouter

Every AI API this repository uses in development, testing and demos is provided by [APIRouter](https://apirouter.jp/register?utm_source=github&utm_medium=readme&utm_campaign=line-mini-games): game generation with OpenGame (the coding agent and the planning model), through one key. Both the OpenAI and the Anthropic formats are supported.

APIRouter is run by the team behind JClawAI. line-mini-games works with any OpenAI-compatible API, so official APIs and other compatible services work just as well.

## Deploying

```bash
cp .env.example .env          # LINE values, ALLOW_GUEST=0
docker compose -f deploy/docker-compose.yml up -d --build
```

Data lives in `deploy/data/`. Put an HTTPS reverse proxy in front (`deploy/games.caddy` is a Caddy example). `/health` reports the commit (`RELEASE_SHA`) and the games.

## Before you go public

- Set your service name, operator, website and contact in `platform/brand.ts`; they appear on the home page and legal pages.
- The terms and privacy policy in `platform/server/legal.ts` are a template: fit them to your service and have them reviewed.
- Set `ALLOW_GUEST=0`.

## Assets and licenses

- Every character, background and prop in the sample is drawn in code; no image files ship.
- Music and sound effects are WAV files synthesized by `games/oshiri-kick/scripts/make-audio.mjs` (`npm run audio`).
- Fonts (Dela Gothic One, M PLUS Rounded 1c, Noto Sans SC/TC) come from [Fontsource](https://fontsource.org/) under the SIL Open Font License.
- Map tiles and place names come from the [Geospatial Information Authority of Japan](https://maps.gsi.go.jp/development/ichiran.html), credited on the map.
- "LINE" is a trademark of LY Corporation. This project is not affiliated with LY Corporation.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).
For questions and discussion, join the [JClawAI community](https://jclawai.net).

## License

[MIT](LICENSE)

---

<a href="https://jclawai.net">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logotype-dark-bg.svg">
    <img alt="JClawAI" src="docs/brand/logotype.svg" width="140">
  </picture>
</a>

JClawAI is an open-source community for AI developers and app builders in Japan. We publish the tools we use in our own work, as they are. → [jclawai.net](https://jclawai.net)
