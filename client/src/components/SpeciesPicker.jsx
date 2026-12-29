import { useMemo, useState } from 'react';
import PokemonSprite from './PokemonSprite';
import TypeBadge from './TypeBadge';
import { TYPES, searchKey, typeJa } from '../utils/ja';

const total = (species) => species.stats.reduce((sum, value) => sum + value, 0);

export default function SpeciesPicker({ data, team, onPick }) {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [sort, setSort] = useState('number');
  const [megaOnly, setMegaOnly] = useState(false);

  const megaSpecies = useMemo(() => new Set(Object.values(data.items).flatMap(({ mega }) => Object.keys(mega ?? {}))), [data]);
  const numbers = new Set(team.map(({ species }) => data.species[species].num));
  const full = team.length >= 6;

  const entries = useMemo(() => {
    const query = searchKey(search);
    // One letter would match nearly every ability, so those need a little more.
    const traits = query.length < 2 ? new Set() : new Set([...Object.entries(data.abilities), ...Object.entries(data.moves).map(([id, { ja }]) => [id, ja])]
      .filter(([, ja]) => searchKey(ja).startsWith(query)).map(([id]) => id));
    const megaAbilities = (id) => Object.values(data.items).flatMap(({ mega }) => (mega?.[id] ? [data.megas[mega[id]].ability] : []));
    const has = (id, species) => traits.size > 0 && [...species.abilities, ...species.moves, ...megaAbilities(id)].some((entry) => traits.has(entry));
    const list = Object.entries(data.species).filter(([id, species]) =>
      (!query || searchKey(species.ja).includes(query) || species.name.toLowerCase().includes(query) || has(id, species)) &&
      (!type || species.types.includes(type)) && (!megaOnly || megaSpecies.has(id)));
    if (sort === 'total') list.sort(([, a], [, b]) => total(b) - total(a));
    else if (sort === 'speed') list.sort(([, a], [, b]) => b.stats[5] - a.stats[5]);
    else if (sort === 'name') list.sort(([, a], [, b]) => a.ja.localeCompare(b.ja, 'ja'));
    else list.sort(([, a], [, b]) => a.num - b.num);
    return list;
  }, [data, search, type, sort, megaOnly, megaSpecies]);

  return (
    <section className="species-picker" aria-label="ポケモンを選ぶ">
      <div className="filter-bar">
        <input type="search" aria-label="名前、特性、技で検索" placeholder="名前、特性、技で検索" value={search}
          onChange={(event) => setSearch(event.target.value)} />
        <select aria-label="タイプで絞り込む" value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">すべてのタイプ</option>
          {TYPES.map((id) => <option key={id} value={id}>{typeJa(id)}</option>)}
        </select>
        <select aria-label="並び順" value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="number">図鑑順</option>
          <option value="name">名前順</option>
          <option value="total">種族値合計順</option>
          <option value="speed">素早さ順</option>
        </select>
        <label className="filter-check">
          <input type="checkbox" checked={megaOnly} onChange={(event) => setMegaOnly(event.target.checked)} />
          メガシンカできる
        </label>
      </div>
      <p className="picker-count" role="status">{entries.length}匹</p>
      <div className="species-grid">
        {entries.map(([id, species]) => {
          const taken = numbers.has(species.num);
          return (
            <button type="button" key={id} className="species-card" disabled={full || taken} onClick={() => onPick(id)}>
              <PokemonSprite sprite={species.sprite} size={64} />
              <span className="species-text">
                <strong>{species.ja}</strong>
                <span className="type-badges">{species.types.map((entry) => <TypeBadge key={entry} type={entry} />)}</span>
                <small>{taken ? 'チームにいます' : `合計 ${total(species)}・素早さ ${species.stats[5]}${megaSpecies.has(id) ? '・メガ' : ''}`}</small>
              </span>
            </button>
          );
        })}
        {entries.length === 0 && <p className="picker-empty">当てはまるポケモンがいません。</p>}
      </div>
    </section>
  );
}
