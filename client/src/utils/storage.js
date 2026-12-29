// Private browsing can refuse storage. Everything still works for that visit.

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // See above.
  }
}

const TEAM = 'champions-team';
const MATCH = 'champions-match';

export const readTeam = () => read(TEAM);
export const storeTeam = (team) => write(TEAM, team);

/**
 * The unfinished match, so that a reload or a phone closing the tab doesn't
 * lose it. The last response holds everything needed to go on; what was
 * already played isn't shown again.
 */
export function storeMatch(regulation, match, team) {
  write(MATCH, match && !match.result ? { regulation, match: { ...match, events: [] }, team } : null);
}

export function readMatch(regulation) {
  const saved = read(MATCH);
  const usable = saved?.regulation === regulation && typeof saved?.match?.battleId === 'string' && saved.match.options && saved.match.view && Array.isArray(saved.team);
  return usable ? saved : null;
}
