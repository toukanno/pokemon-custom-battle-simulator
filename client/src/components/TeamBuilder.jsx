import { nameJa, typeJa } from '../utils/ja';
import { useState, useMemo } from 'react';
import PokemonCard from './PokemonCard';
import MoveSelector from './MoveSelector';
import TeamSidebar from './TeamSidebar';
import { autoSelectMoves } from '../utils/moveScoring';

const MAX_TEAM = 3;

function sampleOpponents(pokedex, selectedIds) {
  const unselected = pokedex.filter((pokemon) => !selectedIds.includes(pokemon.id));
  const pool = [...unselected, ...pokedex.filter((pokemon) => selectedIds.includes(pokemon.id))];
  const length = Math.min(unselected.length, MAX_TEAM);
  for (let i = 0; i < length; i += 1) {
    const index = i + Math.floor(Math.random() * (unselected.length - i));
    [pool[i], pool[index]] = [pool[index], pool[i]];
  }
  return pool.slice(0, MAX_TEAM);
}

export default function TeamBuilder({ pokedex, allMoves, onStartBattle, loadingMatch }) {
  const [team, setTeam] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [editingPokemonId, setEditingPokemonId] = useState(null);

  // All unique types from the pokedex
  const allTypes = useMemo(() => {
    const types = new Set();
    pokedex.forEach((p) => p.types.forEach((t) => types.add(t)));
    return [...types].sort();
  }, [pokedex]);

  // Filtered + sorted pokemon list
  const filteredPokemon = useMemo(() => {
    let list = [...pokedex];

    if (search) {
      const q = search.trim().toLowerCase().replace(/[ぁ-ゖ]/g, (char) => String.fromCharCode(char.charCodeAt(0) + 96));
      list = list.filter((p) => p.name.toLowerCase().includes(q) || nameJa(p.name).includes(q));
    }

    if (typeFilter) {
      list = list.filter((p) => p.types.includes(typeFilter));
    }

    switch (sortBy) {
      case 'name':
        list.sort((a, b) => nameJa(a.name).localeCompare(nameJa(b.name), "ja"));
        break;
      case 'bst':
        list.sort((a, b) => b.baseStatTotal - a.baseStatTotal);
        break;
      case 'type':
        list.sort((a, b) => a.types[0].localeCompare(b.types[0]));
        break;
    }

    return list;
  }, [pokedex, search, typeFilter, sortBy]);

  const selectedIds = team.map((m) => m.id);

  function handleSelectPokemon(pokemon) {
    if (selectedIds.includes(pokemon.id)) {
      // Deselect
      setTeam((prev) => prev.filter((m) => m.id !== pokemon.id));
      return;
    }
    if (team.length >= MAX_TEAM) return;

    // Auto-select best moves
    const defaultMoves = autoSelectMoves(allMoves, pokemon.types);
    setTeam((prev) => [
      ...prev,
      { id: pokemon.id, name: pokemon.name, types: pokemon.types, moves: defaultMoves },
    ]);
  }

  function handleRemove(pokemonId) {
    setTeam((prev) => prev.filter((m) => m.id !== pokemonId));
  }

  function handleEditMoves(pokemonId) {
    setEditingPokemonId(pokemonId);
  }

  function handleConfirmMoves(moves) {
    setTeam((prev) =>
      prev.map((m) => (m.id === editingPokemonId ? { ...m, moves } : m))
    );
    setEditingPokemonId(null);
  }

  function handleStartBattle() {
    // Build team config for the API
    const playerTeam = team.map((m) => ({
      species: m.id,
      moves: m.moves,
    }));

    const opponentTeam = sampleOpponents(pokedex, selectedIds).map((pokemon) => ({
      species: pokemon.id,
      moves: autoSelectMoves(allMoves, pokemon.types),
    }));

    onStartBattle(playerTeam, opponentTeam);
  }

  const editingMember = team.find((m) => m.id === editingPokemonId);
  const editingPokemon = editingMember
    ? pokedex.find((p) => p.id === editingMember.id)
    : null;

  return (
    <div className="team-builder">
      <div className="main-panel">
        <div className="filter-bar">
          <input
            type="text"
            aria-label="ポケモン名で検索"
            placeholder="ポケモン名で検索"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select aria-label="タイプで絞り込む" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">すべてのタイプ</option>
            {allTypes.map((t) => (
              <option key={t} value={t}>{typeJa(t)}</option>
            ))}
          </select>
          <select aria-label="並び順" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="name">名前順</option>
            <option value="bst">種族値合計順</option>
            <option value="type">タイプ順</option>
          </select>
        </div>

        <div className="pokemon-grid">
          {filteredPokemon.map((p) => (
            <PokemonCard
              key={p.id}
              pokemon={p}
              isSelected={selectedIds.includes(p.id)}
              isDisabled={!selectedIds.includes(p.id) && team.length >= MAX_TEAM}
              onClick={() => handleSelectPokemon(p)}
            />
          ))}
        </div>
      </div>

      <TeamSidebar
        team={team}
        allMoves={allMoves}
        onRemove={handleRemove}
        onEditMoves={handleEditMoves}
        onStartBattle={handleStartBattle}
        loadingMatch={loadingMatch}
      />

      {editingPokemon && (
        <MoveSelector
          pokemon={editingPokemon}
          allMoves={allMoves}
          initialMoves={editingMember.moves}
          onConfirm={handleConfirmMoves}
          onClose={() => setEditingPokemonId(null)}
        />
      )}
    </div>
  );
}
