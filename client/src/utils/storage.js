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
const MATCH_VERSION = 1; // raise it when a response changes in a way the screens can't show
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

/** Saves one slot. The others are read again first, because another tab may have changed them. */
export function storeTeam(slot, team) {
  const { teams } = readTeams();
  write(TEAMS, { selected: slot, teams: teams.map((entry, index) => (index === slot ? team : entry)) });
}

export const storeSelected = (selected) => write(TEAMS, { ...readTeams(), selected });

/** Calls back when another tab has saved a team. Returns how to stop. */
export function watchTeams(callback) {
  const listen = ({ key }) => { if (key === TEAMS) callback(readTeams().teams); };
  window.addEventListener('storage', listen);
  return () => window.removeEventListener('storage', listen);
}

/**
 * The unfinished match, so that a reload or a phone closing the tab doesn't
 * lose it. The last response holds everything needed to go on; what was
 * already played isn't shown again.
 */
export function storeMatch(regulation, id, match, team) {
  write(MATCH, { version: MATCH_VERSION, regulation, id, match: { ...match, events: [] }, team });
}

/** Forgets the match, unless another tab has started its own since. */
export function forgetMatch(id) {
  if (id === undefined || read(MATCH)?.id === id) write(MATCH, null);
}

export function readMatch(regulation) {
  const saved = read(MATCH);
  const usable = saved?.version === MATCH_VERSION && saved.regulation === regulation && typeof saved.match?.battleId === 'string' &&
    (saved.match.options || saved.match.result) && saved.match.view && Array.isArray(saved.team);
  return usable ? saved : null;
}
