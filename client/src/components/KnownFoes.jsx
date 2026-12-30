import PokemonSprite from './PokemonSprite';
import { typeJa } from '../utils/ja';

/** What earlier games of a series showed of the opponent's team. */
export default function KnownFoes({ data, team, known }) {
  const seen = team.map((member, index) => ({ member, index, set: known[index] })).filter(({ set }) => set);
  if (seen.length === 0) return null;
  return (
    <div className="known-foes">
      <h4>前の試合で見えたもの</h4>
      <ul>
        {seen.map(({ member, index, set }) => (
          <li key={index}>
            <PokemonSprite sprite={member.sprite} size={36} />
            <span>
              <strong>{member.ja}</strong>
              <small>{[data.items[set.item]?.ja, data.abilities[set.ability], set.tera && `テラス ${typeJa(set.tera)}`].filter(Boolean).join('・') || '持ち物と特性はまだ不明'}</small>
              <small>{set.moves.map((id) => data.moves[id]?.ja).filter(Boolean).join('・') || '技はまだ不明'}</small>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
