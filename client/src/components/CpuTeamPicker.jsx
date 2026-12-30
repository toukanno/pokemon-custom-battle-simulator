/** Gives the other side one of the saved teams instead of one that is made up. `isBarred(team)` tells which ones the match can't take. */
export default function CpuTeamPicker({ label, teams, min, isBarred, value, onChange, disabled }) {
  return (
    <label className="cpu-team">
      {label}
      <select value={value ?? ''} disabled={disabled} onChange={(event) => onChange(event.target.value === '' ? null : Number(event.target.value))}>
        <option value="">おまかせ（毎回変わる）</option>
        {teams.map((team, index) => (
          <option key={index} value={index} disabled={team.length < min || isBarred(team)}>
            保存したチーム{index + 1}{team.length === 0 ? '（空き）' : team.length < min ? `（${team.length}匹では足りない）` : isBarred(team) ? '（使えないポケモンがいる）' : `（${team.length}匹）`}
          </option>
        ))}
      </select>
    </label>
  );
}
