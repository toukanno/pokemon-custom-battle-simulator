/** バケモノ解禁戦: whether the CPU brings two monsters of its own. */
export default function MonsterSwitch({ on, barred, onChange, disabled }) {
  return (
    <div className={`monster-switch ${on ? 'is-on' : ''}`}>
      <label>
        <input type="checkbox" role="switch" checked={on} disabled={disabled || barred} onChange={({ target }) => onChange(target.checked)} />
        バケモノ解禁戦
      </label>
      <p>{barred ? '「特別なポケモン」のオリジナルかオリジナル伝説級を「あり」にすると遊べる。'
        : on ? '相手に、種族値の合計1000〜1530のオリジナルが必ず2体。名前もタイプも毎回変わる。自分もバケモノを入れて挑もう。おまかせなら自分にも2体入る。'
          : 'CPUも、種族値の合計1000超えのオリジナルを2体出してくる。'}</p>
    </div>
  );
}
