const { startMatch, playTurn } = require('../../src/champions/match');

const member = (species, ability, item, moves, extra = {}) => ({
  species, ability, item, moves, nature: 'hardy', points: {}, ...extra,
});

const TEAM = [
  member('garchomp', 'roughskin', 'lifeorb', ['earthquake', 'dragonclaw', 'swordsdance', 'protect'], { nature: 'jolly', points: { atk: 32, spe: 32, hp: 2 } }),
  member('charizard', 'blaze', 'charizarditey', ['flamethrower', 'airslash', 'protect', 'roost'], { nature: 'timid', points: { spa: 32, spe: 32, hp: 2 } }),
  member('snorlax', 'thickfat', 'leftovers', ['bodyslam', 'rest', 'curse', 'earthquake']),
  member('gengar', 'cursedbody', 'focussash', ['shadowball', 'sludgebomb', 'protect', 'hypnosis']),
  member('lucario', 'innerfocus', 'choicescarf', ['closecombat', 'meteormash', 'swordsdance', 'extremespeed']),
  member('milotic', 'marvelscale', 'sitrusberry', ['surf', 'recover', 'icebeam', 'protect']),
];

/** Starts a match and sends out the first three, with the CPU's side fixed to `opponentTeam`. */
function begin({ team = TEAM, opponentTeam = TEAM, difficulty = 'hard', order = [0, 1, 2] } = {}) {
  const started = startMatch({ team, opponentTeam, difficulty });
  return playTurn({ battleId: started.battleId, action: { type: 'select', order, ms: 1000 } }, () => 0);
}

const act = (match, action, random) => playTurn({ battleId: match.battleId, action: { ms: 1000, ...action } }, random);

function readToken(battleId) {
  return JSON.parse(Buffer.from(battleId, 'base64url').toString('utf8'));
}

function writeToken(match) {
  return Buffer.from(JSON.stringify(match)).toString('base64url');
}

/** Plays on with whatever is allowed until the match ends or `turns` run out. */
function playOut(match, random, turns = 200) {
  const responses = [match];
  for (let i = 0; i < turns && !match.result; i += 1) {
    const { options } = match;
    const usable = options.moves?.filter(({ disabled }) => !disabled);
    const action = options.type === 'switch'
      ? { type: 'switch', index: options.switches[0] }
      : { type: 'move', move: usable[Math.floor(random() * usable.length)].id, mega: options.canMega };
    match = act(match, action, random);
    responses.push(match);
  }
  return responses;
}

function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2 ** 31;
    return state / 2 ** 31;
  };
}

module.exports = { TEAM, member, begin, act, readToken, writeToken, playOut, seededRandom };
