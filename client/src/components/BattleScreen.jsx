import { useEffect, useRef, useState } from 'react';
import { advanceBattle } from '../utils/api';
import { categoryJa, logJa, nameJa, statusJa, typeJa } from '../utils/ja';
import TYPE_COLORS from '../utils/typeColors';
import PokemonSprite from './PokemonSprite';
import './BattleScreen.css';

const SIDES = { player1: 'player', player2: 'opponent' };
const DAMAGE_REASONS = {
  burn: 'やけど', poison: 'どく', toxic: 'もうどく', recoil: '反動', sandstorm: 'すなあらし', roughSkin: 'さめはだ', selfFaint: 'だいばくはつ',
  confusion: '混乱', stealthRock: 'ステルスロック',
};
const STAT_LABELS = {
  attack: '攻撃', defense: '防御', specialAttack: '特攻', specialDefense: '特防',
  speed: '素早さ', accuracy: '命中率', evasion: '回避率',
};
const STRUGGLE = { name: 'わるあがき', type: 'normal', category: 'physical', power: 50 };
const RESULT_LABELS = { player1: '勝利！', player2: '敗北…', draw: '引き分け' };

function activePlayer(state, side) {
  const trainer = state[side];
  return trainer.team[trainer.activePokemonIndex];
}

function activeName(state, side) {
  return side ? nameJa(activePlayer(state, side).name) : '';
}

function eventText(event, state, allMoves) {
  const actor = activeName(state, event.side);
  const target = activeName(state, event.target);
  switch (event.type) {
    case 'turn': return '';
    case 'move':
      return actor + 'の ' + nameJa((allMoves[event.moveId] || STRUGGLE).name) + '！';
    case 'damage': {
      const reason = DAMAGE_REASONS[event.reason];
      return (target || actor) + (reason ? 'は ' + reason + 'で ' : 'に ') + event.amount + ' ダメージ！';
    }
    case 'heal': return (target || actor) + 'の HPが ' + event.amount + ' 回復した！';
    case 'switch': return event.side === 'player1' ? 'いけ、' + actor + '！' : '相手は ' + actor + 'を 繰り出した！';
    case 'faint': return (target || actor) + 'は 倒れた！';
    case 'stat': {
      const message = event.message.includes("won't go any") ? 'はこれ以上変化しない！'
        : event.stages > 0 ? 'が上がった！' : 'が下がった！';
      return target + 'の ' + (STAT_LABELS[event.stat] || event.stat) + message;
    }
    case 'result': return RESULT_LABELS[event.winner || state.winner] || logJa(event.message);
    default: return logJa(event.message);
  }
}

function inputPrompt(state) {
  if (state.winner) return RESULT_LABELS[state.winner];
  if (state.player1.needsSwitch || !activePlayer(state, 'player1').isAlive) {
    return '次に出すポケモンを 選んでください。';
  }
  return activeName(state, 'player1') + 'は どうする？';
}

function markEffect(event, allMoves) {
  if (event.type === 'move') {
    const move = allMoves[event.moveId] || STRUGGLE;
    return { side: SIDES[event.side], kind: move.category === 'status' ? 'charge' : 'attack', color: TYPE_COLORS[move.type] };
  }
  if (['damage', 'heal', 'switch', 'faint'].includes(event.type)) {
    return { side: SIDES[event.target || event.side], kind: event.type };
  }
  return null;
}

export default function BattleScreen({ initialState, allMoves, onBattleEnd }) {
  const [battle, setBattle] = useState(initialState);
  const [scene, setScene] = useState(initialState.battleState);
  const [panel, setPanel] = useState('menu');
  const [message, setMessage] = useState('相手が ' + activeName(initialState.battleState, 'player2') + 'を 繰り出した！');
  const [history, setHistory] = useState([]);
  const [effect, setEffect] = useState(null);
  const [busy, setBusy] = useState(false);
  const [animating, setAnimating] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [error, setError] = useState(null);
  const actionPending = useRef(false);
  const fastForward = useRef(false);
  const waitRef = useRef(null);
  const controller = useRef(null);
  const actionPanelRef = useRef(null);
  const shouldFocus = useRef(false);

  useEffect(() => () => {
    controller.current?.abort();
    waitRef.current?.();
  }, []);

  // The old button disappears when switching panels. Hand keyboard focus to the
  // first available action after a command or a turn finishes.
  useEffect(() => {
    if (!busy && shouldFocus.current) {
      actionPanelRef.current?.querySelector('button:not(:disabled)')?.focus();
      shouldFocus.current = false;
    }
  }, [busy, panel]);

  const player = scene.player1;
  const opponent = scene.player2;
  const playerPokemon = activePlayer(scene, 'player1');
  const needSwitch = player.needsSwitch || !playerPokemon.isAlive;
  const isOver = Boolean(scene.winner);
  const visiblePanel = busy ? 'pending' : isOver ? 'result' : needSwitch ? 'switch' : panel;

  function openPanel(next) {
    shouldFocus.current = true;
    setPanel(next);
    setMessage(next === 'fight' ? '使う技を 選んでください。' : next === 'switch'
      ? '交代するポケモンを 選んでください。'
      : next === 'forfeit' ? 'この対戦を ギブアップしますか？'
        : inputPrompt(scene));
  }

  function waitForEvent(event) {
    if (fastForward.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
    return new Promise((resolve) => {
      function finish() {
        clearTimeout(timer);
        waitRef.current = null;
        resolve();
      }
      const timer = setTimeout(finish, ['move', 'faint', 'switch'].includes(event.type) ? 420 : 245);
      waitRef.current = finish;
    });
  }

  function skipAnimations() {
    fastForward.current = true;
    setSkipped(true);
    waitRef.current?.();
  }

  async function handleAction(playerAction) {
    if (actionPending.current || isOver) return;
    actionPending.current = true;
    fastForward.current = false;
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    setSkipped(false);
    setError(null);
    setMessage('対戦中…');

    try {
      const result = await advanceBattle(battle.battleId, playerAction, request.signal);
      if (request.signal.aborted) return;
      const lines = [];
      setAnimating(true);
      for (const [index, event] of result.events.entries()) {
        if (request.signal.aborted) return;
        const state = event.state || result.battleState;
        const text = eventText(event, state, allMoves);
        if (event.type === 'turn') {
          lines.push({ text: logJa(event.message), type: event.type });
        }
        if (!text) continue;
        lines.push({ text, type: event.type });
        if (fastForward.current) continue;
        setScene(state);
        const nextEffect = markEffect(event, allMoves);
        setEffect(nextEffect ? { ...nextEffect, key: result.revision + '-' + index } : null);
        setMessage(text);
        await waitForEvent(event);
      }
      if (request.signal.aborted) return;
      setHistory((previous) => [...previous, ...lines]);
      setBattle(result);
      setScene(result.battleState);
      setPanel('menu');
      setEffect(null);
      setMessage(inputPrompt(result.battleState));
    } catch (err) {
      if (request.signal.aborted) return;
      setError(err.message || '対戦データを取得できませんでした。もう一度お試しください。');
      setMessage(inputPrompt(scene));
    } finally {
      actionPending.current = false;
      if (!request.signal.aborted) {
        shouldFocus.current = true;
        setBusy(false);
        setAnimating(false);
      }
    }
  }

  function finishBattle() {
    onBattleEnd({
      winner: scene.winner,
      turns: scene.turn,
      playerRemaining: player.team.filter((member) => member.isAlive).length,
      opponentRemaining: opponent.team.filter((member) => member.isAlive).length,
    });
  }

  return (
    <main className="arena-shell">
      <header className="arena-heading">
        <h2>海風アリーナ</h2>
        <span className="arena-match">シングルバトル <span aria-hidden="true">/</span> VS CPU</span>
      </header>

      <div className="arena-frame">
        <div className="arena-landscape">
          <span className="arena-turn">TURN <b>{String(Math.max(1, scene.turn)).padStart(2, '0')}</b></span>
          <Combatant trainer={opponent} side="opponent" effect={effect} />
          <Combatant trainer={player} side="player" effect={effect} />
        </div>

        <div className="arena-console">
          <div className="arena-dialogue">
            <span className="arena-dialogue-label">{busy ? 'ターン進行' : isOver ? '対戦終了' : 'バトルコマンド'}</span>
            <p role="status" aria-atomic="true">{message}</p>
            {error && <p className="arena-error" role="alert">{error}</p>}
          </div>

          <div className="arena-controls" ref={actionPanelRef} aria-label="対戦の操作">
            {visiblePanel === 'menu' && (
              <div className="arena-command-grid">
                <button type="button" className="arena-primary" onClick={() => openPanel('fight')}><CommandIcon name="fight" />たたかう</button>
                <button type="button" onClick={() => openPanel('switch')}><CommandIcon name="switch" />ポケモン</button>
                <button type="button" onClick={() => openPanel('intel')}><CommandIcon name="intel" />状況</button>
                <button type="button" onClick={() => openPanel('forfeit')}><CommandIcon name="leave" />ギブアップ</button>
              </div>
            )}
            {visiblePanel === 'fight' && (
              <>
                <div className="arena-command-grid move-grid">
                  {playerPokemon.moves.map(({ id, pp, maxPp }) => (
                    <MoveButton key={id} move={allMoves[id] || STRUGGLE} pp={pp} maxPp={maxPp} locked={isLocked(playerPokemon, id)}
                      onClick={() => handleAction({ type: 'move', moveId: id })} />
                  ))}
                </div>
                <BackButton onClick={() => openPanel('menu')} />
              </>
            )}
            {visiblePanel === 'switch' && (
              <>
                <div className="arena-roster">
                  {player.team.map((member, index) => {
                    const active = index === player.activePokemonIndex;
                    return (
                      <button type="button" key={index} disabled={active || !member.isAlive}
                        onClick={() => handleAction({ type: 'switch', pokemonIndex: index })}>
                        <span className="arena-reserve"><PokemonSprite species={member.speciesId} size={36} />{nameJa(member.name)}</span>
                        <small>{active ? '参加中' : member.isAlive ? '交代する' : 'ひんし'} ・ {member.currentHp}/{member.stats.hp} HP</small>
                      </button>
                    );
                  })}
                </div>
                {!needSwitch && <BackButton onClick={() => openPanel('menu')} />}
              </>
            )}
            {visiblePanel === 'intel' && (
              <>
                <BattleIntel scene={scene} intel={battle.intel} />
                <BackButton onClick={() => openPanel('menu')} />
              </>
            )}
            {visiblePanel === 'forfeit' && (
              <div className="arena-command-grid">
                <button type="button" onClick={() => openPanel('menu')}>戻る</button>
                <button type="button" onClick={() => handleAction({ type: 'forfeit' })}>ギブアップする</button>
              </div>
            )}
            {visiblePanel === 'pending' && animating && !skipped && (
              <button type="button" className="arena-skip" onClick={skipAnimations}>演出をスキップ <span aria-hidden="true">»</span></button>
            )}
            {visiblePanel === 'result' && <button type="button" className="arena-primary arena-result" onClick={finishBattle}>対戦結果を見る</button>}
          </div>
        </div>
      </div>
      {history.length > 0 && (
        <details className="arena-history">
          <summary>対戦ログ <span>{history.length} 件</span></summary>
          <ol>{history.map((line, index) => <li key={index} data-event={line.type}>{line.text}</li>)}</ol>
        </details>
      )}
    </main>
  );
}

function Combatant({ trainer, side, effect }) {
  const member = trainer.team[trainer.activePokemonIndex];
  const maxHp = member.stats.hp;
  const hpPercent = Math.max(0, Math.min(100, (member.currentHp / maxHp) * 100));
  const health = hpPercent > 50 ? 'high' : hpPercent > 20 ? 'mid' : 'low';
  const isPlayer = side === 'player';
  const currentEffect = effect?.side === side ? effect : null;

  return (
    <div className={'arena-combatant ' + side} aria-label={isPlayer ? '自分のポケモン' : '相手のポケモン'}>
      <div className="arena-platform" aria-hidden="true" />
      <div className="arena-model" aria-hidden="true">
        <div key={currentEffect?.key || member.speciesId || member.name}
          className={'arena-figure ' + (currentEffect?.kind || '')}
          data-fainted={!member.isAlive && currentEffect?.kind !== 'damage'}>
          <PokemonSprite species={member.speciesId} size={128} />
        </div>
        {currentEffect && (
          <i key={'fx-' + currentEffect.key} className={'arena-fx ' + currentEffect.kind} style={{ '--fx-color': currentEffect.color }} />
        )}
      </div>
      <div className="arena-hud">
        <div className="arena-hud-title"><strong>{nameJa(member.name)}</strong><span>Lv.{member.level}</span></div>
        <div className="arena-hp">
          <span>HP</span>
          <div className="arena-hp-track" role="progressbar" aria-label={nameJa(member.name) + 'のHP'}
            aria-valuenow={member.currentHp} aria-valuemin={0} aria-valuemax={maxHp}>
            <div className={'arena-hp-fill ' + health} style={{ width: hpPercent + '%' }} />
          </div>
        </div>
        <div className="arena-hud-foot">
          <div className="arena-party" aria-label={'残り ' + trainer.team.filter((entry) => entry.isAlive).length + '体'}>
            {trainer.team.map((entry, index) => (
              <span key={index} className={entry.isAlive ? index === trainer.activePokemonIndex ? 'active' : '' : 'fainted'} />
            ))}
          </div>
          {member.status && <span className="arena-status">{statusJa(member.status)}</span>}
          {isPlayer && <span className="arena-hp-number">{member.currentHp}/{maxHp}</span>}
        </div>
      </div>
    </div>
  );
}

// A Choice item leaves only the first move, or Struggle once its PP runs out.
function isLocked(pokemon, moveId) {
  return Boolean(pokemon.lockedMove) && moveId !== pokemon.lockedMove && moveId !== 'struggle';
}

function MoveButton({ move, pp, maxPp, locked, onClick }) {
  return (
    <button type="button" className="arena-move" style={{ '--move-color': TYPE_COLORS[move.type] }}
      disabled={pp === 0 || locked} onClick={onClick}>
      <strong>{nameJa(move.name)}</strong>
      <small>{typeJa(move.type)} ・ {categoryJa(move.category)}{move.power ? ' ・ 威力 ' + move.power : ''}</small>
      {maxPp > 0 && <span className="arena-pp">PP {pp}/{maxPp}</span>}
    </button>
  );
}

function BattleIntel({ scene, intel }) {
  const opponent = activePlayer(scene, 'player2');
  const player = activePlayer(scene, 'player1');
  const viableMoves = new Set(player.moves.filter((move) => move.pp !== 0 && !isLocked(player, move.id)).map((move) => move.id));
  const bestMove = intel?.bestMoves?.find((move) => viableMoves.has(move.moveId));
  const threats = intel?.threat?.threats || [];
  const fields = ['player1', 'player2'].flatMap((side) => {
    const hazards = scene[side].hazards || intel?.fieldState?.hazards?.[side];
    if (!hazards) return [];
    const names = [hazards.stealthRock && 'ステルスロック', hazards.toxicSpikes && 'どくびし ×' + hazards.toxicSpikes].filter(Boolean);
    return names.length ? [(side === 'player1' ? '自分側 ' : '相手側 ') + names.join('・')] : [];
  });

  return (
    <div className="arena-intel">
      <p>相手タイプ <strong>{opponent.types.map(typeJa).join('・')}</strong></p>
      {bestMove && <p>おすすめの技 <strong>{nameJa(bestMove.name)}</strong></p>}
      {threats[0] && <p>警戒する技 <strong>{nameJa(threats[0].move)}</strong></p>}
      {fields.map((field) => <p key={field}>{field}</p>)}
    </div>
  );
}

function BackButton({ onClick }) {
  return <button type="button" className="arena-back" onClick={onClick}>← 戻る</button>;
}

function CommandIcon({ name }) {
  return <i className={'arena-icon ' + name} aria-hidden="true" />;
}
