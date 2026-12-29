# Pokemon Custom Battle Simulator

ブラウザでチームを編成し、CPUとシングルバトルを遊べるカスタム対戦シミュレーターです。

## 主な機能

- 3体のチームを選ぶか、おまかせで始めるシングルバトル
- オリジナルのドット絵アリーナ、チーム編成と同じアイコン、HP表示
- CPUの強さを「やさしい」「ふつう」「つよい」から選択
- 技のPP、交代、状態異常、設置技、急所、タイプ相性
- 攻撃・被弾・回復・交代・ひんしの演出、対戦ログ、結果と再戦
- 対戦中のタイプ・技候補・設置技の確認

## ディレクトリ構成

```text
.
├─ client/                   # React / Vite のバトル画面
├─ index.html                # ビルド前に使える従来の簡易画面
├─ api/index.js              # Vercel 用 API 入口
├─ server.js                 # HTTP サーバー / API / 静的ファイル配信
├─ src/
│  ├─ battle.js              # 対戦進行ロジック
│  ├─ pokemon.js             # ポケモン実体・能力計算・状態異常
│  ├─ damage.js              # ダメージ計算
│  ├─ moves.js               # 技定義
│  ├─ teambuilder.js         # 図鑑・チーム生成・検証
│  ├─ cpuPlayer.js           # CPUの難易度と行動選択
│  ├─ infoGatherer.js        # 盤面分析 / 推奨技 / 交代候補
│  └─ ...
├─ tests/                    # Jest テスト
└─ illustrations/            # SVG アセット
```

## セットアップ

```bash
npm ci
npm ci --prefix client
npm run build
npm start
```

Node.js 22.12 以上でセットアップし、起動後に `http://localhost:3000` を開いてください。
画面を開発する場合は、別ターミナルで `npm --prefix client run dev` を実行するとローカルAPIにつながります。

## API

### `GET /api/health`
ヘルスチェック。

### `GET /api/pokedex`
利用可能なポケモン一覧と種族値合計（BST）を返します。

### `GET /api/moves`
技データ一覧を返します。

### `POST /api/teams/validate`
チーム構成の妥当性を検証します。

リクエスト例:

```json
{
  "team": [
    { "species": "charizard", "moves": ["flamethrower", "dragonClaw", "earthquake", "protect"] }
  ]
}
```

### `POST /api/battle/start`
`playerTeam` と `opponentTeam` を渡すと、初期盤面と `battleId` が返ります。`difficulty` に `easy` / `normal` / `hard` を渡すとCPUの強さを選べます（省略時は `hard`）。選んだ強さは `battleId` に入り、対戦の最後まで変わりません。

### `POST /api/battle/turn`
最新の `battleId` と `playerAction` を渡します。行動は `{ "type": "move", "moveId": "flamethrower" }`、`{ "type": "switch", "pokemonIndex": 1 }`、`{ "type": "forfeit" }` のいずれかです。戻り値に次の `battleId`、盤面、演出イベントが含まれます。

### `POST /api/battle/preview`
対戦開始前の分析情報（危険度、最適技、交代候補）を返します。

### `POST /api/battle/simulate-turn`
指定した 2 チームと行動から 1 ターン分をシミュレーションします。

## CPUの難易度

| 難易度 | 行動の選び方 | 勝率の目安 |
| --- | --- | --- |
| やさしい `easy` | 使える技からランダムに選び、自分からは交代しない | 約1割 |
| ふつう `normal` | 半分は `hard` と同じ判断、半分は `easy` と同じ | 約3割 |
| つよい `hard` | ダメージ・相性・命中率などの点数が最も高い技を選び、有効な技がなければ交代する | 約5割 |

勝率は、画面の「おすすめの技」を毎ターン使う相手と、チームを入れ替えながら自動対戦させた値です。

- どの難易度のCPUも、プレイヤーがそのターンに選んだ行動は見ません。
- `normal` と `hard` は、交代先を選ぶときだけ相手の場のポケモンの技タイプを参照します。まだ使っていない技も含みます。
- 乱数は対戦ごとのシードから取るので、同じ `battleId` と行動を再送しても結果は変わりません。
- 難易度のない古い `battleId` は、難易度追加前のCPUと同じ `hard` として続きます。

## 開発コマンド

```bash
npm test -- --runInBand
npm --prefix client run lint
npm run build
```

## 今後の改善候補

- ポケモン・技・特性・アイテムのデータを外部 JSON 化する
- リプレイ保存機能を追加する
