import { useEffect, useMemo, useRef, useState } from 'react';
import { sound } from './audio/player';
import { occasionOf } from './audio/tunes';
import BattleScreen from './components/BattleScreen';
import ChallengeCard from './components/ChallengeCard';
import ChallengeResult from './components/ChallengeResult';
import ChoiceRow from './components/ChoiceRow';
import CpuTeamPicker from './components/CpuTeamPicker';
import DailyCard from './components/DailyCard';
import HuntCard from './components/HuntCard';
import HuntResult from './components/HuntResult';
import InviteCard from './components/InviteCard';
import InviteNotice from './components/InviteNotice';
import KindSwitches from './components/KindSwitches';
import MonsterSwitch from './components/MonsterSwitch';
import PartyBar from './components/PartyBar';
import PastMatches from './components/PastMatches';
import QuizCard from './components/QuizCard';
import QuizScreen from './components/QuizScreen';
import ResultScreen from './components/ResultScreen';
import SharedMatch from './components/SharedMatch';
import ShopAd from './components/ShopAd';
import SelectionScreen from './components/SelectionScreen';
import StagePicker from './components/StagePicker';
import SoundControl from './components/SoundControl';
import TeamDiagnosis from './components/TeamDiagnosis';
import TeamEditor from './components/TeamEditor';
import TeamTrial from './components/TeamTrial';
import TeamText from './components/TeamText';
import TeamTabs from './components/TeamTabs';
import TwoStepButton from './components/TwoStepButton';
import { checkTeam, fetchRandomTeam, fetchReview, stepsOf, loadData, loadScenes, meetPrey, playTurn, startDaily, startHunt, startMatch, startShared } from './utils/api';
import { beatenIn, canJoin, levelAfter } from './utils/challenge';
import { TEAM_SIZE, cleanTeam } from './utils/champions';
import { DIFFICULTIES, INITIAL_DIFFICULTY } from './utils/difficulty';
import { GOAL, grown, hunterOf } from './utils/hunt';
import { isInvite, openInvite, readInvite } from './utils/invite';
import { barredFrom, hasOriginals, kindsJa, knownKinds } from './utils/kinds';
import { contentOf, lostFrom, partyOf, placeFor, suggestName } from './utils/parties';
import { BIG_POOL, DEFAULT_POOL, POOLS } from './utils/pools';
import { LENGTHS, afterGame, countOf, newSeries, seriesWinner, watchGame } from './utils/series';
import { TEAM_SLOTS, forgetMatch, keepHunter, readChallenge, readDaily, readHunt, readLength, readLinks, readMatch, readMonsters, readPast, readPool, readQuiz, readRival, readSeries, readStage, readStyle, readTeams, readWithout, storeChallenge, storeDaily, storeHunt, storeLength, storeMatch, storeMonsters, storePast, storePool, storeQuiz, storeRival, storeSelected, storeSeries, storeStage, storeStyle, storeTeam, storeTeams, storeWithout, watchTeams } from './utils/storage';
import { drawStage, stageOfDay } from './utils/stages';
import { showsShopAd } from './utils/shopAd';
import { DEFAULT_STYLE, STYLES, styleOf } from './utils/styles';
import useParties from './utils/useParties';

const RIVALS = [
  { id: 'cpu', label: 'CPU', description: 'CPUと戦う' },
  { id: 'person', label: '二人で', description: '1台を交代で持って戦う。時間制限なし' },
];
const NO_KINDS = [];
const DAMAGE_CALCULATOR = 'https://damage.toukanno.com/';
const PORTAL = 'https://toukanno.com/';
const dropHash = () => window.history.replaceState(null, '', window.location.pathname + window.location.search);

export default function App() {
  const [screen, setScreen] = useState('loading');
  // Which Pokémon can be used, and everything there is to know about them.
  const [pool, setPool] = useState(DEFAULT_POOL);
  const [data, setData] = useState(null);
  // One against one, or two against two.
  const [style, setStyle] = useState(readStyle);
  const { picks, min } = styleOf(style);
  // The kinds that matches with every Pokémon do without. The regulation decides for itself.
  const [withoutKinds, setWithoutKinds] = useState(readWithout);
  const without = pool === DEFAULT_POOL ? NO_KINDS : withoutKinds;
  // Against the CPU, or against someone who shares the device.
  const [rival, setRival] = useState(readRival);
  // バケモノ解禁戦: the CPU's team holds two monsters. Only among every Pokémon, and only if there are originals.
  const [monstersWanted, setMonstersWanted] = useState(readMonsters);
  const monsters = monstersWanted && pool === BIG_POOL && rival === 'cpu' && hasOriginals(without);
  // One game, or a series that goes on until someone has two wins.
  const [length, setLength] = useState(readLength);
  // A series that waits for its next game.
  const [series, setSeries] = useState(readSeries);
  const [seats, setSeats] = useState(null);
  const [teams, setTeams] = useState(() => Array.from({ length: TEAM_SLOTS }, () => []));
  const [slot, setSlot] = useState(0);
  const team = teams[slot];
  // The teams that were saved under a name, and which of them each slot's team belongs to.
  const { parties, notice, setNotice, ...library } = useParties();
  const [links, setLinks] = useState(() => Array.from({ length: TEAM_SLOTS }, () => null));
  // Counts the parties that were opened, so that the editor starts anew with each.
  const [opened, setOpened] = useState(0);
  const belongings = useMemo(() => teams.map((entry, index) => (data ? partyOf(data, pool, parties, entry, links[index]) : { party: null, kept: false })), [data, pool, parties, teams, links]);
  const [partyDialog, setPartyDialog] = useState(null);
  const unsaved = teams.flatMap((entry, index) => (entry.length > 0 && !belongings[index].party ? [index] : []));
  const [difficulty, setDifficulty] = useState(INITIAL_DIFFICULTY);
  const [match, setMatch] = useState(null);
  // The slot of the team the CPU plays with, or null for one of its own.
  const [cpuSlot, setCpuSlot] = useState(null);
  const [stageChoice, setStageChoice] = useState(readStage);
  // What belongs to this match but not to the server: where it takes place, and the CPU's team if it was chosen.
  const [setting, setSetting] = useState({ stage: null, cpuTeam: null });
  // The team of the current match, which isn't always the one being edited.
  const [matchTeam, setMatchTeam] = useState([]);
  // The same goes for the Pokémon it is played with.
  const [matchData, setMatchData] = useState(null);
  // A match left unfinished by closing or reloading the page.
  const [saved, setSaved] = useState(null);
  // Finished matches, and the one that is being watched again.
  const [past, setPast] = useState(readPast);
  const [review, setReview] = useState(null);
  // The run of wins with a borrowed team: { run: { wins, team, pool, style, without }, best }.
  const [challenge, setChallenge] = useState(readChallenge);
  // 捕食モード, and how its last run ended.
  const [hunt, setHunt] = useState(readHunt);
  const [huntEnd, setHuntEnd] = useState(null);
  // The 挑戦状リンク this page was opened with: { pool, style, message, team, data, tries }.
  const [invite, setInvite] = useState(null);
  const [quiz, setQuiz] = useState(readQuiz);
  // The matches of the day, by date.
  const [days, setDays] = useState(readDaily);
  const [scenes, setScenes] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const matchId = useRef(null);
  const changedScreen = useRef(false);
  // Set once the visitor has been told that starting anew drops the saved match.
  const [warned, setWarned] = useState(false);

  useEffect(() => {
    const { hash } = window.location;
    const letter = readInvite(hash);
    // An invitation brings its own pool and style, which are not kept for the next visit.
    const chosen = letter?.pool ?? readPool();
    const wanted = letter?.style ?? readStyle();
    // Without the bigger pool, for example when offline, the regulation is still there.
    loadData(chosen, wanted).then((loaded) => [chosen, loaded, wanted], async () => [DEFAULT_POOL, await loadData(), DEFAULT_STYLE]).then(([usable, loaded, played]) => {
      setStyle(played);
      showPool(usable, loaded);
      setSaved(readMatch(loaded.regulation));
      if (isInvite(hash)) {
        const opened = letter && usable === letter.pool && played === letter.style ? openInvite(loaded, letter) : null;
        setInvite(opened && { ...opened, data: loaded, tries: 0 });
        if (!opened) {
          setError('挑戦状を読み込めませんでした。リンクが途中で切れていないか確かめてください。');
          dropHash();
        }
      }
      setScreen('setup');
    }).catch(() => {
      setError('データを読み込めませんでした。ページを再読み込みしてください。');
      setScreen('failed');
    });
  }, []);

  useEffect(() => (data ? watchTeams((stored, belong) => {
    setTeams(stored.map((entry) => cleanTeam(data, entry)));
    setLinks(belong);
  }, pool) : undefined), [data, pool]);

  // A link opened in the same tab only changes the part behind the #. An unfinished match is there again after a reload.
  useEffect(() => {
    const arrive = () => { if (isInvite(window.location.hash)) window.location.reload(); };
    window.addEventListener('hashchange', arrive);
    return () => window.removeEventListener('hashchange', arrive);
  }, []);

  // Browsers only allow sound after a press. Coming back to the tab needs none.
  useEffect(() => {
    const wake = () => sound.wake();
    const follow = () => (document.hidden ? sound.sleep() : sound.context && sound.wake());
    // Safari on a phone counts the end of a touch and the click, not always the pointer.
    const presses = ['pointerup', 'touchend', 'click', 'keydown'];
    presses.forEach((type) => document.addEventListener(type, wake));
    document.addEventListener('visibilitychange', follow);
    return () => {
      presses.forEach((type) => document.removeEventListener(type, wake));
      document.removeEventListener('visibilitychange', follow);
      sound.sleep();
    };
  }, []);

  // The battle screen chooses its own music.
  useEffect(() => {
    if (screen === 'setup' || screen === 'selection') sound.play(screen);
    if (screen === 'result' || (screen === 'hunt' && match?.result)) sound.play(match.result.winner === 'player' ? 'victory' : 'defeat');
  }, [screen, match]);

  /** Opens the teams of a pool. */
  function showPool(next, loaded) {
    const stored = readTeams(next);
    setPool(next);
    setData(loaded);
    setTeams(stored.teams.map((entry) => cleanTeam(loaded, entry)));
    setLinks(readLinks(next));
    setSlot(stored.selected);
    setCpuSlot(null);
  }

  function letMonstersLoose(wanted) {
    setMonstersWanted(wanted);
    storeMonsters(wanted);
  }
  // There are none in the regulation, so the pool changes with the switch.
  const changeMonsters = async (wanted) => {
    if (!wanted || pool === BIG_POOL || await changePool(BIG_POOL)) letMonstersLoose(wanted);
  };

  const changePool = (next) => run(async () => {
    const loaded = await loadData(next, style).catch(() => { throw new Error('ポケモンのデータを読み込めませんでした。もう一度お試しください。'); });
    showPool(next, loaded);
    storePool(next);
    dropPassingNotice();
  });

  // The teams stay; what is usual for a Pokémon differs.
  const changeStyle = (next) => run(async () => {
    const loaded = await loadData(pool, next).catch(() => { throw new Error('ポケモンのデータを読み込めませんでした。もう一度お試しください。'); });
    setData(loaded);
    setStyle(next);
    storeStyle(next);
  });

  /** A team that is changed still belongs to its party; one that takes its place doesn't. */
  function changeTeam(next, link = next.length > 0 ? belongings[slot].party?.id ?? null : null) {
    putTeams([{ slot, team: next, link }]);
    dropPassingNotice();
  }
  function putTeams(entries) {
    const entryOf = (index) => entries.findLast(({ slot: target }) => target === index);
    setTeams((current) => current.map((entry, index) => entryOf(index)?.team ?? entry));
    setLinks((current) => current.map((link, index) => (entryOf(index) ? entryOf(index).link ?? null : link)));
    storeTeams(entries, pool);
  }
  /** What went back to an earlier team would lose what was changed since. */
  const dropPassingNotice = () => setNotice((current) => (current?.passing ? null : current));

  function loadTeams(entries) {
    putTeams(entries);
    dropPassingNotice();
    if (!entries.some(({ slot: target }) => target === slot)) openSlot(entries[0].slot);
  }

  function linkSlots(entries) {
    putTeams(entries.map(({ slot: target, link }) => ({ slot: target, team: teams[target], link })));
  }
  /** These return whether it was kept. */
  function saveParty(name) {
    const [id] = library.add([{ name, content: contentOf(data, pool, team) }]) ?? [];
    if (id) linkSlots([{ slot, link: id }]);
    return Boolean(id);
  }
  function overwriteParty(party) {
    // Taken back, the team belongs to what it did before.
    const before = links[slot];
    const id = library.overwrite(party, contentOf(data, pool, team), () => {
      if (before === party.id) return;
      setLinks((current) => current.map((link, index) => (index === slot && link === party.id ? before : link)));
      if (readLinks(pool)[slot] === party.id) storeTeams([{ slot, team: readTeams(pool).teams[slot], link: before }], pool);
    });
    if (id) linkSlots([{ slot, link: id }]);
    return Boolean(id);
  }
  const { party: belonging, kept } = belongings[slot];
  const saving = kept ? { label: '保存ずみ', done: true } : belonging ? { label: '上書き保存', onPress: () => overwriteParty(belonging) } : { label: '保存', onPress: () => setPartyDialog('save') };
  /** Saves every team that isn't in the list yet, each under the name of its first Pokémon. */
  function saveAllParties() {
    const named = unsaved.reduce((list, index) => [...list, { name: suggestName(data, teams[index], [...parties, ...list]), content: contentOf(data, pool, teams[index]) }], []);
    const ids = library.add(named);
    if (ids) linkSlots(ids.map((id, index) => ({ slot: unsaved[index], link: id })));
  }

  /** Opens a saved party to play with or to change. A team that isn't saved keeps its slot as long as there is another. */
  async function placeParty(party) {
    const next = party.pool === DEFAULT_POOL ? pool : party.pool;
    const loaded = next === pool ? data : await loadData(next, style).catch(() => { throw new Error('ポケモンのデータを読み込めませんでした。もう一度お試しください。'); });
    const chosen = cleanTeam(loaded, party.team);
    if (chosen.length === 0) throw new Error('今のルールで使えるポケモンがいないので、開けませんでした。');
    const stored = next === pool ? { teams, selected: slot, links } : { ...readTeams(next), links: readLinks(next) };
    const ready = next === pool ? teams : stored.teams.map((entry) => cleanTeam(loaded, entry));
    const { place, loses } = placeFor(loaded, next, parties, ready, stored.selected);
    const put = (entry, link) => {
      setTeams(ready.with(place, entry));
      setLinks(stored.links.with(place, link));
      storeTeam(place, entry, next, link);
      setOpened((count) => count + 1);
    };
    put(chosen, party.id);
    setPool(next);
    setData(loaded);
    setSlot(place);
    if (next !== pool) {
      storePool(next);
      setCpuSlot(null);
    }
    setNotice({
      text: [`「${party.name}」をチーム${place + 1}に開きました。`, next !== pool && '「全ポケモン」に切り替えました。', lostFrom(party, chosen),
        place !== stored.selected && `チーム${stored.selected + 1}は保存していないので、そのまま残してあります。`,
        loses && `チーム${place + 1}にあった、保存していないチームと入れ替えました。`].filter(Boolean).join(''),
      passing: true,
      undo: loses ? () => { put(ready[place], stored.links[place]); setNotice({ text: '元に戻しました。' }); } : null,
    });
  }
  /** Returns whether it was opened. What went wrong is said in the list, which covers the usual place for it. */
  async function openParty(party) {
    let done = false;
    await run(async () => {
      try {
        await placeParty(party);
        done = true;
      } catch (failure) {
        setNotice({ text: failure.message, failed: true });
      }
    });
    return done;
  }

  function openSlot(index) {
    setSlot(index);
    storeSelected(index, pool);
  }

  function show(next) {
    setError(null);
    setScreen(next);
    window.scrollTo(0, 0);
    changedScreen.current = true;
  }

  // The button that was pressed is gone, so the keyboard goes on from the new screen.
  useEffect(() => {
    if (!changedScreen.current) return;
    changedScreen.current = false;
    const main = document.querySelector('main');
    main?.setAttribute('tabindex', '-1');
    main?.focus({ preventScroll: true });
  }, [screen]);

  /** Runs one request at a time. Returns whether it worked. */
  async function run(task) {
    if (working.current) return false;
    working.current = true;
    setBusy(true);
    setError(null);
    try {
      await task();
      return true;
    } catch (failure) {
      setError(failure.message);
      return false;
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  /** Takes in a response, and keeps it for a visitor who has to come back. */
  function follow(response, chosen = matchTeam, around = setting) {
    setMatch(response);
    keep(response, chosen, [], around);
  }
  function keep(response, chosen = matchTeam, history = [], around = setting) {
    const now = around.series ? { ...around, series: watchGame(around.series, response) } : around;
    if (now !== around) setSetting(now);
    storeMatch(data.regulation, matchId.current, { ...response, history, ...now }, chosen);
  }

  const resume = () => run(async () => {
    setMatchData(await loadData(saved.match.pool).catch(() => { throw new Error('ポケモンのデータを読み込めませんでした。もう一度お試しください。'); }));
    matchId.current = saved.id;
    setMatch(saved.match);
    setSetting({ stage: saved.match.stage, cpuTeam: saved.match.cpuTeam ?? null, ...(saved.match.challenge && { challenge: true }), ...(saved.match.hunt && { hunt: true }), ...(saved.match.daily && { daily: saved.match.daily }), ...(saved.match.series && { series: saved.match.series }), ...(saved.match.invite && { invite: saved.match.invite }) });
    setMatchTeam(saved.team);
    show(saved.match.options?.type === 'select' ? 'selection' : 'battle');
    setSaved(null);
  });

  // A run of wins only ends with a defeat, so its next match can be left and started again.
  function leave() {
    const left = saved ?? { match: { ...match, ...setting }, team: matchTeam };
    // Nothing was played of this game yet, so its series can still go on.
    if ((saved ? left.match.options?.type === 'select' : screen === 'selection') && left.match.series?.team) {
      const { difficulty: level, pool: from = DEFAULT_POOL, style: as = DEFAULT_STYLE, without: less = NO_KINDS, monsters: beasts, series: going } = left.match;
      keepSeries({ team: left.team, difficulty: level, pool: from, style: as, without: less, ...(beasts && { monsters: true }), series: going });
    }
    forgetMatch(saved ? saved.id : matchId.current);
    setSaved(null);
    show('setup');
  }

  function finish(finished) {
    if (!setting.shared) forgetMatch(matchId.current);
    setMatch(finished);
    const { battleId, pool: from, style: as, without: less, difficulty: level, monsters: beasts, result, view } = finished;
    setPast(storePast({
      at: Date.now(), battleId, pool: from, style: as, difficulty: level, result, turn: view.turn, team: matchTeam, ...setting,
      players: view.player.team.map(({ sprite }) => sprite), opponents: view.opponent.team.filter(({ seen }) => seen).map(({ sprite }) => sprite),
    }));
    if (setting.challenge && challenge.run) {
      const wins = challenge.run.wins + (result.winner === 'player' ? 1 : 0);
      updateChallenge({ run: result.winner === 'opponent' ? null : { ...challenge.run, wins }, best: Math.max(challenge.best, wins), last: wins });
    }
    if (setting.hunt && hunt.run) endHuntMatch(finished);
    if (setting.invite && invite && JSON.stringify(setting.cpuTeam) === JSON.stringify(invite.team)) {
      if (result.winner === 'player') closeInvite();
      else setInvite({ ...invite, tries: setting.invite.tries });
    }
    if (setting.daily) setDays(storeDaily(setting.daily, { winner: result.winner, turn: view.turn, left: styleOf(as).picks - view.player.team.filter(({ fainted }) => fainted).length }));
    if (setting.series) {
      const next = { ...afterGame(setting.series, finished), cpuTeam: setting.cpuTeam };
      setSetting({ ...setting, series: next });
      keepSeries(seriesWinner(next) ? null : { team: matchTeam, difficulty: level, pool: from, style: as, without: less, ...(beasts && { monsters: true }), series: next });
    }
    show(setting.hunt && hunt.run ? 'hunt' : 'result');
  }

  const isBarred = (members) => barredFrom(data, members, without).length > 0;
  function toggleKind(kind) {
    const next = without.includes(kind) ? without.filter((id) => id !== kind) : knownKinds([...without, kind]);
    setWithoutKinds(next);
    storeWithout(next);
  }

  function keepSeries(next) {
    setSeries(next);
    storeSeries(next);
  }
  const nextGame = () => begin(series.team, { level: series.difficulty, from: series.pool, as: series.style, less: series.without, beasts: Boolean(series.monsters), against: series.series.team, who: 'cpu', going: series.series });

  function updateChallenge(next) {
    setChallenge(next);
    storeChallenge({ run: next.run, best: next.best });
  }
  const goOnWith = ({ wins, team: borrowed, pool: from, style: as, without: less }) => open(borrowed, { level: levelAfter(wins), from, as, less, against: null, inChallenge: true });
  const startChallenge = () => run(async () => {
    const borrowed = saved && !warned ? null : await fetchRandomTeam(pool, style, without);
    const fresh = { wins: 0, team: borrowed, pool, style, without };
    await goOnWith(fresh);
    updateChallenge({ run: fresh, best: challenge.best });
  });
  const nextInChallenge = (borrowed) => run(async () => {
    const next = { ...challenge.run, team: borrowed };
    await goOnWith(next);
    updateChallenge({ run: next, best: challenge.best });
  });

  function updateHunt(next) {
    setHunt(next);
    storeHunt(next);
  }
  /** After a win there is something to take; a defeat ends the run. Whoever has won something is kept. */
  function endHuntMatch(finished) {
    const { wins, team: hunters } = hunt.run;
    setHuntEnd(null);
    if (finished.result.winner === 'draw') return;
    if (finished.result.winner === 'player') {
      const won = wins + 1;
      updateHunt({ ...hunt, run: { wins: won, team: [grown(matchData, hunterOf(hunters)), ...hunters.slice(1)], prey: beatenIn(matchData, finished) }, best: Math.max(hunt.best, won) });
    } else endHunt(wins, hunterOf(hunters));
  }
  function endHunt(wins, member) {
    setHuntEnd({ wins, member });
    updateHunt({ ...hunt, run: null, kept: wins > 0 ? keepHunter(hunt.kept, wins, member) : hunt.kept });
  }
  async function meetNext(going) {
    warnOnce();
    await enter(await meetPrey(going.team, going.wins), going.team, { stage: drawStage(stageChoice, setting.stage), cpuTeam: null, hunt: true });
    updateHunt({ ...hunt, run: going });
  }
  const beginHunt = (species) => run(async () => {
    warnOnce();
    await meetNext({ wins: 0, team: await startHunt(species), prey: null });
  });
  /** Goes on with a run: to what is still to be eaten, or to the next match. */
  const goOnHunting = () => run(async () => {
    if (!hunt.run.prey) return meetNext(hunt.run);
    const loaded = await loadData(BIG_POOL);
    const { wins, team: hunters, prey } = hunt.run;
    // Both were stored, maybe by an older version of the site.
    const [hunter] = cleanTeam(loaded, hunters);
    if (!hunter) throw new Error('育てている1体を読み込めませんでした。');
    updateHunt({ ...hunt, run: { wins, team: [hunter, ...hunters.slice(1)], prey: cleanTeam(loaded, prey) } });
    setMatchData(loaded);
    setHuntEnd(null);
    setMatch(null);
    show('hunt');
  });
  const feast = (hunter) => {
    const { wins, team: hunters } = hunt.run;
    if (wins >= GOAL) return endHunt(wins, hunter);
    return run(() => meetNext({ wins, team: [hunter, ...hunters.slice(1)], prey: null }));
  };

  /** Puts one that was raised into a saved team: the open one if it fits there, else the first that takes it. Returns its number. */
  async function adopt(member) {
    let place = -1;
    await run(async () => {
      const loaded = await loadData(BIG_POOL, style).catch(() => { throw new Error('ポケモンのデータを読み込めませんでした。もう一度お試しください。'); });
      const stored = readTeams(BIG_POOL);
      const ready = stored.teams.map((entry) => cleanTeam(loaded, entry));
      const fits = (entry) => entry.length < TEAM_SIZE.max && canJoin(loaded, entry, member, -1);
      place = [stored.selected, ...ready.keys()].find((index) => fits(ready[index])) ?? -1;
      if (place < 0) throw new Error('入れられるチームがありません。オリジナルは1チームに2体まで、同じ姿は1体までです。どれか外して、空きを作ってください。');
      storeTeam(place, cleanTeam(loaded, [...ready[place], member]), BIG_POOL);
      storePool(BIG_POOL);
      showPool(BIG_POOL, loaded);
      dropPassingNotice();
    });
    return place;
  }

  /** Shows a finished match, from its first turn or a later one. */
  const watch = (entry, { auto = false, from = 1, back = 'setup' } = {}) => run(async () => {
    const [first, loaded] = await Promise.all([fetchReview(entry.battleId, from), loadData(entry.pool)]);
    setMatchData(loaded);
    // A test match has no place of its own yet.
    setReview({ entry: { ...entry, stage: entry.stage ?? drawStage(stageChoice, null) }, first, auto, back, load: stepsOf(entry.battleId, first.total) });
    show('review');
  });

  const openQuiz = () => run(async () => {
    const [list, loaded] = await Promise.all([loadScenes(), loadData()]);
    setScenes(list);
    setMatchData(loaded);
    show('quiz');
  });
  function answer(number, right) {
    const next = { ...quiz, [number]: right };
    setQuiz(next);
    storeQuiz(next);
  }

  /** Plays on from a scene of a finished match, or of the quiz. */
  function playFrom(scene, { stage, cpuTeam, team: chosen } = review.entry) {
    const around = { stage, cpuTeam: cpuTeam ?? null };
    const start = { ...scene, events: [] };
    matchId.current = `${Date.now()}-${Math.random()}`;
    setSaved(null);
    setSetting(around);
    setMatchTeam(chosen);
    follow(start, chosen, around);
    show('battle');
  }

  /** A match that isn't over yet is only given up on the second press. */
  function warnOnce() {
    if (!saved || warned) return;
    setWarned(true);
    throw new Error('途中の対戦があります。もう一度押すと、それをやめて新しく始めます。');
  }

  async function open(chosen, { level = difficulty, from = pool, as = style, less = without, inChallenge = false, who = inChallenge ? 'cpu' : rival, beasts = monsters && !inChallenge && who === 'cpu',
    against = !beasts && teams[cpuSlot]?.length >= min && !isBarred(teams[cpuSlot]) ? teams[cpuSlot] : null,
    letter = null, going = !inChallenge && !letter && who === 'cpu' && length === 'series' ? newSeries() : null } = {}) {
    if (who === 'cpu') warnOnce();
    if (who === 'person') {
      const second = against ?? await fetchRandomTeam(from, as, less);
      const start = await startShared(chosen, { pool: from, style: as, without: less, opponentTeam: second });
      setSeats(start);
      setSetting({ stage: drawStage(stageChoice, setting.stage), cpuTeam: second, shared: true });
      setMatchTeam(chosen);
      setMatchData(await loadData(from));
      show('shared');
      return;
    }
    const response = await startMatch(chosen, { difficulty: level, pool: from, style: as, without: less, monsters: beasts, opponentTeam: against ?? undefined });
    await enter(response, chosen, { stage: drawStage(stageChoice, setting.stage), cpuTeam: going?.team ? going.cpuTeam : against, ...(inChallenge && { challenge: true }), ...(going && { series: going }), ...(letter && { invite: letter }) });
    // From here the match itself carries the series. A new one takes the place of one that waited.
    if (going) keepSeries(null);
  }

  /** Opens the selection of a match that was just made. */
  async function enter(response, chosen, around) {
    matchId.current = `${Date.now()}-${Math.random()}`;
    setSetting(around);
    follow(response, chosen, around);
    setMatchTeam(chosen);
    setMatchData(await loadData(response.pool));
    setSaved(null);
    show('selection');
  }
  const playDaily = () => run(async () => {
    warnOnce();
    const { date, team: borrowed, match: response } = await startDaily();
    await enter(response, borrowed, { stage: stageOfDay(date), cpuTeam: null, daily: date });
  });
  function closeInvite() {
    setInvite(null);
    dropHash();
  }
  /** Plays against the team of a link, with a random one if none is chosen. It stays until it is beaten or put away. */
  const acceptInvite = (chosen) => run(async () => {
    warnOnce();
    const { pool: from, style: as, message, team: against, tries } = invite;
    await open(chosen ?? await fetchRandomTeam(from, as, NO_KINDS), { level: 'hard', from, as, less: NO_KINDS, beasts: false, who: 'cpu', against, letter: { message, tries: tries + 1 } });
  });
  const begin = (chosen, options) => run(() => open(chosen, options));
  const rematch = (options) => begin(matchTeam, { level: match.difficulty, from: match.pool, as: match.style, less: match.without, beasts: Boolean(match.monsters), against: setting.cpuTeam, who: setting.shared ? 'person' : 'cpu', letter: setting.invite ? { ...setting.invite, tries: setting.invite.tries + 1 } : null, ...options });
  const randomize = () => run(async () => changeTeam(await fetchRandomTeam(pool, style, without, monsters), null));
  // Leaves an edited team alone, but fills an empty one, so the team can be changed afterwards.
  const quickMatch = () => run(async () => {
    const chosen = rival === 'cpu' && saved && !warned ? null : await fetchRandomTeam(pool, style, without, monsters);
    await open(chosen);
    if (team.length === 0) changeTeam(chosen, null);
  });
  const decide = (action) => run(async () => {
    follow(await playTurn(match.battleId, action));
    show('battle');
  });

  return (
    <div className="app">
      <header className="app-header">
        <h1><i aria-hidden="true" /> ポケモン対戦シミュレーター</h1>
        <SoundControl stage={screen === 'selection' ? setting.stage : stageChoice} />
        {/* A new tab, so a match that is under way stays open. */}
        <a className="header-link" href={DAMAGE_CALCULATOR} target="_blank" rel="noreferrer">ダメージ計算<span aria-hidden="true"> ↗</span><span className="visually-hidden">（新しいタブで開く）</span></a>
        {/* Keep the battle/selection header compact, especially sideways on a phone. */}
        {['loading', 'setup', 'failed', 'result'].includes(screen) && (
          <a className="header-link" href={PORTAL} target="_blank" rel="noopener noreferrer">メインサイト<span aria-hidden="true"> ↗</span><span className="visually-hidden">（新しいタブで開く）</span></a>
        )}
      </header>

      {error && ['setup', 'failed', 'result', 'hunt'].includes(screen) && (
        <div className="error-message app-error" role="alert">
          {error}
          <button type="button" aria-label="メッセージを閉じる" onClick={() => setError(null)}>×</button>
        </div>
      )}

      {screen === 'loading' && (
        <div className="loading" role="status"><div className="loading-spinner" />データを読み込み中…</div>
      )}

      {screen === 'setup' && (
        <main className="setup-view">
          <section className="setup-intro">
            <div>
              <h2>対戦の準備</h2>
              <p>6匹まで編成して、{picks}匹を選んで戦う{styleOf(style).label}。<span className="nowrap">{pool === DEFAULT_POOL ? `レギュレーション ${data.regulation}` : `全ポケモン・テラスタルあり${without.length > 0 ? `・${kindsJa(without)}なし` : ''}`}</span></p>
            </div>
            <button type="button" className="quick-match" disabled={busy} onClick={quickMatch}>
              {busy ? '準備中…' : 'おまかせですぐ対戦'}
            </button>
          </section>
          {invite && <InviteNotice invite={invite} team={team} slot={slot} onAccept={acceptInvite} onDecline={closeInvite} busy={busy} />}
          {saved && (
            <section className="setup-resume" aria-label="途中の対戦">
              <p>途中の対戦があります。</p>
              <button type="button" className="quick-match" disabled={busy} onClick={resume}>続きから対戦する</button>
              <TwoStepButton disabled={busy} onConfirm={leave} label="やめる" confirm="本当にやめる" />
            </section>
          )}
          {series && !saved && (
            <section className="setup-resume" aria-label="途中の二本先取">
              <p>二本先取の途中です。{countOf(series.series)}。</p>
              <button type="button" className="quick-match" disabled={busy} onClick={nextGame}>次の試合へ</button>
              <TwoStepButton disabled={busy} onConfirm={() => keepSeries(null)} label="やめる" confirm="本当にやめる" />
            </section>
          )}
          {/* Above the long list of Pokémon, and never on the screens of a match. */}
          {showsShopAd(window.location.hostname, import.meta.env.VITE_PREVIEW === '1') && <ShopAd />}
          <div className="setup-columns">
            <section className="setup-settings" aria-label="対戦の設定">
              <ChoiceRow legend="対戦形式" name="style" choices={STYLES} value={style} onChange={changeStyle} disabled={busy} />
              <ChoiceRow legend="使えるポケモン" name="pool" choices={POOLS} value={pool} onChange={changePool} disabled={busy} />
              {pool !== DEFAULT_POOL && (
                <fieldset disabled={busy}>
                  <legend>特別なポケモン</legend>
                  <KindSwitches stateOf={(kind) => (without.includes(kind) ? 'without' : 'with')} onPress={toggleKind} />
                  <p className="choice-note">「なし」にすると、自分もCPUも使えない。オリジナル伝説級は「伝説」や「オリジナル」とは別に選べる</p>
                </fieldset>
              )}
              <ChoiceRow legend="対戦相手" name="rival" choices={RIVALS} value={rival} onChange={(next) => { setRival(next); storeRival(next); }} disabled={busy} />
              {rival === 'cpu' && <ChoiceRow legend="CPUの強さ" name="difficulty" choices={DIFFICULTIES} value={difficulty} onChange={setDifficulty} disabled={busy} />}
              {rival === 'cpu' && <ChoiceRow legend="試合数" name="length" choices={LENGTHS} value={length} onChange={(next) => { setLength(next); storeLength(next); }} disabled={busy} />}
              {rival === 'cpu' && <MonsterSwitch on={monsters} barred={!hasOriginals(without)} onChange={changeMonsters} disabled={busy} />}
              {!monsters && <CpuTeamPicker label={rival === 'cpu' ? 'CPUのチーム' : '2人目のチーム'} teams={teams} min={min} isBarred={isBarred} value={cpuSlot} onChange={setCpuSlot} disabled={busy} />}
              <StagePicker value={stageChoice} onChange={(next) => { setStageChoice(next); storeStage(next); }} disabled={busy} />
            </section>
            <div className="setup-team">
              <TeamTabs teams={teams} selected={slot} onSelect={openSlot} disabled={busy} />
              <PartyBar data={data} team={team} slot={slot} current={belongings[slot]} parties={parties} notice={notice} unsaved={unsaved.length} shown={partyDialog} onShow={setPartyDialog} busy={busy}
                onSave={saveParty} onOverwrite={overwriteParty} onSaveAll={saveAllParties} onOpen={openParty} onCopy={library.copy} onRename={library.rename} onRemove={library.remove} />
              <TeamEditor key={`${pool}-${slot}-${opened}`} data={data} min={min} team={team} without={without} saving={saving} onChange={changeTeam} onRandom={randomize} onStart={() => begin(team)} busy={busy} />
              <TeamDiagnosis data={data} team={team} />
              <TeamTrial key={`${pool}-${style}-${without}-${slot}-${JSON.stringify(team)}`} data={data} team={team} pool={pool} style={style} without={without} min={min} onWatch={watch} busy={busy} />
              <PastMatches matches={past} onOpen={watch} busy={busy} />
              <TeamText key={pool} data={data} teams={teams} slot={slot} onLoad={loadTeams} busy={busy} />
            </div>
            <section className="setup-extras" aria-label="ほかの遊び方">
              <DailyCard days={days} onPlay={playDaily} busy={busy} />
              <ChallengeCard data={data} challenge={challenge} busy={busy} onStart={startChallenge} onGoOn={() => nextInChallenge(challenge.run.team)} onStop={() => updateChallenge({ run: null, best: challenge.best })} />
              <HuntCard data={data} hunt={hunt} busy={busy} onStart={beginHunt} onGoOn={goOnHunting} onStop={() => endHunt(hunt.run.wins, hunterOf(hunt.run.team))} onAdopt={adopt} onForget={(at) => updateHunt({ ...hunt, kept: hunt.kept.filter((entry) => entry.at !== at) })} />
              <InviteCard team={team} slot={slot} pool={pool} style={style} min={min} busy={busy} onCheck={() => run(() => checkTeam(team, pool, style))} />
              <QuizCard answers={quiz} onOpen={openQuiz} busy={busy} />
            </section>
          </div>
        </main>
      )}

      {screen === 'selection' && (
        <SelectionScreen data={matchData} stage={setting.stage} series={setting.series} match={match} busy={busy} error={error} onDecide={decide} onLeave={leave} />
      )}

      {screen === 'battle' && (
        <BattleScreen data={matchData} stage={setting.stage} series={setting.series} occasion={occasionOf({ ...setting, monsters: match.monsters, won: (setting.hunt ? hunt : challenge).run?.wins })} initialMatch={match} onLeave={leave} onProgress={(response, history) => keep(response, matchTeam, history)} onEnd={finish} />
      )}

      {screen === 'shared' && (
        <SharedMatch key={seats[0].battleId} data={matchData} stage={setting.stage} initialSeats={seats} onEnd={finish} onLeave={() => show('setup')} />
      )}

      {screen === 'quiz' && (
        <QuizScreen data={matchData} scenes={scenes} answers={quiz} onAnswer={answer} busy={busy} onWatch={(entry, from) => watch(entry, { from, back: 'quiz' })} onPlay={(scene, chosen, stage) => playFrom(scene, { stage, team: chosen })} onLeave={() => show('setup')} />
      )}

      {screen === 'review' && (
        <BattleScreen data={matchData} stage={review.entry.stage} initialMatch={review.first} replaces={Boolean(saved)}
          review={{ auto: review.auto, total: review.first.total, load: review.load, onPlay: (scene) => playFrom(scene) }} onLeave={() => show(review.back)} />
      )}

      {screen === 'hunt' && (
        <HuntResult key={`${hunt.run?.wins}-${Boolean(huntEnd)}`} data={matchData} run={hunt.run} end={huntEnd} best={hunt.best} busy={busy} onTake={feast} onRetry={goOnHunting} onAdopt={adopt}
          onWatch={match?.result ? () => watch(past[0], { back: 'hunt' }) : null} onReturnToSetup={() => show('setup')} />
      )}

      {screen === 'result' && setting.challenge && (
        <ChallengeResult key={match.battleId} data={matchData} winner={match.result.winner} wins={challenge.run?.wins ?? challenge.last ?? 0} best={challenge.best} team={matchTeam}
          beaten={beatenIn(matchData, match)} level={levelAfter(challenge.run?.wins ?? 0)} busy={busy} onNext={nextInChallenge} onRestart={startChallenge} onWatch={() => watch(past[0])} onReturnToSetup={() => show('setup')} />
      )}

      {screen === 'result' && !setting.challenge && (
        <ResultScreen match={match} shared={Boolean(setting.shared)} daily={setting.daily} days={days} series={setting.series} invite={setting.invite} busy={busy} onWatch={() => watch(past[0])} onNextGame={nextGame} onRematch={() => (setting.daily ? playDaily() : rematch({ going: setting.series ? newSeries() : null }))} onReturnToSetup={() => show('setup')} />
      )}
    </div>
  );
}
