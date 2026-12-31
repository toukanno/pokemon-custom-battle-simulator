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

/** Returns whether it was kept. It isn't when storage is refused or full. */
function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // See above.
    return false;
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

/** Which saved party each slot's team belongs to: its id, or null. */
export function readLinks(pool = DEFAULT_POOL) {
  const links = read(teamsKey(pool))?.links;
  return Array.from({ length: TEAM_SLOTS }, (_, index) => (Array.isArray(links) && typeof links[index] === 'string' ? links[index] : null));
}

/**
 * Saves several slots at once: [{ slot, team, link }]. The others are read again
 * first, because another tab may have changed them.
 */
export function storeTeams(entries, pool = DEFAULT_POOL, selected = null) {
  const saved = readTeams(pool);
  const entryOf = (index) => entries.findLast(({ slot }) => slot === index);
  write(teamsKey(pool), {
    selected: selected ?? saved.selected,
    teams: saved.teams.map((team, index) => entryOf(index)?.team ?? team),
    links: readLinks(pool).map((link, index) => (entryOf(index) ? entryOf(index).link ?? null : link)),
  });
}

/** Saves one slot, which is the open one from then on. */
export const storeTeam = (slot, team, pool = DEFAULT_POOL, link = null) => storeTeams([{ slot, team, link }], pool, slot);

export const storeSelected = (selected, pool = DEFAULT_POOL) => storeTeams([], pool, selected);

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

/** Calls back when another tab has written to a key. Returns how to stop. */
function watch(wanted, callback) {
  // Without a key everything was cleared.
  const listen = ({ key }) => { if (key === wanted || key === null) callback(); };
  window.addEventListener('storage', listen);
  return () => window.removeEventListener('storage', listen);
}
export const watchTeams = (callback, pool = DEFAULT_POOL) => watch(teamsKey(pool), () => callback(readTeams(pool).teams, readLinks(pool)));

const PARTIES = 'champions-parties';

/** The parties that were saved under a name, for both pools in one list. Their teams still need checking. */
export function readParties() {
  const saved = read(PARTIES);
  return Array.isArray(saved) ? saved.filter((party) => typeof party?.id === 'string' && typeof party.name === 'string' && Array.isArray(party.team) && party.team.length > 0 && party.team.every((member) => typeof member?.species === 'string') &&
    Array.isArray(party.look) && party.look.every((entry) => entry && typeof entry === 'object') && Number.isFinite(party.at) && POOLS.some(({ id }) => id === party.pool)) : [];
}
/** Returns whether they were kept. */
export const storeParties = (parties) => write(PARTIES, parties);
export const watchParties = (callback) => watch(PARTIES, () => callback(readParties()));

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
