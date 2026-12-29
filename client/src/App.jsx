import { useEffect, useRef, useState } from 'react';
import { sound } from './audio/player';
import BattleScreen from './components/BattleScreen';
import ChoiceRow from './components/ChoiceRow';
import CpuTeamPicker from './components/CpuTeamPicker';
import ResultScreen from './components/ResultScreen';
import SelectionScreen from './components/SelectionScreen';
import StagePicker from './components/StagePicker';
import SoundControl from './components/SoundControl';
import TeamEditor from './components/TeamEditor';
import TeamText from './components/TeamText';
import TeamTabs from './components/TeamTabs';
import TwoStepButton from './components/TwoStepButton';
import { fetchRandomTeam, loadData, playTurn, startMatch } from './utils/api';
import { cleanTeam } from './utils/champions';
import { DIFFICULTIES, INITIAL_DIFFICULTY } from './utils/difficulty';
import { DEFAULT_POOL, POOLS } from './utils/pools';
import { TEAM_SLOTS, forgetMatch, readMatch, readPool, readStage, readStyle, readTeams, storeMatch, storePool, storeSelected, storeStage, storeStyle, storeTeam, storeTeams, watchTeams } from './utils/storage';
import { drawStage } from './utils/stages';
import { DEFAULT_STYLE, STYLES, styleOf } from './utils/styles';

const DAMAGE_CALCULATOR = 'https://pokemon-damage-calculator-three.vercel.app';

export default function App() {
  const [screen, setScreen] = useState('loading');
  // Which Pokémon can be used, and everything there is to know about them.
  const [pool, setPool] = useState(DEFAULT_POOL);
  const [data, setData] = useState(null);
  // One against one, or two against two.
  const [style, setStyle] = useState(readStyle);
  const { picks, min } = styleOf(style);
  const [teams, setTeams] = useState(() => Array.from({ length: TEAM_SLOTS }, () => []));
  const [slot, setSlot] = useState(0);
  const team = teams[slot];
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
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const matchId = useRef(null);
  const changedScreen = useRef(false);
  // Set once the visitor has been told that starting anew drops the saved match.
  const [warned, setWarned] = useState(false);

  useEffect(() => {
    const chosen = readPool();
    // Without the bigger pool, for example when offline, the regulation is still there.
    loadData(chosen, readStyle()).then((loaded) => [chosen, loaded, readStyle()], async () => [DEFAULT_POOL, await loadData(), DEFAULT_STYLE]).then(([usable, loaded, played]) => {
      setStyle(played);
      showPool(usable, loaded);
      setSaved(readMatch(loaded.regulation));
      setScreen('setup');
    }).catch(() => {
      setError('データを読み込めませんでした。ページを再読み込みしてください。');
      setScreen('failed');
    });
  }, []);

  useEffect(() => (data ? watchTeams((stored) => setTeams(stored.map((entry) => cleanTeam(data, entry))), pool) : undefined), [data, pool]);

  // Browsers only allow sound after a press. Coming back to the tab needs none.
  useEffect(() => {
    const wake = () => sound.wake();
    const follow = () => (document.hidden ? sound.sleep() : sound.context && sound.wake());
    const presses = ['pointerup', 'keydown'];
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
    if (screen === 'result') sound.play(match.result.winner === 'player' ? 'victory' : 'defeat');
  }, [screen, match]);

  /** Opens the teams of a pool. */
  function showPool(next, loaded) {
    const stored = readTeams(next);
    setPool(next);
    setData(loaded);
    setTeams(stored.teams.map((entry) => cleanTeam(loaded, entry)));
    setSlot(stored.selected);
    setCpuSlot(null);
  }

  const changePool = (next) => run(async () => {
    const loaded = await loadData(next, style).catch(() => { throw new Error('ポケモンのデータを読み込めませんでした。もう一度お試しください。'); });
    showPool(next, loaded);
    storePool(next);
  });

  // The teams stay; what is usual for a Pokémon differs.
  const changeStyle = (next) => run(async () => {
    const loaded = await loadData(pool, next).catch(() => { throw new Error('ポケモンのデータを読み込めませんでした。もう一度お試しください。'); });
    setData(loaded);
    setStyle(next);
    storeStyle(next);
  });

  function changeTeam(next) {
    setTeams((current) => current.map((entry, index) => (index === slot ? next : entry)));
    storeTeam(slot, next, pool);
  }

  function loadTeams(entries) {
    setTeams((current) => current.map((entry, index) => entries.findLast(({ slot: target }) => target === index)?.team ?? entry));
    storeTeams(entries, pool);
    if (!entries.some(({ slot: target }) => target === slot)) openSlot(entries[0].slot);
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
  const keep = (response, chosen = matchTeam, history = [], around = setting) => storeMatch(data.regulation, matchId.current, { ...response, history, ...around }, chosen);

  const resume = () => run(async () => {
    setMatchData(await loadData(saved.match.pool).catch(() => { throw new Error('ポケモンのデータを読み込めませんでした。もう一度お試しください。'); }));
    matchId.current = saved.id;
    setMatch(saved.match);
    setSetting({ stage: saved.match.stage, cpuTeam: saved.match.cpuTeam ?? null });
    setMatchTeam(saved.team);
    show(saved.match.options?.type === 'select' ? 'selection' : 'battle');
    setSaved(null);
  });

  function leave() {
    forgetMatch(saved ? saved.id : matchId.current);
    setSaved(null);
    show('setup');
  }

  function finish(finished) {
    forgetMatch(matchId.current);
    setMatch(finished);
    show('result');
  }

  async function open(chosen, { level = difficulty, from = pool, as = style, against = teams[cpuSlot]?.length >= min ? teams[cpuSlot] : null } = {}) {
    if (saved && !warned) {
      setWarned(true);
      throw new Error('途中の対戦があります。もう一度押すと、それをやめて新しく始めます。');
    }
    const response = await startMatch(chosen, { difficulty: level, pool: from, style: as, opponentTeam: against ?? undefined });
    matchId.current = `${Date.now()}-${Math.random()}`;
    const around = { stage: drawStage(stageChoice, setting.stage), cpuTeam: against };
    setSetting(around);
    follow(response, chosen, around);
    setMatchTeam(chosen);
    setMatchData(await loadData(from));
    setSaved(null);
    show('selection');
  }
  const begin = (chosen, options) => run(() => open(chosen, options));
  const randomize = () => run(async () => changeTeam(await fetchRandomTeam(pool, style)));
  // Leaves an edited team alone, but fills an empty one, so the team can be changed afterwards.
  const quickMatch = () => run(async () => {
    const chosen = saved && !warned ? null : await fetchRandomTeam(pool, style);
    await open(chosen);
    if (team.length === 0) changeTeam(chosen);
  });
  const decide = (action) => run(async () => {
    follow(await playTurn(match.battleId, action));
    show('battle');
  });

  return (
    <div className="app">
      <header className="app-header">
        <h1><i aria-hidden="true" /> ポケモン対戦シミュレーター</h1>
        <SoundControl />
        {/* A new tab, so a match that is under way stays open. */}
        <a className="header-link" href={DAMAGE_CALCULATOR} target="_blank" rel="noreferrer">ダメージ計算<span aria-hidden="true"> ↗</span><span className="visually-hidden">（新しいタブで開く）</span></a>
      </header>

      {error && ['setup', 'failed', 'result'].includes(screen) && (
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
              <p>6匹まで編成して、{picks}匹を選んで戦う{styleOf(style).label}。<span className="nowrap">{pool === DEFAULT_POOL ? `レギュレーション ${data.regulation}` : '全ポケモン・テラスタルあり'}</span></p>
            </div>
            <button type="button" className="quick-match" disabled={busy} onClick={quickMatch}>
              {busy ? '準備中…' : 'おまかせですぐ対戦'}
            </button>
          </section>
          {saved && (
            <section className="setup-resume" aria-label="途中の対戦">
              <p>途中の対戦があります。</p>
              <button type="button" className="quick-match" disabled={busy} onClick={resume}>続きから対戦する</button>
              <TwoStepButton disabled={busy} onConfirm={leave} label="やめる" confirm="本当にやめる" />
            </section>
          )}
          <div className="setup-columns">
            <section className="setup-settings" aria-label="対戦の設定">
              <ChoiceRow legend="対戦形式" name="style" choices={STYLES} value={style} onChange={changeStyle} disabled={busy} />
              <ChoiceRow legend="使えるポケモン" name="pool" choices={POOLS} value={pool} onChange={changePool} disabled={busy} />
              <ChoiceRow legend="CPUの強さ" name="difficulty" choices={DIFFICULTIES} value={difficulty} onChange={setDifficulty} disabled={busy} />
              <CpuTeamPicker teams={teams} min={min} value={cpuSlot} onChange={setCpuSlot} disabled={busy} />
              <StagePicker value={stageChoice} onChange={(next) => { setStageChoice(next); storeStage(next); }} disabled={busy} />
            </section>
            <div className="setup-team">
              <TeamTabs teams={teams} selected={slot} onSelect={openSlot} disabled={busy} />
              <TeamEditor key={`${pool}-${slot}`} data={data} min={min} team={team} onChange={changeTeam} onRandom={randomize} onStart={() => begin(team)} busy={busy} />
              <TeamText key={pool} data={data} teams={teams} slot={slot} onLoad={loadTeams} busy={busy} />
            </div>
          </div>
        </main>
      )}

      {screen === 'selection' && (
        <SelectionScreen data={matchData} stage={setting.stage} match={match} busy={busy} error={error} onDecide={decide} onLeave={leave} />
      )}

      {screen === 'battle' && (
        <BattleScreen data={matchData} stage={setting.stage} initialMatch={match} onLeave={leave} onProgress={(response, history) => keep(response, matchTeam, history)} onEnd={finish} />
      )}

      {screen === 'result' && (
        <ResultScreen match={match} busy={busy} onRematch={() => begin(matchTeam, { level: match.difficulty, from: match.pool, as: match.style, against: setting.cpuTeam })} onReturnToSetup={() => show('setup')} />
      )}
    </div>
  );
}
