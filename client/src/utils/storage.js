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

const TEAMS = 'champions-teams';
const MATCH = 'champions-match';
const ONLY_TEAM = 'champions-team'; // from before there were several

export const TEAM_SLOTS = 6;

/** The saved teams, one per slot, and which one was open. They still need checking. */
export function readTeams() {
  const saved = read(TEAMS) ?? { teams: [read(ONLY_TEAM)] };
  const teams = Array.isArray(saved.teams) ? saved.teams : [];
  return {
    selected: Number.isInteger(saved.selected) && saved.selected >= 0 && saved.selected < TEAM_SLOTS ? saved.selected : 0,
    teams: Array.from({ length: TEAM_SLOTS }, (_, index) => teams[index] ?? []),
  };
}

export const storeTeams = (selected, teams) => write(TEAMS, { selected, teams });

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
