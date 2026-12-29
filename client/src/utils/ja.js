const types = {
  normal: 'ノーマル', fire: 'ほのお', water: 'みず', electric: 'でんき', grass: 'くさ', ice: 'こおり',
  fighting: 'かくとう', poison: 'どく', ground: 'じめん', flying: 'ひこう', psychic: 'エスパー', bug: 'むし',
  rock: 'いわ', ghost: 'ゴースト', dragon: 'ドラゴン', dark: 'あく', steel: 'はがね', fairy: 'フェアリー',
};
const statuses = { brn: 'やけど', par: 'まひ', slp: 'ねむり', frz: 'こおり', psn: 'どく', tox: 'もうどく' };
const categories = { physical: '物理', special: '特殊', status: '変化' };

export const TYPES = Object.keys(types);
// ステラ is a Tera type only; no Pokémon is of it by nature.
export const TERA_TYPES = [...TYPES, 'stellar'];
export const typeJa = (type) => (type === 'stellar' ? 'ステラ' : types[type] ?? type);
export const categoryJa = (category) => categories[category] ?? category;
export const statusJa = (status) => statuses[status] ?? status;

/** Makes names comparable however they were typed: ひらがな, full or half width, capitals. */
export const searchKey = (text) => text.normalize('NFKC').trim().toLowerCase()
  .replace(/[ぁ-ゖ]/g, (char) => String.fromCharCode(char.charCodeAt(0) + 96));

export function moveSummary(move) {
  return [
    categoryJa(move.category),
    move.power > 0 ? `威力${move.power}` : move.category === 'status' ? null : '威力は変動',
    move.accuracy !== null ? `命中${move.accuracy}` : move.category === 'status' ? null : '必中',
    `PP${move.pp}`,
    move.priority ? `優先度${move.priority > 0 ? '+' : ''}${move.priority}` : null,
  ].filter(Boolean).join('・');
}
