import { useState } from 'react';
import { readTeamText, teamToText, teamsToText } from '../utils/teamText';

/** Shows the teams as text, to copy or to paste over. */
export default function TeamText({ data, teams, slot, onLoad, busy }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [notes, setNotes] = useState([]);

  function show(next) {
    setText(next);
    setNotes([]);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setNotes(['コピーしました。']);
    } catch {
      setNotes(['コピーできませんでした。上の文字を選んでコピーしてください。']);
    }
  }

  function load() {
    const { errors, teams: found, changes } = readTeamText(data, text);
    if (errors) {
      setNotes([...errors.slice(0, 5), ...(errors.length > 5 ? [`ほか${errors.length - 5}か所`] : []), ...(data.tera ? [] : ['チャンピオンズにいないポケモンは「全ポケモン」にすると読み込めます。'])]);
      return;
    }
    // Without a number it goes where the visitor is.
    onLoad(found.map((entry) => ({ ...entry, slot: entry.slot ?? slot })));
    setNotes([`読み込みました（${found.map((entry) => `チーム${(entry.slot ?? slot) + 1}：${entry.team.length}匹`).join('、')}）。`,
      ...(changes.length ? [`ルールで使えないため外したもの：${changes.slice(0, 6).join('、')}${changes.length > 6 ? ' など' : ''}`] : [])]);
  }

  return (
    <details className="team-text" open={open} onToggle={({ currentTarget }) => {
      if (currentTarget.open && !open) show(teamToText(data, teams[slot]));
      setOpen(currentTarget.open);
    }}>
      <summary>チームを文字で書き出す・読み込む</summary>
      <p>チームと保存したパーティは、このブラウザの中だけにあります。iPhoneのSafariは7日間開かないと消すことがあるので、ここでコピーして残すか、ホーム画面に追加して使ってください。ホーム画面のほうは保存が別なので、チームは文字で移せます。</p>
      <div className="team-text-buttons">
        <button type="button" onClick={() => show(teamToText(data, teams[slot]))}>チーム{slot + 1}を書き出す</button>
        <button type="button" onClick={() => show(teamsToText(data, teams))}>全チームを書き出す</button>
      </div>
      <textarea aria-label="チームの文字" rows={9} value={text} spellCheck={false} placeholder="ここに貼り付けて読み込めます" onChange={(event) => show(event.target.value)} />
      <div className="team-text-buttons">
        <button type="button" disabled={!text} onClick={copy}>コピー</button>
        <button type="button" disabled={busy || !text.trim()} onClick={load}>読み込む</button>
      </div>
      <div role="status">{notes.map((note) => <p key={note}>{note}</p>)}</div>
    </details>
  );
}
