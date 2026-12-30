const KEY = 'champions-pace';
// How fast a turn is shown. The clock starts after it, so nobody gains or loses thinking time.
export const PACES = [{ id: 0.7, label: 'ゆっくり' }, { id: 1, label: 'ふつう' }, { id: 1.6, label: '速い' }, { id: 2.6, label: 'とても速い' }];

function read() {
  try {
    const saved = Number(localStorage.getItem(KEY));
    return PACES.some(({ id }) => id === saved) ? saved : 1;
  } catch {
    return 1;
  }
}

/** Shared by the battle, its effects and the style sheets, which read it while a turn is going on. */
export const pace = {
  current: read(),
  change(next) {
    pace.current = next;
    document.documentElement.style.setProperty('--pace', next);
    try {
      localStorage.setItem(KEY, String(next));
    } catch {
      // Private browsing can refuse storage; it holds for this visit.
    }
  },
};
