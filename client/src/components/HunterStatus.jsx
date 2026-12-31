import PokemonSprite from './PokemonSprite';
import TypeBadge from './TypeBadge';
import { infoOf, statsText } from '../utils/originals';

/** The one that is raised in 捕食モード, as it is now. */
export default function HunterStatus({ data, member, size = 72 }) {
  const { ja, sprite, types } = infoOf(data, member);
  return (
    <div className="hunter-status">
      <PokemonSprite sprite={sprite} size={size} />
      <div>
        <strong>{ja}</strong> <span className="type-badges">{types.map((type) => <TypeBadge key={type} type={type} />)}</span>
        <small>種族値 {statsText(member.baseStats)}</small>
        <small>特性 {data.abilities[member.ability]}</small>
        <small>{member.moves.map((id) => data.moves[id].ja).join('・')}</small>
      </div>
    </div>
  );
}
