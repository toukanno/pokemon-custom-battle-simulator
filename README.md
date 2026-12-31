# Pokemon Custom Battle Simulator

ブラウザでチームを編成し、CPUとシングルバトルやダブルバトルを遊べる対戦シミュレーターです。

『ポケモンチャンピオンズ』のレギュレーション M-D のルールに合わせています。画面、演出、文章はオリジナルです。
設計の理由と、本家と合わせていない点は [docs/champions-battle-design.md](docs/champions-battle-design.md) にあります。

## 主な機能

- 6匹までの編成。名前、特性、技、タイプ、世代、分類でポケモンを探せる。技、努力値（能力ポイント）、性格、特性、持ち物を変えられる。編集するチームは6つまで自動で残る。名前をつけて「保存したパーティ」に入れると、100個まで残せて、呼び出し、上書き、コピー、名前の変更、削除ができる。文字にして書き出しと読み込みもできる。スマホではホーム画面に追加して、アプリのように開ける
- 技、特性、持ち物の効果の説明を、編成中と対戦中に読める。対戦中は、よくある配分の相手へのダメージの目安も出せる
- お互いの6匹を見てから3匹を選ぶ選出（90秒）
- 1ターン45秒、持ち時間7分、対戦20分の時間制限
- メガシンカ、特性、持ち物、天気、場の状態を含むシングルバトル（3匹を選出）とダブルバトル（4匹を選出）
- 「使えるポケモン」を全ポケモンに切り替えられる。ほかの849匹、しんかのきせきなどの持ち物、テラスタルはこちらだけ。チームは別に保存する。幻、伝説、準伝説、ウルトラビースト、パラドックスは、分類ごとに「なし」にできる
- 全ポケモンでは、オリジナルのモンスター9体（絵は `client/public/battle`）も合わせて1チーム2体まで使える。うち3体は種族値の合計が740以上の伝説級で、「特別なポケモン」でほかの6体や本家の伝説とは別に「なし」にできる。おまかせやCPUのチームに入るのは1体までで、出るのは14回に1回ほど。名前、タイプ（1つか2つ）、種族値（1つ20〜255、合計2000まで）、特性、技を自分で決められる。特性には、オリジナルだけの「ふしぎなちから」（効果がばつぐんの技しか受けず、攻撃と特攻が4倍）と「きしんのちから」（攻撃と特攻が4倍）もある。元の値と決まりは `src/champions/originals.json`
- バケモノ解禁戦：開始画面のスイッチを入れると、CPUのチームに種族値の合計1000〜1530のオリジナルが必ず2体入り、CPUは2体とも選出する。名前、タイプ、種族値、特性、技は毎回変わり、「ふしぎなちから」か「きしんのちから」を持つ1体が必ずいる。選出画面で見えるのは姿、タイプ、種族値まで。おまかせで作る自分のチームにも2体入る。スイッチを切っている間、CPUが専用特性を持つことはない。作り方は `src/champions/monsters.js`
- 対戦中に3回まで、CPUならどうするかのヒントを聞ける（「状況」の中）
- 演出の速さを4段階で変えられる
- 対戦場所は6つ。選んでおくか、おまかせで毎回変える
- [ポケモンダメージ計算](https://damage.toukanno.com/)と[メインサイト](https://toukanno.com/)へのリンク（新しいタブで開く）
- 開始画面の設定の上に、楽天市場の広告を1件。公開中の battle.toukanno.com だけに出し、対戦中の画面には出さない。`client/src/utils/shopAd.js` の `SHOP_AD_ENABLED` を `false` にすると消える
- 二本先取。同じ相手と先に2勝した方の勝ち。前の試合で見えた技や持ち物は、次の試合でも確かめられる
- 今日の一戦。毎日0時に変わる対戦を、みんなが同じチームで遊べる
- 「この場面、どうする？」。対戦の途中から一番勝てる手を当てる問題（`node scripts/find-scenes.js` で作る）
- 1台を交代で持って、二人で対戦できる（時間制限なし）
- 勝ち抜きチャレンジ。借りた6匹で勝ち続け、勝つたびに倒した相手を1匹仲間にできる
- 捕食モード：種族値の合計180、技1つの弱いオリジナル1体と、借りた2匹で3対3を戦う。勝つたびに全部の種族値が10ずつ上がり、倒した相手の技、特性、タイプ、一番高い種族値の8割のどれか1つを奪える。10連勝で制覇、1回負けたら終わり。7戦目からはバケモノ解禁戦のバケモノが相手になる。育った1体はブラウザに残り、ふだんのチームに入れられる。相手の決まりは `src/champions/hunt.js`、奪う決まりは `client/src/utils/hunt.js`
- 挑戦状リンク：開いているチームとひとこと（40文字まで）を、URLの `#` より後ろだけに入れて送る。サーバーには何も残らない。開いた人はCPU「つよい」が操るそのチームと戦い、結果を1行でコピーして返せる。リンクは誰でも手で書けるので、読むときは `client/src/utils/invite.js` と `cleanTeam` で、対戦を始めるときはサーバーの `checkTeam` で確かめる
- 終わった対戦を見返せる。どの場面からでもやり直せて、おかしな動きはその場面をコピーして報告できる（`node scripts/replay.js` で同じ対戦を再生）
- チーム診断（苦しいタイプ、ばつぐんを取れないタイプ、素早さくらべ）
- チームのテスト。CPU同士に100戦させて、勝率、選ばれた回数、負けが多い相手を出す。負けた対戦は見返せる。CPUにまかせて観戦もできる
- 途中でページを閉じても、次に開いたときに続きから対戦できる
- 相手の技、特性、持ち物は、対戦中に分かったものだけを表示
- CPUの強さは「やさしい」「ふつう」「つよい」の3段階。CPUに保存したチームを使わせることもできる。CPUもこちらの隠れた情報は使わない

## ディレクトリ構成

```text
.
├─ client/                        # React / Vite の画面
├─ api/index.js                   # Vercel 用 API 入口
├─ server.js                      # 手元で動かす HTTP サーバー
├─ src/
│  ├─ battleApi.js                # API の振り分け
│  └─ champions/
│     ├─ match.js                 # 対戦の進行と battleId
│     ├─ battleLog.js             # 見せてよい情報と日本語の文
│     ├─ battleText.js            # 決まった言い回し
│     ├─ clock.js                 # 時間制限
│     ├─ team.js                  # 編成の検査とおまかせ編成
│     ├─ cpu.js                   # CPU の行動
│     ├─ estimate.js              # CPU が使うダメージの見積もり
│     ├─ data.json                # 自動生成のデータ（レギュレーション）
│     └─ data-all.json            # 全ポケモンにしたとき足すデータ
├─ scripts/
│  ├─ generate-champions-data.js  # data.json を作る
│  ├─ generate-all-data.js        # data-all.json を作る
│  ├─ draw_arenas.py             # 対戦場所の絵を描く
│  └─ descriptions.js、descriptions-all.js  # 技、特性、持ち物の説明
└─ tests/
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

### `POST /api/champions/random-team`
ルールに合うチームを1つ返します。

### `POST /api/champions/start`
`team`（3〜6匹）と `difficulty`（`easy` / `normal` / `hard`、省略時は `normal`）で対戦を始めます。相手のチームは自動で決まります。

```json
{
  "team": [
    {
      "species": "garchomp", "ability": "roughskin", "item": "lifeorb", "nature": "jolly",
      "points": { "atk": 32, "spe": 32, "hp": 2 },
      "moves": ["earthquake", "dragonclaw", "swordsdance", "protect"]
    }
  ],
  "difficulty": "hard"
}
```

### `POST /api/champions/turn`
最新の `battleId` と `action` を送ります。`ms` は考えた時間、`elapsed` は前の返事からの経過時間（ミリ秒）です。

| `action` | 意味 |
| --- | --- |
| `{ "type": "select", "order": [2, 0, 5] }` | 選出。先頭が先発 |
| `{ "type": "move", "move": "earthquake", "mega": true }` | 技。`mega` は省略可 |
| `{ "type": "switch", "index": 0 }` | 交代 |
| `{ "type": "timeout" }` | 時間切れ |
| `{ "type": "forfeit" }` | ギブアップ |

どちらも、次の `battleId`、盤面 `view`、できる行動 `options`、残り時間 `clock`、演出用の `events`、結果 `result` を返します。

使えない行動には 409 を返します。相手の特性で交代できないときは `details.trapped`、技が封じられているときは `details.disabled` に技の ID が入ります。

## 開発コマンド

```bash
npm test -- --runInBand
npm --prefix client run lint
npm run build
```

## データの更新

レギュレーションが変わったときの手順は [docs/next-regulation.md](docs/next-regulation.md) にあります。`@pkmn/sim` と `@pkmn/mods` を上げ、PokeAPI の CSV を置いたディレクトリを渡して作り直します。

```bash
node scripts/generate-champions-data.js <CSVのディレクトリ>
node scripts/generate-all-data.js <CSVのディレクトリ>
```

## 使っているもの

対戦の計算は Pokémon Showdown（MIT）、名前と画像は PokeAPI によります。ライセンスは [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を見てください。
ポケモンの名前と画像の権利は、任天堂、クリーチャーズ、ゲームフリークなどの権利者にあります。個人のファン作品で、権利者とは関係ありません。公開中のサイトには広告があります。
