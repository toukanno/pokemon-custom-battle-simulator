/** Opens the quiz, and says how it went so far. */
export default function QuizCard({ answers, onOpen, busy }) {
  const list = Object.values(answers);
  return (
    <section className="challenge-card" aria-label="この場面、どうする？">
      <div>
        <h3>この場面、どうする？{list.length > 0 && <small>{list.length}問中{list.filter(Boolean).length}問正解</small>}</h3>
        <p>対戦の途中から、一番勝てる手を当てる問題。答えは勝率で出る。</p>
      </div>
      <div className="challenge-buttons"><button type="button" className="secondary" disabled={busy} onClick={onOpen}>問題を解く</button></div>
    </section>
  );
}
