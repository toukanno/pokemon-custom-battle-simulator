import { useEffect, useRef, useState } from 'react';
import { STATS } from '../utils/champions';
import { sumOf } from '../utils/originals';

// Longer bars than this would leave next to nothing of the usual ones. Few stats go beyond it.
const FULL = 180;
const Bar = ({ value }) => <span className="stat-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (value / FULL) * 100)}%` }} /></span>;

/** The six of one form with their total. With `before`, also what each gains or loses. */
export function StatBars({ title, stats, before = null }) {
  const change = (value, old) => {
    const by = before ? value - old : 0;
    return before && <small className={by > 0 ? 'up' : by < 0 ? 'down' : ''}>{by > 0 ? `+${by}` : by < 0 ? `−${-by}` : ''}</small>;
  };
  return (
    <section className={`stat-bars ${before ? 'changed' : ''}`}>
      <h4>{title}</h4>
      <dl>
        {STATS.map(({ id, label }, index) => (
          <div key={id}><dt>{label}</dt><dd><b>{stats[index]}</b>{change(stats[index], before?.[index])}<Bar value={stats[index]} /></dd></div>
        ))}
        <div className="stat-total"><dt>合計</dt><dd><b>{sumOf(stats)}</b>{change(sumOf(stats), before && sumOf(before))}</dd></div>
      </dl>
    </section>
  );
}

/** Several Pokémon under each other, to compare them. */
export function StatTable({ title, rows }) {
  return (
    <table className="stat-table">
      <caption>{title}</caption>
      <thead><tr><th scope="col"><span className="visually-hidden">ポケモン</span></th>{STATS.map(({ id, label }) => <th key={id} scope="col">{label}</th>)}<th scope="col">合計</th></tr></thead>
      <tbody>
        {rows.map(({ key, ja, stats, mega }) => (
          <tr key={key} className={mega ? 'mega' : ''}>
            <th scope="row">{ja}</th>
            {stats.map((value, index) => <td key={STATS[index].id}>{value}<Bar value={value} /></td>)}
            <td>{sumOf(stats)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A button that opens base stats over the screen. */
export default function BaseStatsButton({ title, label = '種族値', className = '', children }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>{label}</button>
      {open && <BaseStatsDialog title={title} onClose={() => setOpen(false)}>{children}</BaseStatsDialog>}
    </>
  );
}

function BaseStatsDialog({ title, onClose, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    // The browser gives the keyboard back to the button once the dialog is closed.
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog ref={dialog} className="move-dialog stats-dialog" aria-label={title} onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
      <header>
        <h3>{title}</h3>
        <button type="button" className="dialog-close" aria-label="閉じる" onClick={onClose}>×</button>
      </header>
      <div className="stats-body">{children}</div>
    </dialog>
  );
}
