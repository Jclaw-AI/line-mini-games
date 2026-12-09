# おしりキック選手権（Oshiri Kick Championship）

スマホ縦持ちのウェブミニゲーム。長押しで溜めて、離して通行人を蹴り飛ばす。飛んでいく先は日本の実在の地名と実寸の距離です。
ブラウザでそのまま遊べるほか、LINE（LIFF / LINE ミニアプリ）に載せて LINE アカウントでログインできます。

インストール、実行、環境変数、LINE の設定は[リポジトリの README](../../README.md) を見てください。

```bash
npm run server                 # リポジトリのルートで：http://localhost:3390/oshiri-kick/
npm run dev -w oshiri-kick     # フロントエンドだけ開発（API は 3390 に転送）
npm test -w oshiri-kick
npm run audio                  # BGM と効果音（public/assets/*.wav）を作り直す
```

## 構成

| 場所 | 内容 |
| --- | --- |
| `src/flight.ts` | 飛行シミュレーション（固定ステップ、再生可能）。サーバーは同じコードでプレイヤーの操作を再生して成績を検証する |
| `src/gear.ts` | シューズ、デイリーミッション、図鑑のルール。フロントとサーバーで共有 |
| `src/arena.ts` `src/cast.ts` `src/gags.ts` `src/route.ts` | 画面：背景、人物、演出。すべてコードで描画 |
| `src/sfx.ts` `src/music.ts` | 効果音（Web Audio でその場で合成）と BGM |
| `src/desk.ts` `src/social.ts` `src/online.ts` | ページ、ランキング／ショップ／対戦、サーバーと LINE との通信 |
| `src/map.ts` `src/geo.ts` | 着地点の地図（国土地理院タイル）と地名 |
| `scripts/make-audio.mjs` | BGM と効果音の WAV を生成するスクリプト |
| `server/module.ts` | プラットフォームとの接点：独自 API（成績、ショップ、ランキング種別）と対戦ルーム |
| `server/store.ts` `rules.ts` `race.ts` | ゲーム独自のデータ（`oshiri_*` テーブル）、成績検証、対戦 |

`src/flight.ts`、`src/geo.ts`、`src/gear.ts` を変えるとサーバー側の検証も変わります。フロントとサーバーは同時にデプロイしてください。

## 友だちと友だちランキング

LINE は友だちリストを提供しないので、友だち関係は共有リンクで作ります。共有されたリンクには `?ref=<プレイヤー ID>` が付き、
開いた人がログインすると二人が友だちになります（プラットフォームの `POST api/friends`）。ランキングの「友だち」タブにはこの人たちだけが出ます。

## 素材

- 人物、背景、小物はすべて `src/` のコードで描いています（画像ファイルはありません）。
- BGM と効果音は `scripts/make-audio.mjs` で合成した WAV です。差し替える場合は同じファイル名で置いてください。
- 地図タイルと地名は[国土地理院](https://maps.gsi.go.jp/development/ichiran.html)のサービスを利用しています（地図上に出典を表示）。
- 商店街の背景に絵を重ねたい場合は、`src/arena.ts` の `market` に権利を持つ画像を読み込ませてください。

## 既知の課題

- 繁体字中国語は簡体字から表示時に自動変換しているので、不自然な言い回しが残る場合があります
- `GAME_DESIGN.md` は初期の設計メモで、現在の遊び方と違う部分があります
