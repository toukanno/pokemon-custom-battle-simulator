import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import BattleDetails, { FieldSummary } from './BattleDetails';
import CopyButton from './CopyButton';
import ReviewControls from './ReviewControls';
import Countdown from './Countdown';
import TypeBadge from './TypeBadge';
import PokemonSprite, { ItemSprite } from './PokemonSprite';
import { sound } from '../audio/player';
import { fetchAdvice, playTurn } from '../utils/api';
import BattleFx from '../utils/battleFx';
import { BOOST_LABELS, activeMembers, effectivenessInfo, megaForms, spriteUrls } from '../utils/champions';
import { fetchBackView } from '../utils/pictures';
import { CUT_IN, REVEAL, arrange, cueFor } from '../utils/cues';
import { categoryJa, statusJa, typeJa } from '../utils/ja';
import { pace } from '../utils/pace';
import { writeReport } from '../utils/report';
import { stageImage, stageOf } from '../utils/stages';
import { tuneFor } from '../audio/tunes';
import { styleOf } from '../utils/styles';
import TYPE_COLORS from '../utils/typeColors';
import useDecisionClock from '../utils/useDecisionClock';

// What the simulator offers when no move of the set can be used.
const FORCED_MOVES = {
  struggle: { ja: 'わるあがき', type: 'normal', category: 'physical', power: 50, accuracy: null, note: '出せる技がないときの技。使うと自分の最大HPの1/4が減る。' },
  recharge: { ja: '反動で動けない', type: 'normal', category: 'status', power: 0, accuracy: null, plain: true },
};
const HINTS = 3; // for each match
const SHOW_MATCH_TIME = 5 * 60_000;
const RESULT_LABELS = { player: '勝利！', opponent: '敗北…', draw: '引き分け' };
const NOTHING_BLOCKED = { trapped: false, moves: [] };
// The longest the server counts for showing a turn; a phone may have slept meanwhile.
const MAX_PLAYBACK = 60_000;
// A second tap this soon was meant for the button that was there before.
const DOUBLE_TAP = 250;
const CHANGES = new Set(['mega', 'tera']);
const TERRAINS = ['electricterrain', 'grassyterrain', 'psychicterrain', 'mistyterrain'];

const wait = (ms, control) => new Promise((resolve) => {
  const finish = () => {
    clearTimeout(timer);
    control.current = null;
    resolve();
  };
  const timer = setTimeout(finish, ms);
  control.current = finish;
});

const moveInfo = (data, id) => data.moves[id] ?? FORCED_MOVES[id] ?? { ...FORCED_MOVES.struggle, ja: id };

const toHistory = (events) => arrange(events).map(({ type, side, text }) => ({ type, side, text }));

/** Leaves out what the server has turned down for the rest of this decision. */
function withoutBlocked(options, { trapped, moves }) {
  if (!options) return options;
  return {
    ...options,
    ...(trapped && { trapped, switches: [] }),
    ...(options.moves && { moves: options.moves.map((move) => (moves.includes(move.id) ? { ...move, disabled: true } : move)) }),
  };
}

const placeKey = ({ side, position = 0 }) => `${side}${position}`;
const memberAt = (state, { side, position = 0 }) => state?.[side]?.team[state[side].actives?.[position] ?? state[side].active];

/** What the effects need to know about whoever a cue is about. `beasts` are the monsters that came in before. */
function dress(cue, state, monsters, beasts) {
  const member = cue.side && memberAt(state, cue);
  if (!member) return cue;
  if (cue.kind === 'mega') return { ...cue, name: member.ja };
  if (cue.kind === 'tera') return { ...cue, name: `テラスタル・${typeJa(cue.element)}` };
  if (cue.big) return { ...cue, face: spriteUrls(member.sprite) };
  // Only the opponent's originals are the ones let loose, and they do it once.
  if (cue.kind === 'switch' && monsters && cue.side === 'opponent' && typeof member.sprite === 'string' && !beasts.has(member.ja)) {
    beasts.add(member.ja);
    return { ...cue, beast: true, element: member.types[0], name: member.ja, time: 1700 };
  }
  return cue;
}

const prefersStillness = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** The places of the field that need an order, one after the other. A single battle has one. */
function placesToOrder(options) {
  if (!options?.slots) return [0];
  const places = options.slots.flatMap((slot, place) => (slot ? place : []));
  // With fewer Pokémon left than empty places, some of those stay empty.
  return options.type === 'switch' ? places.slice(0, new Set(places.flatMap((place) => options.slots[place].switches)).size) : places;
}

/** What can be chosen for one place, after what the places before it have taken. */
function optionsAt(options, place, plan) {
  if (!options?.slots) return options;
  const { canMega, canTera, switches, ...slot } = options.slots[place];
  return {
    ...slot, type: options.type, switches: switches.filter((index) => !plan.some((action) => action.type === 'switch' && action.index === index)),
    canMega: canMega && !plan.some(({ mega }) => mega), canTera: plan.some(({ tera }) => tera) ? undefined : canTera,
  };
}

function promptFor(match, plan = []) {
  if (match.result) return RESULT_LABELS[match.result.winner];
  const place = placesToOrder(match.options)[plan.length];
  const options = optionsAt(match.options, place, plan);
  if (options.type === 'switch') return options.reviving ? '復活させるポケモンを選んでください。' : `${plan.length > 0 ? 'もう1匹、' : ''}次に出すポケモンを選んでください。`;
  return `${activeMembers(match.view.player)[place].ja}はどうする？`;
}

/**
 * Plays a match. With `review` it shows one that is over instead, step by step:
 * { total, auto, load(step), onPlay(match) }. With `shared` one of two people at
 * the same device chooses, or both watch: { label, onWatched, onChoose(action) }.
 */
export default function BattleScreen({ data, stage, initialMatch, review = null, shared = null, series = null, occasion = null, replaces = false, onProgress, onLeave, onEnd }) {
  const [match, setMatch] = useState(initialMatch);
  const [scene, setScene] = useState(initialMatch.events[0]?.state ?? initialMatch.view);
  const [panel, setPanel] = useState('menu');
  const [message, setMessage] = useState('');
  const [history, setHistory] = useState(initialMatch.history ?? []);
  // What goes on at each place of the field. It stays until something else happens there, so that nobody stops halfway.
  const [effects, setEffects] = useState({});
  const [phase, setPhase] = useState('showing'); // showing -> choosing -> sending -> showing
  const [skipped, setSkipped] = useState(false);
  const [mega, setMega] = useState(false);
  const [tera, setTera] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [error, setError] = useState(null);
  const [blocked, setBlocked] = useState([]); // what the server turned down, for each place
  const [plan, setPlan] = useState([]); // in a double battle, the orders given so far this turn
  const [aiming, setAiming] = useState(null); // a move that still needs someone to hit
  const [played, setPlayed] = useState(0); // how long showing the turn took
  const respondedAt = useRef(0);
  const releaseWait = useRef(null);
  const fastForward = useRef(false);
  const playback = useRef(0);
  const controls = useRef(null);
  const moveFocus = useRef(true);
  const openedAt = useRef(0);
  const onExpire = useRef(null);
  const givingUp = useRef(false);
  const camera = useRef(null);
  const canvas = useRef(null);
  const backdrop = useRef(null);
  const fx = useRef(null);
  const beasts = useRef(new Set());

  const isReview = Boolean(review);
  // What the CPU would do now, and how often it has been asked.
  const [advice, setAdvice] = useState({ used: 0, revision: null, lines: null });
  const [auto, setAuto] = useState(review?.auto ?? false); // goes on by itself while watching

  const watched = useRef(null);
  useEffect(() => { watched.current = shared?.onWatched ?? null; });

  /** Shows a response event by event, then opens the next choice. */
  const show = useCallback(async (response) => {
    playback.current += 1;
    const id = playback.current;
    const current = () => playback.current === id;
    fastForward.current = false;
    respondedAt.current = Date.now();
    setSkipped(false);
    setPhase('showing');
    const still = prefersStillness();
    const events = arrange(response.events);
    for (const [index, event] of events.entries()) {
      if (!fastForward.current) {
        const cue = dress(cueFor(events, index, (id) => moveInfo(data, id), { ending: Boolean(response.result) }), event.state, response.monsters, beasts.current);
        const shown = cue.kind && { [placeKey(cue)]: { ...cue, key: `${response.revision}-${index}` } };
        // On the page before anything is drawn over it: the effects look up who stands where.
        flushSync(() => {
          if (!CHANGES.has(cue.kind) || still) setScene(event.state);
          if (still) setEffects(shown ?? {});
          else if (shown) setEffects((now) => ({ ...now, ...shown }));
          if (event.type !== 'turn') setMessage(event.text);
        });
        if (!still) fx.current?.play(cue);
        sound.cue(cue);
        if (CHANGES.has(cue.kind) && !still) {
          await wait(REVEAL / pace.current, releaseWait);
          if (!current()) return;
          setScene(event.state);
          if (!fastForward.current) await wait((cue.time - REVEAL) / pace.current, releaseWait);
        } else await wait((still ? Math.min(cue.time, 620) : cue.time) / pace.current, releaseWait);
        if (!current()) return;
      }
    }
    setHistory((lines) => [...lines, ...toHistory(response.events)]);
    if (watched.current && !response.result) {
      watched.current();
      return;
    }
    setMatch(response);
    setScene(response.view);
    setEffects({});
    setMega(false);
    setTera(false);
    const giveUp = givingUp.current && !response.result;
    setPanel(giveUp ? 'forfeit' : 'menu');
    givingUp.current = false;
    setBlocked([]);
    setPlan([]);
    setPlayed(Math.min(Date.now() - respondedAt.current, MAX_PLAYBACK));
    setMessage(isReview && !response.result ? 'この場面の先を見るか、ここからやり直せます。' : promptFor(response));
    if (giveUp) setMessage('この対戦をギブアップしますか？');
    setPhase('choosing');
  }, [data, isReview]);

  const stop = useCallback(() => {
    playback.current += 1;
    releaseWait.current?.();
  }, []);

  useEffect(() => {
    if (!canvas.current?.getContext) return undefined;
    const drawing = new BattleFx({ front: canvas.current, back: backdrop.current, camera: camera.current });
    fx.current = drawing;
    return () => {
      drawing.clear();
      fx.current = null;
    };
  }, []);

  // A cut-in shows a Pokémon from the front, larger than anywhere else.
  useEffect(() => {
    const own = (match.options?.slots ?? [match.options]).flatMap((slot) => slot?.moves ?? []).map(({ type }) => type);
    const known = [scene.player, scene.opponent].flatMap(({ team }) => team).filter(({ seen, fainted }) => seen && !fainted);
    fx.current?.prepare(known.map(({ sprite }) => spriteUrls(sprite)), ['normal', ...known.flatMap(({ types, moves }) => [...types, ...(moves ?? []).map((move) => moveInfo(data, move).type)]), ...own]);
  }, [scene, data, match]);

  // After a selection these are here already, but not when a match is taken up again.
  useEffect(() => initialMatch.view.player.team.forEach(({ sprite }) => fetchBackView(sprite)), [initialMatch]);

  // The first response already holds the Pokémon being sent out.
  useEffect(() => {
    const timer = setTimeout(() => show(initialMatch), 0);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [show, stop, initialMatch]);

  const { picks, places } = styleOf(match.style);
  // One side is down to its last Pokémon.
  const tight = [scene.player, scene.opponent].some(({ team }) => team.filter(({ fainted }) => fainted).length >= picks - 1);
  const tune = tuneFor({ stage: stageOf(stage).id, occasion, wins: series?.wins, tight });
  useEffect(() => { sound.play(tune, true); }, [tune]);

  const { clock, result } = match;
  const orders = placesToOrder(match.options);
  const place = orders[plan.length] ?? orders[0];
  const options = withoutBlocked(optionsAt(match.options, place, plan), blocked[place] ?? NOTHING_BLOCKED);
  const matchLeft = Math.max(0, clock.match - played);
  const { used, expired, readTime } = useDecisionClock({
    limit: phase === 'showing' || result || review || shared ? null : Math.min(clock.turn, matchLeft),
    decision: match.revision, paused: phase === 'sending', onExpire,
  });

  async function act(action) {
    if (phase !== 'choosing') return;
    setPhase('sending');
    setError(null);
    if (shared) {
      shared.onChoose(action);
      return;
    }
    try {
      const response = await playTurn(match.battleId, { ms: readTime(), ...action, elapsed: Date.now() - respondedAt.current });
      onProgress(response, [...history, ...toHistory(response.events)]);
      moveFocus.current = true;
      await show(response);
    } catch (failure) {
      if (action.type === 'forfeit') {
        // Giving up has to work even when the match can't go on.
        onLeave();
        return;
      }
      const { trapped = false, disabled, position = 0 } = failure.details ?? {};
      setBlocked((now) => {
        const before = now[position] ?? NOTHING_BLOCKED;
        return Object.assign([...now], { [position]: { trapped: before.trapped || trapped, moves: disabled ? [...before.moves, disabled] : before.moves } });
      });
      if (action.type === 'pair') {
        // The orders are given again from the first Pokémon, with nothing left over from the second.
        setPlan([]);
        setAiming(null);
        setMega(false);
        setTera(false);
        setPanel('menu');
        setMessage(promptFor(match));
      }
      setError(failure.message);
      moveFocus.current = true;
      setPhase('choosing');
    }
  }

  /** Goes to a step of a finished match and shows what happened in it. */
  async function goTo(step) {
    stop();
    setPhase('sending');
    setError(null);
    try {
      const response = await review.load(step);
      // Steps in between weren't shown, so the log starts over.
      if (step !== match.revision + 1) setHistory([]);
      await show(response);
    } catch (failure) {
      setError(failure.message);
      setPhase('choosing');
    }
  }

  const goOn = useRef(null);
  useEffect(() => { goOn.current = () => goTo(match.revision + 1); });
  useEffect(() => {
    if (!auto || phase !== 'choosing' || panel === 'details' || error || match.revision >= (review?.total ?? 0)) return undefined;
    const timer = setTimeout(() => goOn.current(), 500 / pace.current);
    return () => clearTimeout(timer);
  }, [auto, phase, panel, error, match, review]);

  useEffect(() => { onExpire.current = (ms) => act({ type: 'timeout', ms }); });

  // The button that was pressed disappears with its panel, so hand the keyboard
  // focus to the first choice of the next one.
  useEffect(() => {
    if (phase !== 'choosing' || !moveFocus.current) return;
    controls.current?.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    moveFocus.current = false;
  }, [phase, panel]);

  function open(next, given = plan) {
    sound.cue({ kind: 'press' });
    moveFocus.current = true;
    openedAt.current = window.performance.now();
    setPanel(next);
    setMessage({
      fight: '使う技を選んでください。', switch: '交代するポケモンを選んでください。',
      forfeit: 'この対戦をギブアップしますか？', target: 'だれに使いますか？',
    }[next] ?? promptFor(match, given));
  }

  async function ask() {
    setAdvice((now) => ({ ...now, revision: match.revision, lines: ['考え中…'] }));
    try {
      const actions = await fetchAdvice(match.battleId);
      const lines = actions.flatMap((action, i) => (action ? describeOrder(action, data, onField, i, match.view.player.team) : []));
      setAdvice((now) => ({ used: now.used + 1, revision: match.revision, lines }));
    } catch (failure) {
      setAdvice((now) => ({ ...now, revision: match.revision, lines: [failure.message] }));
    }
  }

  function skip() {
    fastForward.current = true;
    setSkipped(true);
    fx.current?.clear();
    sound.hush();
    releaseWait.current?.();
  }

  function ignoreDoubleTap(event) {
    if (window.performance.now() - openedAt.current < DOUBLE_TAP) event.stopPropagation();
  }

  /** Gives one Pokémon its order. The turn is sent once everyone has theirs. */
  function order(action) {
    if (places === 1) return act(action);
    const next = [...plan, action];
    if (next.length === orders.length) return act({ type: 'pair', actions: match.options.slots.map((_, i) => next[orders.indexOf(i)] ?? null) });
    goOnWith(next);
    return undefined;
  }

  function goOnWith(next) {
    setPlan(next);
    setMega(false);
    setTera(false);
    open('menu', next);
  }

  function chooseMove(move) {
    const action = { type: 'move', move: move.id, mega: mega && Boolean(options.canMega), tera: tera && Boolean(options.canTera) };
    if (!move.aimed) {
      order(action);
      return;
    }
    setAiming({ action, places: move.places });
    open('target');
  }

  const visible = phase !== 'choosing' ? phase : review ? (panel === 'details' ? 'details' : 'review') : result ? 'result' : panel === 'forfeit' ? 'forfeit' : expired ? 'retry'
    : options.type === 'switch' && panel !== 'details' ? 'switch' : panel;

  const terrain = scene.fields.find(({ id }) => TERRAINS.includes(id));
  const fighters = ['opponent', 'player'].flatMap((side) => shownOn(scene[side]).flatMap((member, position) => (member ? { side, position, member } : [])));
  const own = activeMembers(match.view.player)[place];
  const onField = { player: activeMembers(match.view.player), opponent: activeMembers(match.view.opponent) };
  // テラバースト becomes a move of the Tera type once the change is chosen.
  const typeAfter = (move) => (tera && options.canTera && move.id === 'terablast' ? { ...move, type: options.canTera } : move);
  const megaForm = own && megaForms(data, own.species).find(({ stone }) => stone === own.item)?.form;

  return (
    <main className="arena-shell">
      <header className="arena-heading">
        <h2>{stageOf(stage).ja}{data.tera && <span className="pool-mark">全ポケモン</span>}</h2>
        {review ? <button type="button" className="secondary" onClick={onLeave}>見返すのをやめる</button> : shared ? <span className="pool-mark">{shared.label}</span> : <div className="arena-clocks">
          {matchLeft - used <= SHOW_MATCH_TIME && !result && <Countdown label="試合" ms={matchLeft - used} urgentBelow={60_000} />}
          {phase !== 'showing' && !result && <Countdown label="選択" ms={Math.min(clock.turn, matchLeft) - used} ticking />}
          <Countdown label="持ち時間" ms={clock.player - used} urgentBelow={45_000} />
        </div>}
      </header>

      <div className="arena-frame">
        <div className={`arena-landscape ${stageOf(stage).dark ? 'dark' : ''} ${places > 1 ? 'pair' : ''}`}>
          <div className="arena-camera" ref={camera} aria-hidden="true">
            <div className="arena-scenery" style={{ backgroundImage: `url('${stageImage(stage)}')` }} />
            {scene.weather && <div className="arena-weather" data-weather={scene.weather.id} />}
            {terrain && <div className="arena-terrain" data-terrain={terrain.id} />}
            <canvas ref={backdrop} className="arena-canvas behind" />
            {fighters.map(({ side, position, member }) => <Combatant key={`${side}${position}`} member={member} side={side} position={position} effect={effects[`${side}${position}`]} />)}
            <canvas ref={canvas} className="arena-canvas" />
            {fighters.map(({ side, position }) => <Remark key={`${side}${position}`} side={side} position={position} effect={effects[`${side}${position}`]} />)}
          </div>
          <span className="arena-turn">TURN <b>{String(Math.max(1, scene.turn)).padStart(2, '0')}</b></span>
          {['opponent', 'player'].map((side) => {
            const members = shownOn(scene[side]);
            return (
              <section key={side} className={`arena-huds ${side}`} aria-label={side === 'player' ? '自分のポケモン' : '相手のポケモン'}>
                {members.map((member, i) => member && <Hud key={i} member={member} isPlayer={side === 'player'} choosing={places > 1 && phase === 'choosing' && !result && !review && side === 'player' && i === place}
                  party={i === members.findIndex(Boolean) ? partyOf(scene[side], picks, side === 'player' && match.view.player.team) : null} />)}
              </section>
            );
          })}
        </div>
        <FieldSummary state={scene} />

        <div className="arena-console">
          <div className="arena-dialogue">
            <span className="arena-dialogue-label">{{ showing: 'ターン進行', sending: '通信中' }[phase] ?? (result ? '対戦終了' : review ? '見返し中' : 'バトルコマンド')}</span>
            <p role="status" aria-atomic="true">{phase === 'sending' ? '通信中…' : message}</p>
            {phase === 'choosing' && !result && !review && !shared && clock.idle > 0 && (
              <p className="arena-warning">時間切れのため、自動で行動しました。{options.type === 'move' && '続けてもう一度時間切れになると負けです。'}</p>
            )}
            {phase === 'choosing' && plan.map((action, i) => <p key={i} className="arena-plan">{describeOrder(action, data, onField, orders[i], match.view.player.team)}</p>)}
            {error && <p className="arena-error" role="alert">{error}</p>}
          </div>

          <div className="arena-controls" ref={controls} role="group" aria-label="対戦の操作" onClickCapture={ignoreDoubleTap}>
            {visible === 'review' && (
              <ReviewControls step={match.revision} total={review.total} turn={match.view.turn} over={Boolean(result)} replaces={replaces} auto={auto} onAuto={() => setAuto(!auto)}
                onStep={goTo} onDetails={() => open('details')} onPlay={() => review.onPlay(match)} />
            )}
            {visible === 'menu' && (
              <div className="arena-command-grid">
                <button type="button" className="arena-primary" onClick={() => open('fight')}><CommandIcon name="fight" />たたかう</button>
                <button type="button" onClick={() => open('switch')}><CommandIcon name="switch" />ポケモン</button>
                <button type="button" onClick={() => open('details')}><CommandIcon name="intel" />状況</button>
                <button type="button" onClick={() => open('forfeit')}><CommandIcon name="leave" />ギブアップ</button>
                {plan.length > 0 && <BackButton onClick={() => goOnWith([])} />}
              </div>
            )}
            {visible === 'fight' && (
              <>
                {options.canMega && (
                  <button type="button" className="arena-mega" aria-pressed={mega} onClick={() => setMega(!mega)}>
                    <span aria-hidden="true">✦</span>メガシンカ<b>{mega ? 'する' : 'しない'}</b><small>{megaForm ? `特性は${data.abilities[megaForm.ability]}になる` : '技の前に変化'}</small>
                  </button>
                )}
                {options.canTera && (
                  <button type="button" className="arena-mega arena-tera" style={{ '--tera': TYPE_COLORS[options.canTera] }} aria-pressed={tera} onClick={() => setTera(!tera)}>
                    <span aria-hidden="true">◆</span>テラスタル<b>{tera ? 'する' : 'しない'}</b><small>{options.canTera === 'stellar' ? 'ステラの力をまとう' : `${typeJa(options.canTera)}タイプになる`}</small>
                  </button>
                )}
                <div className={`arena-command-grid ${explaining ? 'explaining' : ''}`}>
                  {options.moves.map((move) => (
                    <MoveButton key={move.id} info={moveInfo(data, move.id)} move={typeAfter(move)} explaining={explaining}
                      onField={onField} onClick={() => chooseMove(move)} />
                  ))}
                </div>
                <div className="arena-command-grid">
                  <BackButton onClick={() => open('menu')} />
                  <button type="button" className="arena-back" aria-pressed={explaining} onClick={() => setExplaining(!explaining)}>効果とダメージの目安{explaining ? 'を隠す' : ''}</button>
                </div>
              </>
            )}
            {visible === 'target' && aiming && (
              <>
                <div className="arena-command-grid">
                  {aiming.places.map((target) => (
                    <TargetButton key={`${target.side}${target.position}`} target={target} member={onField[target.side][target.position]} onClick={() => order({ ...aiming.action, target: { side: target.side, position: target.position } })} />
                  ))}
                </div>
                <BackButton onClick={() => open('fight')} />
              </>
            )}
            {visible === 'switch' && (
              <>
                <Bench data={data} view={match.view} options={options} onPick={(index) => order({ type: 'switch', index })} />
                {options.type === 'move' ? <BackButton onClick={() => open('menu')} /> : (
                  <div className="arena-command-grid">
                    {plan.length > 0 && <BackButton onClick={() => goOnWith([])} />}
                    <button type="button" onClick={() => open('details')}><CommandIcon name="intel" />状況</button>
                    <button type="button" onClick={() => open('forfeit')}><CommandIcon name="leave" />ギブアップ</button>
                  </div>
                )}
              </>
            )}
            {visible === 'details' && (
              <>
                {!review && !shared && options && (
                  <div className="arena-advice">
                    {advice.lines && advice.revision === match.revision && <p role="status">CPU「つよい」なら：{advice.lines.join('／')}</p>}
                    {advice.revision !== match.revision && <button type="button" disabled={advice.used >= HINTS} onClick={ask}>ヒントを聞く（残り{HINTS - advice.used}回）</button>}
                  </div>
                )}
                <BattleDetails data={data} view={match.view} series={series} />
                <BackButton onClick={() => open('menu')} />
              </>
            )}
            {visible === 'forfeit' && (
              <div className="arena-command-grid">
                <button type="button" onClick={() => open('menu')}>続ける</button>
                <button type="button" onClick={() => act({ type: 'forfeit' })}>ギブアップする</button>
              </div>
            )}
            {visible === 'retry' && (
              <>
                <button type="button" className="arena-primary arena-result" onClick={() => act({ type: 'timeout' })}>もう一度送る</button>
                <button type="button" className="arena-back" onClick={() => open('forfeit')}>ギブアップ</button>
              </>
            )}
            {visible === 'showing' && !skipped && (
              <>
                {review && auto && <button type="button" className="arena-back" onClick={() => setAuto(false)}>自動を止める</button>}
                <button type="button" className="arena-skip" onClick={skip}>演出をスキップ <span aria-hidden="true">»</span></button>
                {!review && !shared && <button type="button" className="arena-back" onClick={() => { givingUp.current = true; skip(); }}>ギブアップ</button>}
              </>
            )}
            {visible === 'result' && <button type="button" className="arena-primary arena-result" onClick={() => onEnd(match)}>対戦結果を見る</button>}
          </div>
        </div>
      </div>

      {history.length > 0 && (
        <details className="arena-history">
          <summary>対戦ログ</summary>
          <ol>{history.map((line, index) => <li key={index} data-event={line.type}>{line.text}</li>)}</ol>
          <p className="arena-report">動きがおかしいときは、この場面をコピーして送ってください。<CopyButton read={() => writeReport(match, history)}>場面をコピー</CopyButton></p>
        </details>
      )}
    </main>
  );
}

/** A dot for everyone who takes part. Of the opponent's, just the seen ones are known. */
function partyOf(side, picks, roster) {
  if (!roster) return Array.from({ length: picks }, (_, i) => (i < side.team.filter(({ fainted }) => fainted).length ? 'fainted' : '')).reverse();
  return roster.map(({ index }) => (side.team.find((entry, i) => (entry.index ?? i) === index)?.fainted ? 'fainted' : (side.actives ?? [side.active]).includes(index) ? 'active' : ''));
}

/** An order that was given while the other Pokémon still waits for its own. */
function describeOrder(action, data, onField, place, team) {
  const name = onField.player[place]?.ja;
  if (action.type === 'switch') return `${name ? `${name}：` : ''}${team.find(({ index }) => index === action.index).ja}に交代`;
  const target = action.target && `${action.target.side === 'player' ? '味方の' : ''}${onField[action.target.side][action.target.position]?.ja}に`;
  return `${name}：${action.mega ? 'メガシンカして' : action.tera ? 'テラスタルして' : ''}${target ?? ''}${moveInfo(data, action.move).ja}`;
}

/** Who is seen at the places of one side. */
const shownOn = (side) => side.shownActives ?? (side.shown ? [side.shown] : activeMembers(side));

function Combatant({ member, side, position, effect: current }) {
  const lead = current?.big ? CUT_IN : 0;
  return (
    <div className={`arena-combatant ${side} place-${position}`}>
      <div className="arena-platform" />
      <div className={`arena-model ${member.tera && !member.fainted ? 'terastallized' : ''}`} data-status={member.status ?? undefined} style={member.tera ? { '--tera': TYPE_COLORS[member.tera] } : undefined}>
        <div key={current?.key ?? member.species} className={`arena-figure ${current?.kind ?? ''}`} data-element={current?.element} data-beast={current?.beast} data-fainted={member.fainted && current?.kind !== 'faint'}
          style={current?.contact ? { '--aura': TYPE_COLORS[current.element], '--lead': `${lead}ms`, '--contact': `${current.contact - lead}ms` } : current?.strength ? { '--force': Math.min(2.2, current.strength) } : undefined}>
          <PokemonSprite sprite={member.sprite} size={128} back={side === 'player'} standing />
        </div>
      </div>
    </div>
  );
}

/** The number, or the word, that comes with a hit. It lies over the effects. */
function Remark({ side, position, effect: current }) {
  const { kind, amount, key } = current ?? {};
  const tone = kind === 'heal' ? 'heal' : current?.critical ? 'critical' : current?.effectiveness >= 2 ? 'great' : kind === 'hurt' || current?.effectiveness < 1 ? 'slight' : '';
  return (
    <div className={`arena-combatant ${side} place-${position}`}>
      <div className="arena-remark">
        {amount > 0 && <b key={`amount-${key}`} className={`arena-pop ${tone}`} style={{ '--force': Math.min(2, current.strength ?? 1) }}>{kind === 'heal' ? '+' : '−'}{amount}{side === 'opponent' && '%'}</b>}
        {kind === 'banner' && <b key={`banner-${key}`} className={`arena-pop banner ${current.tone}`}>{current.text}</b>}
      </div>
    </div>
  );
}

function Hud({ member, isPlayer, choosing, party }) {
  const percent = Math.max(0, Math.min(100, (member.hp / member.maxHp) * 100));
  const health = member.level ?? (percent > 50 ? 'high' : percent > 20 ? 'mid' : 'low');
  const boosts = Object.entries(member.boosts);
  return (
    <div className={`arena-hud ${member.fainted ? 'fainted' : ''} ${choosing ? 'choosing' : ''}`}>
      <div className="arena-hud-title">
        <strong>{member.ja}</strong>
        {member.tera && <TypeBadge type={member.tera} className="tera-badge" />}
        <span>{{ M: '♂', F: '♀' }[member.gender] ?? ''}</span>
      </div>
      <div className="arena-hp">
        <span>HP</span>
        <div className="arena-hp-track" role="progressbar" aria-label={`${member.ja}のHP`} aria-valuenow={Math.ceil(percent)} aria-valuemin={0} aria-valuemax={100}>
          <div className="arena-hp-lost" style={{ width: `${percent}%` }} />
          <div className={`arena-hp-fill ${health}`} style={{ width: `${percent}%` }} />
        </div>
      </div>
      <div className="arena-hud-foot">
        {party && (
          <div className="arena-party" role="img" aria-label={`残り${party.filter((state) => state !== 'fainted').length}匹`}>
            {party.map((state, index) => <span key={index} className={state} />)}
          </div>
        )}
        {member.status && <span className="arena-status" data-status={member.status}>{statusJa(member.status)}</span>}
        <span className="arena-hp-number">{isPlayer ? `${member.hp}/${member.maxHp}` : `${Math.ceil(percent)}%`}</span>
      </div>
      {boosts.length > 0 && (
        <ul className="arena-boosts" aria-label="能力変化">
          {boosts.map(([stat, stages]) => <li key={stat} className={stages > 0 ? 'up' : 'down'}>{BOOST_LABELS[stat]}{stages > 0 ? '+' : ''}{stages}</li>)}
        </ul>
      )}
    </div>
  );
}

function Matchup({ effectiveness }) {
  const matchup = effectivenessInfo(effectiveness);
  return <span className={`arena-matchup ${matchup?.tone ?? ''}`}>{matchup ? <><span aria-hidden="true">{matchup.mark}</span> {matchup.label}</> : categoryJa('status')}</span>;
}

/** How a move does against each of the two opponents, and whether it hits the ally as well. */
function PairMatchup({ move, onField }) {
  const foes = move.places.filter(({ side }) => side === 'opponent');
  const ally = !move.aimed && move.places.find(({ side, effectiveness }) => side === 'player' && effectiveness > 0);
  if (foes.every(({ effectiveness }) => typeof effectiveness !== 'number')) return <Matchup effectiveness={null} />;
  return (
    <span className="arena-matchups">
      {foes.map(({ position, effectiveness }) => {
        const matchup = effectivenessInfo(effectiveness);
        return (
          <span key={position} className={`arena-matchup ${matchup?.tone ?? ''}`} title={`${onField.opponent[position]?.ja}に${matchup?.label}`}>
            <span aria-hidden="true">{matchup?.mark}</span><span className="visually-hidden">{onField.opponent[position]?.ja}に{matchup?.label}</span>
          </span>
        );
      })}
      {ally && <span className="arena-matchup ally">味方にも</span>}
    </span>
  );
}

function TargetButton({ target, member, onClick }) {
  return (
    <button type="button" className={`arena-target ${target.side}`} onClick={onClick}>
      <PokemonSprite sprite={member.sprite} size={44} />
      <span className="arena-bench-text">
        <small>{target.side === 'player' ? '味方' : '相手'}</small>
        <strong>{member.ja}</strong>
      </span>
      {typeof target.effectiveness === 'number' && <Matchup effectiveness={target.effectiveness} />}
    </button>
  );
}

/** About how much HP an attack takes from an opponent with a usual spread. */
function DamageHint({ move, onField }) {
  const hints = move.places ? move.places.flatMap(({ damage, position }) => (damage ? { damage, name: onField.opponent[position]?.ja } : [])) : move.damage ? [{ damage: move.damage }] : [];
  return hints.map(({ damage: [least, most], name }) => (
    <b key={name ?? ''} className="arena-damage">{name && `${name}に`}{least === most ? `約${most}%` : `約${least}〜${most}%`}{least >= 100 && '（倒せる見込み）'}</b>
  ));
}

function MoveButton({ info, move, onField, explaining, onClick }) {
  if (info.plain) return <button type="button" onClick={onClick}>{info.ja}</button>;
  const type = move.type ?? info.type; // abilities, forms and the weather can change it
  return (
    <button type="button" className="arena-move" style={{ '--move-color': TYPE_COLORS[type] }} disabled={move.disabled} onClick={onClick}>
      <strong>{info.ja}</strong>
      {move.places ? <PairMatchup move={move} onField={onField} /> : <Matchup effectiveness={move.effectiveness} />}
      <small className="arena-move-info">
        <span>{typeJa(type)}</span>
        {info.category !== 'status' && <span>{categoryJa(info.category)}</span>}
        {info.power > 0 && <span>威力{info.power}</span>}
        {info.accuracy && <span>命中{info.accuracy}</span>}
      </small>
      {move.maxPp && <span className="arena-pp">PP {move.pp}/{move.maxPp}</span>}
      {explaining && <small className="arena-move-note"><DamageHint move={move} onField={onField} />{info.note ?? '追加の効果はない。'}</small>}
    </button>
  );
}

function Bench({ data, view, options, onPick }) {
  return (
    <div className="arena-roster">
      {options.trapped && <p className="arena-note">今は交代できません。</p>}
      {view.player.team.map((member) => {
        const active = (view.player.actives ?? [view.player.active]).includes(member.index) && !member.fainted;
        const item = data.items[member.item];
        return (
          <button type="button" key={member.index} disabled={!options.switches.includes(member.index)} onClick={() => onPick(member.index)}>
            <PokemonSprite sprite={member.sprite} size={44} />
            <span className="arena-bench-text">
              <strong>{member.ja}</strong>
              <small>{member.fainted ? 'ひんし' : `HP ${member.hp}/${member.maxHp}`}{member.status && `・${statusJa(member.status)}`}{active && '・参加中'}</small>
              <small className="arena-bench-item"><ItemSprite item={item} size={16} />{item?.ja ?? '持ち物なし'}</small>
              <small>{member.moves.map(({ id }) => moveInfo(data, id).ja).join('・')}</small>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function BackButton({ onClick }) {
  return <button type="button" className="arena-back" onClick={onClick}>← 戻る</button>;
}

function CommandIcon({ name }) {
  return <i className={`arena-icon ${name}`} aria-hidden="true" />;
}
