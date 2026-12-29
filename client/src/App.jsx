import { useEffect, useRef, useState } from 'react';
import './App.css';
import TeamBuilder from './components/TeamBuilder';
import DifficultyPicker from './components/DifficultyPicker';
import BattleScreen from './components/BattleScreen';
import ResultScreen from './components/ResultScreen';
import { fetchPokedex, fetchMoves, startBattle } from './utils/api';
import { INITIAL_DIFFICULTY } from './utils/difficulty';

const QUICK_TEAMS = [
  [
    { species: 'charizard', moves: ['flamethrower', 'dragonClaw', 'quickAttack', 'protect'] },
    { species: 'blastoise', moves: ['surf', 'iceBeam', 'ironTail', 'toxic'] },
    { species: 'pikachu', moves: ['thunderbolt', 'quickAttack', 'ironTail', 'protect'] },
  ],
  [
    { species: 'venusaur', moves: ['leafBlade', 'earthquake', 'toxic', 'protect'] },
    { species: 'golem', moves: ['earthquake', 'stealthRock', 'ironTail', 'tackle'] },
    { species: 'gengar', moves: ['shadowBall', 'thunderbolt', 'willOWisp', 'recover'] },
  ],
];

function App() {
  const [screen, setScreen] = useState('loading');
  const [pokedex, setPokedex] = useState([]);
  const [allMoves, setAllMoves] = useState({});
  const [error, setError] = useState(null);
  const [difficulty, setDifficulty] = useState(INITIAL_DIFFICULTY);
  const [loadingMatch, setLoadingMatch] = useState(false);
  const [match, setMatch] = useState(null);
  const [battleResult, setBattleResult] = useState(null);
  const startingMatch = useRef(false);

  useEffect(() => {
    async function load() {
      try {
        const [pokemonData, movesData] = await Promise.all([fetchPokedex(), fetchMoves()]);
        setPokedex(pokemonData);
        setAllMoves(movesData);
      } catch {
        setError('データを読み込めませんでした。ページを再読み込みしてください。');
      } finally {
        setScreen('setup');
      }
    }
    load();
  }, []);

  async function handleStartBattle(playerTeam, opponentTeam) {
    if (startingMatch.current) return;
    startingMatch.current = true;
    setLoadingMatch(true);
    setError(null);
    try {
      const initialState = await startBattle(playerTeam, opponentTeam, difficulty);
      setMatch({ initialState, teams: [playerTeam, opponentTeam] });
      setScreen('battle');
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err.message);
    } finally {
      startingMatch.current = false;
      setLoadingMatch(false);
    }
  }

  function handleBattleEnd(result) {
    setBattleResult(result);
    setScreen('result');
    window.scrollTo(0, 0);
  }

  function handleReturnToSetup() {
    setError(null);
    setMatch(null);
    setBattleResult(null);
    setScreen('setup');
    window.scrollTo(0, 0);
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1><i aria-hidden="true" /> ポケモン対戦シミュレーター</h1>
      </header>

      {error && <div className="error-message app-error" role="alert">{error}</div>}

      {screen === 'loading' && (
        <div className="loading" role="status">
          <div className="loading-spinner" />
          ポケモンのデータを読み込み中…
        </div>
      )}

      {pokedex.length > 0 && (
        <main className="setup-view" hidden={screen !== 'setup'}>
          <section className="setup-intro">
            <div>
              <h2>対戦の準備</h2>
              <p>3体のチームを編成して、CPUとのシングルバトルへ。</p>
            </div>
            <button type="button" className="quick-match" disabled={loadingMatch}
              onClick={() => handleStartBattle(...QUICK_TEAMS)}>
              {loadingMatch ? '対戦を準備中…' : 'おまかせで対戦'}
              {!loadingMatch && <span aria-hidden="true">↗</span>}
            </button>
          </section>
          <DifficultyPicker value={difficulty} onChange={setDifficulty} disabled={loadingMatch} />
          <TeamBuilder pokedex={pokedex} allMoves={allMoves} onStartBattle={handleStartBattle} loadingMatch={loadingMatch} />
        </main>
      )}

      {screen === 'battle' && match && (
        <BattleScreen initialState={match.initialState} allMoves={allMoves} onBattleEnd={handleBattleEnd} />
      )}

      {screen === 'result' && battleResult && (
        <ResultScreen result={battleResult} difficulty={match.initialState.difficulty}
          onRematch={() => handleStartBattle(...match.teams)}
          onReturnToSetup={handleReturnToSetup} loadingMatch={loadingMatch} />
      )}
    </div>
  );
}

export default App;
