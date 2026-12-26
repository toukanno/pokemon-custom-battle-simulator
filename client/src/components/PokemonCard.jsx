import { nameJa } from '../utils/ja';
import TypeBadge from './TypeBadge';
import PokemonSprite from './PokemonSprite';

const STAT_LABELS = {
  hp: 'HP',
  attack: '攻撃',
  defense: '防御',
  specialAttack: '特攻',
  specialDefense: '特防',
  speed: '素早さ',
};

const STAT_COLORS = {
  hp: '#68d391',
  attack: '#fc8181',
  defense: '#f6e05e',
  specialAttack: '#90cdf4',
  specialDefense: '#b794f4',
  speed: '#f687b3',
};

const MAX_STAT = 160; // for bar scaling

export default function PokemonCard({ pokemon, isSelected, isDisabled, onClick }) {
  const cls = [
    'pokemon-card',
    isSelected && 'selected',
    isDisabled && 'disabled',
  ].filter(Boolean).join(' ');

  return (
    <button type="button" className={cls} aria-pressed={isSelected} disabled={isDisabled} onClick={onClick}>
      {isSelected && <span className="check-mark">&#10003;</span>}
      <PokemonSprite species={pokemon.id} />
      <span className="pokemon-name">{nameJa(pokemon.name)}</span>
      <span className="type-badges">
        {pokemon.types.map((t) => (
          <TypeBadge key={t} type={t} />
        ))}
      </span>
      <span className="stat-total">
        種族値合計 <strong>{pokemon.baseStatTotal}</strong>
      </span>
      <span className="mini-stats">
        {Object.entries(pokemon.baseStats).map(([key, val]) => (
          <StatRow key={key} label={STAT_LABELS[key]} value={val} color={STAT_COLORS[key]} />
        ))}
      </span>
    </button>
  );
}

function StatRow({ label, value, color }) {
  const pct = Math.min((value / MAX_STAT) * 100, 100);
  return (
    <>
      <span className="stat-label">{label}</span>
      <span className="stat-bar">
        <span
          className="stat-bar-fill"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </span>
      <span className="stat-value">{value}</span>
    </>
  );
}
