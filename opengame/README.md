# AI でゲームを生成する（OpenGame）

[OpenGame](https://github.com/leigest519/OpenGame)（Apache-2.0、外部プロジェクト）は、一文の要望からウェブゲームを生成するコーディングエージェントです。
このリポジトリには含まれていません。ここにあるのは、生成したゲームをそのまま本プラットフォームに載せるためのものです。

- `PLATFORM.md`：生成エージェント（と人）向けのルール。ログイン、アカウント、コイン、友だち、ランキング、デプロイはプラットフォームが持っているので、ゲーム側で作り直さない。

## 手順

1. OpenGame を手元に用意します（OpenGame の `agent-test/QUICKSTART.md` に従ってインストール）。
2. 接続先を決めます。OpenGame のエージェントと計画用モデルは OpenAI 互換 API で動くので、このリポジトリの `.env` の
   `OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL` と `REASONING_MODEL_*` に設定します。既定値は
   [APIRouter](https://apirouter.jp/register?utm_source=github&utm_medium=readme&utm_campaign=line-mini-games) ですが、
   各社の公式 API やほかの互換サービスでもかまいません。画像生成モデル（`IMAGE_MODEL_*`）の設定は OpenGame のドキュメントに従ってください。
3. ゲームのフォルダを作り、OpenGame の雛形とプラットフォームのファイルを一緒に配置します。

   ```bash
   node scripts/new-game.mjs <ゲームID> --opengame <OpenGame のディレクトリ> --archetype <platformer|top_down|grid_logic|tower_defense|ui_heavy>
   ```

   OpenGame のプロンプトの「Phase 1: Scaffolding」と同じこと（`templates/core`、その種類の `templates/modules/<種類>/src` とドキュメントのコピー）に加えて、
   プラットフォームの `server/module.ts`、`src/rules.ts`、`vite.config.js` を置き、`PLATFORM.md` を `docs/platform.md` に、ゲームを `games.ts` に登録します。
4. `games/<ゲームID>` でエージェントを実行します。

   ```bash
   cd games/<ゲームID>
   set -a && . ../../.env && set +a          # 接続先とキー。画面に出力しないこと
   sed -e "s#{TEMPLATES_DIR}#<OpenGame>/agent-test/templates#g" -e "s#{DOCS_DIR}#<OpenGame>/agent-test/docs#g" \
     <OpenGame>/agent-test/prompts/custom.md > /tmp/opengame-system.md
   QWEN_SYSTEM_MD=/tmp/opengame-system.md GAME_TEMPLATES_DIR=<OpenGame>/agent-test/templates GAME_DOCS_DIR=<OpenGame>/agent-test/docs \
     node <OpenGame>/packages/cli/dist/index.js "<要望>" --yolo
   ```

   要望の冒頭に「雛形は配置済みなので Phase 1 のコピーは飛ばす」「最初に docs/platform.md を読んで従う」、
   末尾に「`npm run build` と `npm test` を通す」「このフォルダの外を変更しない」「サーバーやスクリーンショットを残さない」と書きます。
5. `npm install`、`npm run build`、`npm test` のあと、`npm run server` で `http://localhost:3390/<ゲームID>/` を開いて実際に遊んでください。

生成された画像や音声を公開する場合は、使ったモデルとサービスの利用規約で、生成物の商用利用や再配布が認められているかを確認してください。

OpenGame を使わずに手で書くときは `--opengame` を省略します。そのまま動く最小のゲーム（`templates/game`）ができます。

---

## English

[OpenGame](https://github.com/leigest519/OpenGame) (Apache-2.0, external) generates web games from a one-line request.
`node scripts/new-game.mjs <id> --opengame <dir> --archetype <type>` lays down OpenGame's scaffold plus this platform's files;
then run the agent inside `games/<id>` with the commands above. The agent and its planning model speak the OpenAI-compatible API,
configured by `OPENAI_*` and `REASONING_MODEL_*` in `.env` (APIRouter by default; any compatible endpoint works).
Check the terms of the models you use before publishing generated images or audio. Without `--opengame` you get the minimal hand-written template.
