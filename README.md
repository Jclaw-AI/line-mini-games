<p align="center">
  <img src="docs/brand/hero.png" alt="line-mini-games — LINE ミニアプリ / LIFF 向けウェブミニゲームの土台と遊べるサンプル" width="100%">
</p>

<p align="center"><b>LINE ミニアプリ / LIFF 向けウェブミニゲームの土台と遊べるサンプル</b></p>

<p align="center">
  <a href="https://github.com/Jclaw-AI/line-mini-games/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Jclaw-AI/line-mini-games/ci.yml?branch=main&style=for-the-badge&label=CI&labelColor=0A0D14&color=00D2FF"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/License-MIT-2E5BFF?style=for-the-badge&labelColor=0A0D14"></a>
  <a href="https://apirouter.jp/register?utm_source=github&utm_medium=readme&utm_campaign=line-mini-games"><img alt="Powered by APIRouter" src="https://img.shields.io/badge/Powered_by-APIRouter-2E5BFF?style=for-the-badge&labelColor=0A0D14"></a>
  <a href="https://jclawai.net"><img alt="JClawAI" src="https://img.shields.io/badge/JClawAI-open_source-00D2FF?style=for-the-badge&labelColor=0A0D14"></a>
</p>

<p align="center"><b>日本語</b> · <a href="README.en.md">English</a> · <a href="#クイックスタート">クイックスタート</a> · <a href="#line-で動かす">LINE で動かす</a> · <a href="https://jclawai.net">jclawai.net</a></p>

LINE の中で遊べるウェブミニゲームを作るための土台です。サーバー 1 台に複数のゲームを載せ、LINE ログイン、アカウント、コイン、友だち、ランキング、LINE への共有をまとめて引き受けます。
ゲーム側は「1 回のプレイが何点か」をサーバーで判定するコードを書くだけで、ランキング付きのゲームとして公開できます。

サンプルとして、遊べるゲーム「**おしりキック選手権**」が入っています。長押しで溜めて、離して通行人を蹴り飛ばし、日本の実在の地名までの飛距離を競うゲームです。

## 特長

- **LINE ログインとゲストログイン**：LINE の中では自動でログイン。普通のブラウザでは LINE ログインかゲストで遊べます（ゲストはテスト用で、本番ではオフにできます）
- **共通アカウント**：1 つのアカウントとコイン残高をすべてのゲームで共有。友だちは共有リンク（`?ref=`）でつながります
- **汎用ランキング**：自己ベスト、全体／友だち、今日／今週。ゲームは `verify()` を 1 つ書くだけ
- **LINE ミニアプリ / LIFF の両対応**：`.env` の 3 つの値を入れるだけ。ゲームごとに別の LIFF アプリを割り当てることもできます
- **小さく動かせる**：Node.js 22 と SQLite（`node:sqlite`）だけ。外部 DB 不要、Docker イメージ 1 つでデプロイ
- **4 言語**：日本語・英語・簡体字・繁体字。サイト全体で 1 つの言語設定を共有

## 技術的なポイント

- **成績はサーバーで再計算**：クライアントが送るのは点数ではなく操作の記録です。サンプルゲームは固定ステップの飛行シミュレーション（`games/oshiri-kick/src/flight.ts`）をフロントとサーバーで共有し、サーバーが同じ入力を再生して距離を出します。改ざんした点数はランキングに載りません
- **ID トークンは LINE に検証させる**：フロントから受け取った LIFF の ID トークンを、サーバーが LINE の verify エンドポイントにチャネル ID 付きで問い合わせます。名前や画像をフロントの申告で決めることはありません。プロフィール共有に後から同意した場合も、アクセストークンが同じチャネル・同じユーザーのものかを確かめてから反映します
- **LIFF 1 つで全ゲーム**：エンドポイント URL をサイトのルートにした LIFF アプリ 1 つで、トップページとその下の全ゲームをカバーします。共有リンクは `https://miniapp.line.me/<LIFF ID>/<ゲームID>/`（ミニアプリ）または `https://liff.line.me/...`（LIFF）で、カードから目的のゲームに直接戻れます
- **待たせない初期化**：LIFF SDK の初期化は最大 12 秒、任意の権限確認は 3 秒、API は 15 秒で打ち切り、失敗しても既存のゲームアカウントを上書きしません
- **ゲームはモジュール 1 つ**：`GameModule`（`platform/server/game.ts`）が境界です。足りなければ独自 API、アカウントの追加項目、WebSocket（サンプルの 4 人対戦）を足していけます

## クイックスタート

Node.js 22.18 以上が必要です。

```bash
git clone https://github.com/Jclaw-AI/line-mini-games.git
cd line-mini-games
npm install
npm run build        # 全ゲームとトップページをビルド
npm run server       # http://localhost:3390
```

`http://localhost:3390/` がゲーム一覧、`http://localhost:3390/oshiri-kick/` がサンプルゲームです。本番以外ではゲストログインが有効なので、LINE の設定なしですぐ遊べます。

```bash
npm test             # 全テスト
npm run typecheck    # 型チェック
npm run dev -w oshiri-kick   # フロントだけ開発（別ターミナルで npm run server を起動しておく）
```

## 構成

```
platform/
  server/      サーバー：アカウント、セッション、LINE 検証、友だち、コイン、汎用ランキング、法務ページ、静的ファイル
    game.ts    ゲームが実装するインターフェース（GameModule）
  client/      ゲームのフロント用 SDK：ログイン、成績送信、ランキング、LINE 共有、LINE 内レイアウト、言語
  lobby/       トップページ（ゲーム一覧）
  brand.ts     サービス名と運営者（公開前に必ず変更）
games/<id>/    ゲーム 1 本：フロント（Vite）＋ server/module.ts
games.ts       このサーバーに載せるゲームの一覧
templates/game/  新しいゲームの雛形
scripts/new-game.mjs  ゲームを追加するスクリプト
opengame/      AI（OpenGame）でゲームを生成するための手順とルール
deploy/        Docker Compose と Caddy の例
```

## LINE で動かす

LINE の中で動かすには、LINE Developers でチャネルを作り、HTTPS の URL でこのサーバーを公開します。
方法は 2 つあります。まず試すなら **A（LINE ログインチャネル + LIFF アプリ）** が手軽です。LINE の検索などから公開したい場合は **B（LINE ミニアプリ）** を使います。

### A. LINE ログインチャネル + LIFF アプリ

1. [LINE Developers コンソール](https://developers.line.biz/console/)にログインし、プロバイダーを作成します（既存のものでもかまいません）。
2. プロバイダーの下に **LINE ログイン** チャネルを作成します。アプリタイプは「ウェブアプリ」を選びます。
3. チャネルの「LIFF」タブで LIFF アプリを追加します。
   - サイズ：Full
   - エンドポイント URL：このサーバーのルート（例：`https://xxxx.trycloudflare.com/`）。末尾の `/` を付け、ゲームごとの URL にはしない
   - Scope：`openid` と `profile`
   - Share target picker：オン
4. 「チャネル基本設定」の **チャネル ID** と、LIFF タブの **LIFF ID** を `.env` に書きます。

   ```bash
   cp .env.example .env
   # LINE_CHANNEL_ID=<チャネル ID>
   # LIFF_ID=<LIFF ID>
   # LINE_MINI=        （空のまま）
   ```

5. サーバーを再起動し、スマホの LINE で `https://liff.line.me/<LIFF ID>` を開きます（自分宛てのトークに貼ってタップするのが簡単です）。

チャネルが「開発中」の間は、チャネルの管理者とテスターに追加した人しかログインできません。一般公開するときはチャネルを「公開済み」にします。

### B. LINE ミニアプリ

1. プロバイダーの下に **LINE ミニアプリ** チャネルを作成します。ミニアプリには LIFF とログインが含まれるので、LINE ログインチャネルを別に作る必要はありません。
2. ミニアプリには「開発用（Developing）」「審査用（Review）」「公開用（Published）」の 3 つの内部チャネルがあり、それぞれチャネル ID と LIFF ID が違います。
   ローカル開発には Developing を使い、エンドポイント URL にこのサーバーのルート（末尾 `/` 付き）を設定します。
3. ログインの同意に `openid` と `profile` が含まれていること、`shareTargetPicker` が有効なことを確認します。
4. `.env` に Developing のチャネル ID と LIFF ID を書き、`LINE_MINI=1` にします。LINE で `https://miniapp.line.me/<LIFF ID>` を開きます。
5. 公開時は、サーバーの `.env` を **Published** のチャネル ID・LIFF ID に切り替えます。Developing の ID のまま公開すると、検索から開いた人がログインできません。3 つの ID を混ぜないでください。

日本のミニアプリでは、最初の同意で `openid` だけが許可され、表示名とアイコン（`profile`）は後から別途同意を求める場合があります。
このプラットフォームは名前を「LINE」にしてアカウントを作り、トップページと各ゲームの「LINE の名前を表示」から追加の同意を求めます。断っても遊べます。

審査前には、利用規約とプライバシーポリシーの URL（このサーバーの `/terms/` と `/privacy/`）を公開した状態でコンソールに登録してください。
最新の手順は LINE の公式ドキュメントで確認してください：[ミニアプリの開発](https://developers.line.biz/ja/docs/line-mini-app/develop/develop-overview/)、[コンソールの設定](https://developers.line.biz/ja/docs/line-mini-app/discover/console-guide/)、[LIFF アプリの追加](https://developers.line.biz/ja/docs/liff/registering-liff-apps/)、[同意の簡略化](https://developers.line.biz/ja/docs/line-mini-app/develop/channel-consent-simplification/)。

### ローカルでデバッグする

LIFF のエンドポイントは HTTPS である必要があるので、手元のサーバーをトンネルで公開します。

```bash
npm run build && npm run server
# 別のターミナルで（どちらか）
cloudflared tunnel --url http://localhost:3390
ngrok http 3390
```

表示された `https://...` の URL を LIFF アプリ（またはミニアプリの Developing）のエンドポイント URL に設定し、LINE で LIFF URL を開きます。
トンネルの URL が変わったらエンドポイント URL も更新してください。`http://localhost:3390/api/config` で LIFF ID が読み込まれているか、`/health` でサーバーの状態を確認できます。

ブラウザだけで確認するときは LINE の設定は不要です（ゲストログインで遊べます）。PC のブラウザで LIFF URL を開くと LINE ログイン画面に移動し、ログイン後にゲームへ戻ります。

## 環境変数

`.env.example` を `.env` にコピーして使います。`npm run server` が `.env` を読み込みます。

| 変数 | 説明 |
| --- | --- |
| `LINE_CHANNEL_ID` | チャネル ID。サーバーが ID トークンの検証に使う |
| `LIFF_ID` | LIFF ID。設定すると「LINE でログイン」が出る |
| `LINE_MINI` | `1` で LINE ミニアプリ扱い（共有リンクが `https://miniapp.line.me/<LIFF ID>` になる） |
| `<上のどれか>_<ゲームID>` | 特定のゲームだけの設定。例：`LIFF_ID_OSHIRI_KICK`（大文字、ハイフンはアンダースコア）。なければ共通の値を使う |
| `ALLOW_GUEST` | `1` でゲストログイン。未設定なら本番（`NODE_ENV=production`）以外で有効。公開サービスでは `0` |
| `PORT` / `DATA_DIR` | 既定は `3390` / `data`（データベースは `mini-games.db`） |
| `OPENAI_*` / `REASONING_MODEL_*` | AI でゲームを生成するとき（OpenGame）だけ使う。ゲーム本体は AI API を使わない |

## ゲームを追加する

```bash
node scripts/new-game.mjs <id>
npm install && npm run build
```

`templates/game`（「ぴったり10秒」で止める最小のゲーム）から `games/<id>` を作り、`games.ts` に登録します。ゲームは `/<id>/` で公開されます。

ゲームが用意するのは `games/<id>/server/module.ts` だけです。

- `id`、名前、紹介文、ビルド済みフロントのディレクトリ
- `verify(user, round, since)`：1 回のプレイの点数とコインをサーバーで決める。これだけで汎用ランキングが使える
- 必要に応じて `account`（アカウントの追加項目）、`api`（独自ルート）、`socket`（WebSocket）。独自テーブルは `<id>_` で始める

フロントは `platform/client/sdk` でログイン、成績送信、ランキング、LINE 共有を扱います。詳しくは [opengame/PLATFORM.md](opengame/PLATFORM.md) を見てください。

## AI でゲームを作る（任意）

外部のオープンソース [OpenGame](https://github.com/leigest519/OpenGame) を使うと、一文の要望からゲームを生成し、そのままこのプラットフォームに載せられます。
`node scripts/new-game.mjs <id> --opengame <OpenGame のディレクトリ>` で雛形を作り、エージェントを実行します。手順は [opengame/README.md](opengame/README.md) にあります。

OpenGame のエージェントは OpenAI 互換 API で動きます。接続先は `.env` で切り替えます。

| 変数 | 説明 |
| --- | --- |
| `OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL` | コーディングエージェントの接続先、キー、モデル |
| `REASONING_MODEL_BASE_URL` / `REASONING_MODEL_API_KEY` / `REASONING_MODEL_NAME` | ゲームの種類判定と設計書づくりに使うモデル |

既定の接続先は APIRouter（`https://apirouter.jp/v1`）ですが、各社の公式 API やほかの互換サービスもそのまま使えます。

## Powered by APIRouter

このリポジトリの開発・テスト・デモで使っている AI API は、すべて [APIRouter](https://apirouter.jp/register?utm_source=github&utm_medium=readme&utm_campaign=line-mini-games) が提供しています。OpenGame によるゲームの生成（コーディングエージェントと設計用の言語モデル）を、1 つのキーでまとめて呼び出せます。OpenAI 形式と Anthropic 形式の両方に対応しています。

APIRouter は JClawAI を運営するチームが提供しているサービスです。line-mini-games 自体は OpenAI 互換の API ならどれでも動くので、公式 API やほかの互換サービスもそのまま使えます。

## デプロイ

```bash
cp .env.example .env          # LINE の値を入れ、ALLOW_GUEST=0 にする
docker compose -f deploy/docker-compose.yml up -d --build
```

データは `deploy/data/` に保存されます。LINE には HTTPS が必要なので、前段にリバースプロキシを置いてください（`deploy/games.caddy` が Caddy の例です）。
`/health` がビルド元のコミット（`RELEASE_SHA`）と載っているゲームを返します。

## 公開する前に

- **運営者情報**：`platform/brand.ts` のサービス名、運営者名、運営者サイト、問い合わせ先を自分のものに変えてください。トップページと法務ページに表示されます。
- **利用規約・プライバシーポリシー**：`platform/server/legal.ts` の文面はひな形です。自分のサービスの実態に合わせ、必要なら専門家の確認を受けてください。
- **ゲストログイン**：公開サービスでは `ALLOW_GUEST=0` にします。

## 素材とライセンス

- サンプルゲームの人物、背景、小物はすべてコードで描いています。画像ファイルは同梱していません。
- BGM と効果音は `games/oshiri-kick/scripts/make-audio.mjs` が合成した WAV です（`npm run audio` で作り直せます）。
- フォント（Dela Gothic One、M PLUS Rounded 1c、Noto Sans SC/TC）は [Fontsource](https://fontsource.org/) 経由の SIL Open Font License のものです。
- 地図タイルと地名検索は[国土地理院](https://maps.gsi.go.jp/development/ichiran.html)のサービスを使っています。地図には出典を表示しています。
- 「LINE」は LY Corporation の商標です。このプロジェクトは LY Corporation とは関係ありません。

## コントリビュート

Issue や Pull Request を歓迎します。[CONTRIBUTING.md](CONTRIBUTING.md) をご覧ください。
質問や雑談は [JClawAI コミュニティ](https://jclawai.net) へどうぞ。

## ライセンス

[MIT](LICENSE)

---

<a href="https://jclawai.net">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logotype-dark-bg.svg">
    <img alt="JClawAI" src="docs/brand/logotype.svg" width="140">
  </picture>
</a>

JClawAI は、日本の AI 開発者とアプリ開発者のためのオープンソースコミュニティです。現場で使っているツールを、そのまま公開しています。 → [jclawai.net](https://jclawai.net)
