# レギュレーションが変わるときの手順

いまの基準はレギュレーションM-D。攻略サイトによると2027年3月3日まで（公式の発表は未確認）。

## いつ始められるか

使えるポケモンと技の調整は `@pkmn/mods` の `champions` に入ってから届く。新しい版が出るまでは、ここの手作業だけでは対応できない。

```bash
npm view @pkmn/sim version
npm view @pkmn/mods version
```

## 手順

1. `@pkmn/sim` と `@pkmn/mods` を同じ版にそろえて上げる。`npm test` で、ルールの前提が変わっていないかを見る。
2. `src/champions/dex.js` の `REGULATION` を新しい名前にする。`client/src/utils/pools.js` の説明にも同じ名前がある。
3. 使用率の集計を新しいシーズンのものに直す。どれも合計の数字だけを使い、個人のチームは写さない。
   - シングル：`src/champions/usage.js`
   - ダブル：`src/champions/usageDoubles.js`
   - 全ポケモン：`src/champions/usageAll.js`
   - ファイルの先頭にある出典と読んだ日も直す。
4. データを作り直す。この順番で動かす。CSVは PokeAPI の `data/v2/csv`。

   ```bash
   node scripts/generate-champions-data.js <CSVのディレクトリ>
   node scripts/generate-all-data.js <CSVのディレクトリ>
   node scripts/generate-doubles-data.js
   ```

   日本語名が見つからないものは、スクリプトが名前を挙げて止まる。名前は同じファイルの対応表に、説明は `scripts/descriptions.js` に足す。
5. 問題集を作り直す。解禁が変わると、前の場面は開けなくなる。

   ```bash
   node scripts/find-scenes.js --seconds 900 --seed 1 --out src/champions/scenes.json
   ```

6. 時間、選出数、メガシンカなどのルールが変わっていないかを、ゲームの中の説明で確かめる。違えば `docs/champions-battle-design.md` とコードを直す。
7. `npm test`、`npm --prefix client run lint`、`npm run build` を通し、`node scripts/cpu-arena.js` でCPUの強さの順番が保たれているかを見る。

## 遊んでいる人への影響

- 保存したチームは残る。使えなくなったポケモン、技、持ち物だけが外れる（`cleanTeam`）。
- 途中の対戦は、レギュレーションの名前が違うと続きから始められない。
- 対戦の記録、勝ち抜き、今日の一戦の成績は残る。前のレギュレーションの対戦は、見返せないことがある。
