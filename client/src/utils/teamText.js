import { STATS, NATURES, TEAM_SIZE, cleanTeam } from './champions.js';
import { cleanName, infoOf, isOriginal } from './originals.js';
import { TERA_TYPES, TYPES, searchKey, typeJa } from './ja.js';

// Teams as text, to keep, send or paste back. One Pokémon a block:
//
//   ガブリアス @ いのちのたま
//   特性: さめはだ
//   性格: ようき
//   努力値: 2-32-0-0-0-32
//   技: じしん / げきりん / つるぎのまい / まもる
//
// An original has its 名前, タイプ and 種族値 below its first line as well.

const LABELS = new Set(['特性', '性格', 'テラスタイプ', 'テラス', '努力値', '能力ポイント', '技', '名前', 'タイプ', '種族値']);
const HEADING = /^[【[]\s*チーム\s*([1-6])\s*[】\]]$/;

function memberToText(data, member) {
  const { species, item, ability, nature, points, tera, moves } = member;
  const { ja, types, stats } = infoOf(data, member);
  return [
    `${data.species[species].ja}${item ? ` @ ${data.items[item].ja}` : ''}`,
    ...(isOriginal(data, species) ? [`名前: ${ja}`, `タイプ: ${types.map(typeJa).join(' / ')}`, `種族値: ${stats.join('-')}`] : []),
    `特性: ${data.abilities[ability]}`,
    `性格: ${NATURES.find(({ id }) => id === nature).ja}`,
    `努力値: ${STATS.map(({ id }) => points[id] ?? 0).join('-')}`,
    ...(tera ? [`テラスタイプ: ${typeJa(tera)}`] : []),
    `技: ${moves.map((id) => data.moves[id].ja).join(' / ')}`,
  ].join('\n');
}

export const teamToText = (data, team) => team.map((member) => memberToText(data, member)).join('\n\n');

/** Every team that isn't empty, under its number. */
export const teamsToText = (data, teams) => teams
  .flatMap((team, index) => (team.length ? `【チーム${index + 1}】\n${teamToText(data, team)}` : [])).join('\n\n');

const finder = (entries) => {
  const ids = new Map(entries.map(([id, ja]) => [searchKey(ja), id]));
  return (text) => ids.get(searchKey(text));
};
const names = (table) => Object.entries(table).map(([id, entry]) => [id, entry.ja ?? entry]);

/**
 * Reads text back. Returns the teams it holds, each with the slot it names if
 * it names one, or what is wrong with it.
 */
export function readTeamText(data, text) {
  const find = {
    // Some originals had another name before.
    species: finder([...Object.entries(data.species).flatMap(([id, { was = [] }]) => was.map((ja) => [id, ja])), ...names(data.species)]), item: finder(names(data.items)), ability: finder(names(data.abilities)), move: finder(names(data.moves)),
    nature: finder(NATURES.map(({ id, ja }) => [id, ja])), tera: finder(TERA_TYPES.map((type) => [type, typeJa(type)])), type: finder(TYPES.map((type) => [type, typeJa(type)])),
  };
  const errors = [];
  const teams = [];
  let team = null;
  let member = null;
  const need = (kind, name, line) => {
    const id = find[kind](name);
    if (!id) errors.push(`「${name.trim()}」が分かりません（${line.trim().slice(0, 30)}）`);
    return id;
  };

  for (const line of text.split(/\r?\n/)) {
    const plain = line.normalize('NFKC').trim();
    const heading = HEADING.exec(plain);
    const [, first, value] = /^([^:@]+?)\s*:\s*(.*)$/.exec(plain) ?? [];
    // タイプ:ヌル has a colon in its name.
    const label = LABELS.has(first) && !find.species(plain.split('@')[0]) ? first : null;
    if (plain === '') continue;
    if (heading) {
      team = { slot: Number(heading[1]) - 1, members: [] };
      teams.push(team);
      member = null;
    } else if (label && !member) {
      errors.push(`ポケモンの名前より先に「${label}」があります`);
    } else if (label === '特性') {
      // Some abilities share a name, so its own come first.
      member.ability = data.species[member.species]?.abilities.find((id) => searchKey(data.abilities[id]) === searchKey(value)) ?? need('ability', value, line);
    }
    else if (label === '性格') member.nature = need('nature', value.replace(/\(.*$/, ''), line);
    else if (label === 'テラスタイプ' || label === 'テラス') member.tera = data.tera ? need('tera', value, line) : undefined;
    else if (label === '努力値' || label === '能力ポイント') {
      const points = value.split(/\s*[-/,\s]\s*/).map(Number);
      if (points.length !== STATS.length || points.some((point) => !Number.isInteger(point))) errors.push(`努力値は6つの数で書いてください（${value.slice(0, 30)}）`);
      else member.points = Object.fromEntries(STATS.map(({ id }, index) => [id, points[index]]));
    } else if (label === '名前') member.name = value;
    else if (label === 'タイプ') member.types = value.split(/\s*[/、,]\s*/).filter(Boolean).map((name) => need('type', name, line));
    else if (label === '種族値') {
      member.baseStats = value.split(/\s*[-/,\s]\s*/).map(Number);
      if (member.baseStats.length !== STATS.length || member.baseStats.some((stat) => !Number.isInteger(stat))) errors.push(`種族値は6つの数で書いてください（${value.slice(0, 30)}）`);
    } else if (label === '技') member.moves = value.split(/\s*[/、,]\s*/).filter(Boolean).map((name) => need('move', name, line));
    else {
      const [name, item] = plain.split(/\s*@\s*/);
      if (!team) teams.push(team = { slot: null, members: [] });
      member = { species: need('species', name, line), item: item ? need('item', item, line) : null, points: {}, moves: [] };
      team.members.push(member);
    }
  }
  if (teams.every(({ members }) => members.length === 0) && errors.length === 0) errors.push('チームが書かれていません');
  if (errors.length > 0) return { errors: [...new Set(errors)] };

  const cleaned = teams.map(({ slot, members }) => ({ slot, team: cleanTeam(data, members), members }));
  // What the rules don't allow is left out, but not without a word.
  const changes = cleaned.flatMap(({ team: kept, members }) => [
    ...(members.length > TEAM_SIZE.max ? [`${TEAM_SIZE.max}匹を超えた分`] : []),
    ...members.slice(0, TEAM_SIZE.max).flatMap((wanted) => {
      const got = kept.find(({ species }) => species === wanted.species);
      const { ja, was } = data.species[wanted.species];
      if (!got) return [`${ja}（${isOriginal(data, wanted.species) && !members.slice(0, members.indexOf(wanted)).some(({ species }) => species === wanted.species) ? `オリジナルは${data.originals.perTeam}体まで` : '同じポケモンは1匹まで'}）`];
      const differs = (key) => got[key] && wanted[key] && !(key === 'name' && was?.includes(wanted.name)) && `${got[key]}` !== `${key === 'name' ? cleanName(data, wanted[key]) : wanted[key]}`;
      return [
        ...(wanted.item && got.item !== wanted.item ? [`${ja}の${data.items[wanted.item].ja}`] : []),
        ...(wanted.ability && got.ability !== wanted.ability ? [`${ja}の${data.abilities[wanted.ability]}`] : []),
        ...wanted.moves.filter((move) => !got.moves.includes(move)).map((move) => `${ja}の${data.moves[move].ja}`),
        ...(STATS.some(({ id }) => (wanted.points[id] ?? 0) !== got.points[id]) ? [`${ja}の努力値の一部`] : []),
        ...Object.entries({ name: '名前', types: 'タイプ', baseStats: '種族値' }).filter(([key]) => differs(key)).map(([, label]) => `${ja}の${label}`),
      ];
    }),
  ]);
  return { teams: cleaned.map(({ slot, team: kept }) => ({ slot, team: kept })), changes };
}
