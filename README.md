# Pokemon Custom Battle Simulator

ブラウザでチームを編成し、CPUとシングルバトルを遊べるカスタム対戦シミュレーターです。

## 主な機能

- 3体のチームを選ぶか、おまかせで始めるシングルバトル
- オリジナルのドット絵アリーナ、チーム編成と同じアイコン、HP表示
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

## 対戦オプション

`playerTeam` と `opponentTeam` の各ポケモンに指定できます。対応していない値はチームごと拒否します。画面からはまだ選べません。

| 項目 | 値 |
| --- | --- |
| `itemId` | `kodawari_scarf`（こだわりスカーフ）、`heavy_duty_boots`（あつぞこブーツ） |
| `abilityId` | `men_eki`（めんえき）、`sunaokosu`（すなおこし）、`rough_skin`（さめはだ） |
| `teraType` | テラタイプ。登録だけでは発動せず、行動に `tera: true` を付けると各陣営1回だけ発動 |
| `battleRules` | `custom`（既定）、`gen9` |
| `startTerastallized` | 最初からテラスタルした状態にする。`custom` だけで使用可能 |

とんぼがえりの交代先は、行動に `switchTo`（チーム内の番号）を付けて指定します。省略すると控えの先頭に交代します。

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
`playerTeam` と `opponentTeam` を渡すと、初期盤面と `battleId` が返ります。

### `POST /api/battle/turn`
最新の `battleId` と `playerAction` を渡します。行動は `{ "type": "move", "moveId": "flamethrower" }`、`{ "type": "switch", "pokemonIndex": 1 }`、`{ "type": "forfeit" }` のいずれかです。戻り値に次の `battleId`、盤面、演出イベントが含まれます。

### `POST /api/battle/preview`
対戦開始前の分析情報（危険度、最適技、交代候補）を返します。

### `POST /api/battle/simulate-turn`
指定した 2 チームと行動から 1 ターン分をシミュレーションします。

## 開発コマンド

```bash
npm test -- --runInBand
npm --prefix client run lint
npm run build
```

## 今後の改善候補

- ポケモン・技・特性・アイテムのデータを外部 JSON 化する
- AI 難易度設定とリプレイ保存機能を追加する
