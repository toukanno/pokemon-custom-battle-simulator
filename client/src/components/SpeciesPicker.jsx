import { Fragment, useMemo, useState } from 'react';
import KindSwitches from './KindSwitches';
import PokemonSprite from './PokemonSprite';
import TypeBadge from './TypeBadge';
import { STATS } from '../utils/champions';
import { TYPES, searchKey, typeJa } from '../utils/ja';
import { GENERATIONS, KINDS, NEXT_VIEW, isInView, kindJa } from '../utils/kinds';
import { isFull, isOriginal, traitsOf } from '../utils/originals';
import { ORDERS, USAGE, inOrder, numbersOf } from '../utils/orders';

const ALL_KINDS = Object.fromEntries(KINDS.map(({ id }) => [id, 'with']));

// Whether the list shows all six base stats. It stays that way for the next Pokémon.
const ALL_STATS = 'champions-list-stats';
function readAllStats() {
  try {
    return localStorage.getItem(ALL_STATS) === 'on';
  } catch {
    return false;
  }
}
function keepAllStats(on) {
  try {
    localStorage.setItem(ALL_STATS, on ? 'on' : 'off');
  } catch {
    // Private browsing can refuse storage; it holds while the list is open.
  }
}

/** The Pokémon to choose from. `without` has the kinds that can't be used in the match, which aren't listed. */
export default function SpeciesPicker({ data, team, without, onPick }) {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  // With every Pokémon to choose from, those that are used in battle come first.
  const [chosenSort, setSort] = useState(data.rank ? USAGE : 'number');
  // The style can change under an open list, and not every one knows the usage.
  const sort = chosenSort === USAGE && !data.rank ? 'number' : chosenSort;
  const [everyone, setEveryone] = useState(false);
  const [megaOnly, setMegaOnly] = useState(false);
  const [generation, setGeneration] = useState('');
  const [views, setViews] = useState(ALL_KINDS);
  const [allStats, setAllStats] = useState(readAllStats);

  const megaSpecies = useMemo(() => new Set(Object.values(data.items).flatMap(({ mega }) => Object.keys(mega ?? {}))), [data]);
  const places = useMemo(() => new Map((data.rank ?? []).map((id, index) => [id, index])), [data]);
  const numbers = new Set(team.map(({ species }) => data.species[species].num));
  const full = team.length >= 6;
  const noOriginals = isFull(data, team);
  const kinds = useMemo(() => {
    const there = new Set(Object.values(data.species).map(({ kind }) => kind));
    return KINDS.filter(({ id }) => there.has(id) && !without.includes(id));
  }, [data, without]);

  const entries = useMemo(() => {
    const query = searchKey(search);
    // One letter would match nearly every ability, so those need a little more.
    const traits = query.length < 2 ? new Set() : new Set([...Object.entries(data.abilities), ...Object.entries(data.moves).map(([id, { ja }]) => [id, ja])]
      .filter(([, ja]) => searchKey(ja).startsWith(query)).map(([id]) => id));
    const megaAbilities = (id) => Object.values(data.items).flatMap(({ mega }) => (mega?.[id] ? [data.megas[mega[id]].ability] : []));
    const has = (id, species) => traits.size > 0 && [...traitsOf(species), ...megaAbilities(id)].some((entry) => traits.has(entry));
    const list = Object.entries(data.species).filter(([id, species]) =>
      (!query || searchKey(species.ja).includes(query) || species.name.toLowerCase().includes(query) || has(id, species)) &&
      (!type || species.types.includes(type)) && (!megaOnly || megaSpecies.has(id)) && (!generation || species.gen === Number(generation)) &&
      !without.includes(species.kind) && isInView(species.kind, views));
    return inOrder(list, sort, places);
  }, [data, search, type, sort, megaOnly, megaSpecies, places, generation, without, views]);
  // The list by usage stops at those that are used. In any other order somebody
  // would be missing from the place where they are looked for.
  const viewed = Object.values(views);
  const searching = search.trim() !== '' || type !== '' || megaOnly || generation !== '' || viewed.includes('only');
  const narrowed = searching || viewed.includes('without');
  const shown = sort !== USAGE || searching || everyone ? entries : entries.filter(([id]) => places.has(id) || isOriginal(data, id));
  const originals = shown.filter(([id]) => isOriginal(data, id)).length;

  function clear() {
    setSearch('');
    setType('');
    setMegaOnly(false);
    setGeneration('');
    setViews(ALL_KINDS);
  }

  return (
    <section className="species-picker" aria-label="ポケモンを選ぶ">
      <div className="filter-bar">
        <input type="search" aria-label="名前、特性、技で検索" placeholder="名前、特性、技で検索" value={search}
          onChange={(event) => setSearch(event.target.value)} />
        <select aria-label="タイプで絞り込む" value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">すべてのタイプ</option>
          {TYPES.map((id) => <option key={id} value={id}>{typeJa(id)}</option>)}
        </select>
        <select aria-label="世代で絞り込む" value={generation} onChange={(event) => setGeneration(event.target.value)}>
          <option value="">すべての世代</option>
          {GENERATIONS.map((number) => <option key={number} value={number}>第{number}世代</option>)}
        </select>
        <select aria-label="並び順" value={sort} onChange={(event) => setSort(event.target.value)}>
          {ORDERS.filter(({ id }) => id !== USAGE || data.rank).map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
        <label className="filter-check">
          <input type="checkbox" checked={megaOnly} onChange={(event) => setMegaOnly(event.target.checked)} />
          メガシンカできる
        </label>
      </div>
      {kinds.length > 0 && (
        <div className="picker-kinds" role="group" aria-label="一覧に出す分類">
          <KindSwitches kinds={kinds} stateOf={(kind) => views[kind]} onPress={(kind) => setViews({ ...views, [kind]: NEXT_VIEW[views[kind]] })} />
          <p>押すたびに、あり→なし→だけ。変わるのはこの一覧だけで、おまかせ編成やCPUのチームは変わりません。</p>
        </div>
      )}
      <div className="picker-found">
        <p className="picker-count" role="status">{shown.length < entries.length ? `${originals > 0 ? `オリジナル${originals}体と、` : ''}対戦でよく使われる${shown.length - originals}匹。ほかの${entries.length - shown.length}匹は検索や絞り込み、ほかの並び順で` : `${entries.length}匹`}</p>
        <button type="button" className="stats-button" aria-pressed={allStats} onClick={() => { setAllStats(!allStats); keepAllStats(!allStats); }}>種族値を{allStats ? '隠す' : '見る'}</button>
        {narrowed && <button type="button" onClick={clear}>絞り込みを解除</button>}
      </div>
      <div className="species-grid">
        {shown.map(([id, species]) => {
          const taken = numbers.has(species.num);
          const original = isOriginal(data, id);
          const crowded = original && noOriginals;
          const note = taken ? 'チームにいます' : crowded ? `オリジナルは${data.originals.perTeam}体まで` : `${original ? `${kindJa(species.kind)}・` : ''}${numbersOf(species, sort)}${megaSpecies.has(id) ? '・メガ' : ''}`;
          return (
            <button type="button" key={id} className="species-card" disabled={full || taken || crowded} onClick={() => onPick(id)}>
              <PokemonSprite sprite={species.sprite} size={64} />
              <span className="species-text">
                <strong>{species.ja}</strong>
                <span className="type-badges">{species.types.map((entry) => <TypeBadge key={entry} type={entry} />)}</span>
                <small>{note.split('・').map((part, index, parts) => <span key={part}>{part}{index < parts.length - 1 && '・'}</span>)}</small>
                {allStats && <span className="card-stats">{STATS.map(({ id: stat, label }, index) => <Fragment key={stat}><span>{label}</span><b>{species.stats[index]}</b></Fragment>)}</span>}
              </span>
            </button>
          );
        })}
        {shown.length < entries.length && <button type="button" className="show-everyone" onClick={() => setEveryone(true)}>全部の{entries.length}匹を表示</button>}
        {entries.length === 0 && <p className="picker-empty">当てはまるポケモンがいません。</p>}
      </div>
    </section>
  );
}
