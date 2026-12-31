/** Switches between the six places where teams are put together. */
export default function TeamTabs({ teams, selected, onSelect, disabled }) {
  return (
    <div className="team-tabs" role="group" aria-label="編集するチーム">
      {teams.map((team, index) => (
        <button key={index} type="button" aria-pressed={index === selected} disabled={disabled} onClick={() => onSelect(index)}>
          <span className="tab-word">チーム</span>{index + 1}<small>{team.length > 0 ? `${team.length}匹` : '空き'}</small>
        </button>
      ))}
    </div>
  );
}
