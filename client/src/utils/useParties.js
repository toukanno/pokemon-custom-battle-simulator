import { useEffect, useState } from 'react';
import { PARTIES_MAX, cleanPartyName, freeName, newParty } from './parties';
import { readParties, storeParties, watchParties } from './storage';

const NOT_KEPT = '保存できませんでした。ブラウザの空きがないか、保存が止められています（プライベートブラウズなど）。いらないパーティを消すか、「チームを文字で書き出す」で控えてください。';

/**
 * The saved parties, what can be done with them, and what was done last:
 * { text, failed, undo, passing }, where a passing one ends with the next change
 * of the team. The stored list is read again before each change,
 * because another tab may have changed it.
 */
export default function useParties() {
  const [parties, setParties] = useState(readParties);
  const [notice, setNotice] = useState(null);
  useEffect(() => watchParties(setParties), []);

  /** `edit` turns the stored list into the new one, and `back` turns it back. Returns whether it was kept. */
  function change(edit, text, back = null, onUndo = null) {
    const next = edit(readParties());
    if (!storeParties(next)) {
      setNotice({ text: NOT_KEPT, failed: true });
      return false;
    }
    setParties(next);
    // What can't be taken back is old news once the team is changed.
    setNotice({ text, passing: !back, undo: back && (() => { if (change(back, '元に戻しました。')) onUndo?.(); }) });
    return true;
  }
  const put = (party) => (list) => list.map((entry) => (entry.id === party.id ? party : entry));
  const without = (ids) => (list) => list.filter(({ id }) => !ids.includes(id));
  const hasRoom = (wanted = 1) => {
    if (readParties().length + wanted <= PARTIES_MAX) return true;
    setNotice({ text: `保存できるのは${PARTIES_MAX}個までです。いらないパーティを消してください。`, failed: true });
    return false;
  };

  /** Adds parties, the newest first: [{ name, content }]. Returns their ids, or null if they weren't kept. */
  function add(entries) {
    if (!hasRoom(entries.length)) return null;
    const made = entries.map(({ name, content }) => newParty(name, content));
    const text = made.length === 1 ? `「${made[0].name}」を保存しました。` : `${made.length}個のパーティを保存しました。`;
    return change((list) => [...made, ...list], text) ? made.map(({ id }) => id) : null;
  }

  /** Puts a team in the place of what a party held. Returns its id: a new one if it was deleted meanwhile. */
  function overwrite(party, content, onUndo) {
    const old = readParties().find(({ id }) => id === party.id);
    if (!old) return add([{ name: party.name, content }])?.[0] ?? null;
    return change(put({ ...old, ...content }), `「${old.name}」に上書きしました。`, put(old), onUndo) ? old.id : null;
  }

  function copy(party) {
    if (!hasRoom()) return;
    const { id: _, name: __, ...content } = party;
    const made = newParty(freeName(`${party.name} コピー`, readParties()), { ...content, at: Date.now() });
    change((list) => {
      const index = list.findIndex(({ id }) => id === party.id);
      return list.toSpliced(index + 1, 0, made);
    }, `「${made.name}」を作りました。`, without([made.id]));
  }

  function rename(party, text) {
    const name = cleanPartyName(text);
    if (name === '' || name === party.name) return true;
    const free = freeName(name, readParties().filter(({ id }) => id !== party.id));
    const to = (value) => (list) => list.map((entry) => (entry.id === party.id ? { ...entry, name: value } : entry));
    return change(to(free), `名前を「${free}」に変えました。`, to(party.name));
  }

  function remove(party) {
    const index = readParties().findIndex(({ id }) => id === party.id);
    change(without([party.id]), `「${party.name}」を消しました。`, (list) => (list.some(({ id }) => id === party.id) ? list : list.toSpliced(Math.max(0, index), 0, party)));
  }

  return { parties, notice, setNotice, add, overwrite, copy, rename, remove };
}
