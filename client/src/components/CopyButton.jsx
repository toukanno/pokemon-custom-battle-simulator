import { useState } from 'react';

/** Copies what `read` gives, and says so in its own words. */
export default function CopyButton({ read, children }) {
  const [state, setState] = useState(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(read());
      setState('コピーしました');
    } catch {
      setState('コピーできませんでした');
    }
    setTimeout(() => setState(null), 2500);
  }

  return <button type="button" className="secondary" onClick={copy}><span role="status">{state ?? children}</span></button>;
}
