import { knownKinds } from './kinds.js';
import { DEFAULT_POOL, POOLS } from './pools.js';
import { RANDOM_STAGE, STAGES } from './stages.js';
import { styleOf } from './styles.js';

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
const POOL = 'champions-pool';
const STAGE = 'champions-stage';
const STYLE = 'champions-style';
const RIVAL = 'champions-rival';
// Each pool has its own teams, so nothing is lost by going from one to the other.
const teamsKey = (pool) => (pool === DEFAULT_POOL ? TEAMS : `${TEAMS}-${pool}`);
const MATCH = 'champions-match';
const MATCH_VERSION = 1; // raise it when a response changes in a way the screens can't show
const ONLY_TEAM = 'champions-team'; // from before there were several

export const TEAM_SLOTS = 6;

/** The saved teams, one per slot, and which one was open. They still need checking. */
export function readTeams(pool = DEFAULT_POOL) {
  // The other pool starts from the same teams: everything in them can be used there too.
  const saved = read(teamsKey(pool)) ?? read(TEAMS) ?? { teams: [read(ONLY_TEAM)] };
  const teams = Array.isArray(saved.teams) ? saved.teams : [];
  return {
    selected: Number.isInteger(saved.selected) && saved.selected >= 0 && saved.selected < TEAM_SLOTS ? saved.selected : 0,
    teams: Array.from({ length: TEAM_SLOTS }, (_, index) => teams[index] ?? []),
  };
}

/** Saves one slot. The others are read again first, because another tab may have changed them. */
export function storeTeam(slot, team, pool = DEFAULT_POOL) {
  const { teams } = readTeams(pool);
  write(teamsKey(pool), { selected: slot, teams: teams.map((entry, index) => (index === slot ? team : entry)) });
}

/** Saves several slots at once: [{ slot, team }]. */
export function storeTeams(entries, pool = DEFAULT_POOL) {
  const saved = readTeams(pool);
  write(teamsKey(pool), { ...saved, teams: saved.teams.map((team, index) => entries.findLast(({ slot }) => slot === index)?.team ?? team) });
}

export const storeSelected = (selected, pool = DEFAULT_POOL) => write(teamsKey(pool), { ...readTeams(pool), selected });

export function readPool() {
  const pool = read(POOL);
  return POOLS.some(({ id }) => id === pool) ? pool : DEFAULT_POOL;
}
export const storePool = (pool) => write(POOL, pool);

const WITHOUT = 'champions-without';

/** The kinds of Pokémon that matches with every Pokémon do without. */
export const readWithout = () => knownKinds(read(WITHOUT));
export const storeWithout = (without) => write(WITHOUT, without);

export const readStyle = () => styleOf(read(STYLE)).id;
export const storeStyle = (style) => write(STYLE, style);

export const readRival = () => (read(RIVAL) === 'person' ? 'person' : 'cpu');
export const storeRival = (rival) => write(RIVAL, rival);

export function readStage() {
  const stage = read(STAGE);
  return STAGES.some(({ id }) => id === stage) ? stage : RANDOM_STAGE;
}
export const storeStage = (stage) => write(STAGE, stage);

/** Calls back when another tab has saved a team. Returns how to stop. */
export function watchTeams(callback, pool = DEFAULT_POOL) {
  const listen = ({ key }) => { if (key === teamsKey(pool)) callback(readTeams(pool).teams); };
  window.addEventListener('storage', listen);
  return () => window.removeEventListener('storage', listen);
}

const PAST = 'champions-past';
const PAST_KEPT = 12;

/** The matches that were played to their end, the newest first. */
export function readPast() {
  const saved = read(PAST);
  return Array.isArray(saved) ? saved.filter((entry) => typeof entry?.battleId === 'string' && entry.result && Array.isArray(entry.team) && Array.isArray(entry.players) && Array.isArray(entry.opponents)) : [];
}
export function storePast(entry) {
  const list = [entry, ...readPast().filter(({ battleId }) => battleId !== entry.battleId)].slice(0, PAST_KEPT);
  write(PAST, list);
  return list;
}

const LENGTH = 'champions-length';
export const readLength = () => (read(LENGTH) === 'series' ? 'series' : 'single');
export const storeLength = (length) => write(LENGTH, length);

const MONSTERS = 'champions-monsters';
export const readMonsters = () => read(MONSTERS) === true;
export const storeMonsters = (wanted) => write(MONSTERS, wanted);

const SERIES = 'champions-series';

/** A series between two of its games: { team, difficulty, pool, style, without, monsters, series }. */
export function readSeries() {
  const saved = read(SERIES);
  const { wins, known, team } = saved?.series ?? {};
  const usable = Array.isArray(saved?.team) && Array.isArray(team) && Number.isInteger(wins?.player) && Number.isInteger(wins?.opponent) && known &&
    POOLS.some(({ id }) => id === saved.pool) && styleOf(saved.style).id === saved.style;
  return usable ? { ...saved, without: knownKinds(saved.without) } : null;
}
export const storeSeries = (series) => write(SERIES, series);

const QUIZ = 'champions-quiz';

/** What was answered in the quiz: { [scene]: whether it was the best choice }. */
export function readQuiz() {
  const saved = read(QUIZ);
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
}
export const storeQuiz = (answers) => write(QUIZ, answers);

const DAILY = 'champions-daily';
const DAYS_KEPT = 60;

/** How the matches of the day went, only the first try of each: { [date]: { winner, turn, left } }. */
export function readDaily() {
  const saved = read(DAILY);
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
}
export function storeDaily(date, result) {
  const kept = Object.entries({ [date]: result, ...readDaily() }).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, DAYS_KEPT);
  const days = Object.fromEntries(kept);
  write(DAILY, days);
  return days;
}

const CHALLENGE = 'champions-challenge';

/** The run of wins that is going on, if any, and the longest so far. */
export function readChallenge() {
  const { run, best } = read(CHALLENGE) ?? {};
  const usable = run && Number.isInteger(run.wins) && Array.isArray(run.team) && POOLS.some(({ id }) => id === run.pool) && styleOf(run.style).id === run.style;
  return { run: usable ? { ...run, without: knownKinds(run.without) } : null, best: Number.isInteger(best) ? best : 0 };
}
export const storeChallenge = (challenge) => write(CHALLENGE, challenge);

const HUNT = 'champions-hunt';
const HUNTERS_KEPT = 12;
const isMember = (value) => typeof value?.species === 'string' && Array.isArray(value.baseStats) && Array.isArray(value.types) && Array.isArray(value.moves);

/**
 * 捕食モード: the run that is going on, if any, with what was beaten last as long
 * as nothing was taken from it; the most wins so far; and those that were raised.
 */
export function readHunt() {
  const { run, best, kept } = read(HUNT) ?? {};
  const usable = run && Number.isInteger(run.wins) && run.wins >= 0 && Array.isArray(run.team) && run.team.length === 3 && isMember(run.team[0]);
  return {
    run: usable ? { wins: run.wins, team: run.team, prey: Array.isArray(run.prey) ? run.prey : null } : null,
    best: Number.isInteger(best) ? best : 0,
    kept: Array.isArray(kept) ? kept.filter((entry) => isMember(entry?.member) && Number.isInteger(entry.wins) && Number.isFinite(entry.at)) : [],
  };
}
export const storeHunt = ({ run, best, kept }) => write(HUNT, { run, best, kept });
/** With one more that was raised, the newest first. */
export const keepHunter = (kept, wins, member) => [{ at: Date.now(), wins, member }, ...kept].slice(0, HUNTERS_KEPT);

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
