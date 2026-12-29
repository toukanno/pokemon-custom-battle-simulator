/**
 * The engine search as it could be used in the game: it knows its own team,
 * the species shown at team preview and what the battle log has revealed.
 * Everything else about the other side is guessed (src/champions/guess.js).
 *
 *   node scripts/cpu-arena.js --a scripts/agents/search.js --b hard --games 100
 */
const search = require('../../src/champions/search');

const settings = {
  rollouts: Number(process.env.SEARCH_ROLLOUTS ?? 6), horizon: Number(process.env.SEARCH_HORIZON ?? 30),
};

module.exports = { name: 'search', choose: (table, random, sideId) => search.choose(table, random, sideId, settings) };
