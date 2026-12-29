import { TEAM_SIZE } from '../utils/champions';

/** Lets the CPU play one of the saved teams instead of making up its own. */
export default function CpuTeamPicker({ teams, value, onChange, disabled }) {
  return (
    <label className="cpu-team">
      CPUのチーム
      <select value={value ?? ''} disabled={disabled} onChange={(event) => onChange(event.target.value === '' ? null : Number(event.target.value))}>
        <option value="">おまかせ（毎回変わる）</option>
        {teams.map((team, index) => (
          <option key={index} value={index} disabled={team.length < TEAM_SIZE.min}>
            保存したチーム{index + 1}{team.length === 0 ? '（空き）' : team.length < TEAM_SIZE.min ? `（${team.length}匹では足りない）` : `（${team.length}匹）`}
          </option>
        ))}
      </select>
    </label>
  );
}
