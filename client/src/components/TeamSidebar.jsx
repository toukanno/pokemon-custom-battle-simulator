import { nameJa } from '../utils/ja';
import TypeBadge from './TypeBadge';
import PokemonSprite from './PokemonSprite';
import { getTypeCoverage } from '../utils/moveScoring';
import TYPE_COLORS from '../utils/typeColors';

const MAX_TEAM = 3;

export default function TeamSidebar({ team, allMoves, onRemove, onEditMoves, onStartBattle, loadingMatch }) {
  // Gather all move types across the team for coverage
  const allMoveTypes = [];
  for (const member of team) {
    for (const moveId of member.moves) {
      const move = allMoves[moveId];
      if (move && move.type) allMoveTypes.push(move.type);
    }
  }
  const coverage = getTypeCoverage(allMoveTypes);
  const allTypes = Object.keys(TYPE_COLORS);
  const isReady = team.length === MAX_TEAM && team.every((m) => m.moves.length > 0);

  return (
    <div className="sidebar">
      <h2>自分のチーム ({team.length}/{MAX_TEAM})</h2>

      {Array.from({ length: MAX_TEAM }).map((_, i) => {
        const member = team[i];
        if (!member) {
          return (
            <div key={i} className="sidebar-slot empty">
              枠 {i + 1}：ポケモンを選択
            </div>
          );
        }
        return (
          <div key={member.id} className="sidebar-slot">
            <div className="slot-header">
              <span className="slot-name"><PokemonSprite species={member.id} size={32} />{nameJa(member.name)}</span>
              <button className="remove-btn" onClick={() => onRemove(member.id)}>
                外す
              </button>
            </div>
            <div className="type-badges" style={{ marginBottom: 4 }}>
              {member.types.map((t) => (
                <TypeBadge key={t} type={t} />
              ))}
            </div>
            <div className="slot-moves">
              {member.moves.length === 0 ? (
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>技なし</span>
              ) : (
                member.moves.map((moveId) => {
                  const move = allMoves[moveId];
                  return move ? (
                    <TypeBadge key={moveId} type={move.type} />
                  ) : null;
                })
              )}
            </div>
            <button className="edit-moves-btn" onClick={() => onEditMoves(member.id)}>
              技を変更 ({member.moves.length}/4)
            </button>
          </div>
        );
      })}

      {team.length > 0 && (
        <div className="coverage-section">
          <h3>攻撃範囲</h3>
          <div className="coverage-types">
            {allTypes.map((type) => (
              <TypeBadge
                key={type}
                type={type}
                className={coverage.covered.includes(type) ? '' : 'uncovered'}
              />
            ))}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 6 }}>
            {coverage.covered.length}/{coverage.total}タイプに効果ばつぐん
          </div>
        </div>
      )}

      <div className="start-battle-btn">
        <button type="button" disabled={!isReady || loadingMatch} onClick={onStartBattle}>
          {loadingMatch ? '対戦を準備中…' : '対戦開始'}
        </button>
      </div>
    </div>
  );
}
