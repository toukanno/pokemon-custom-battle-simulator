/**
 * The engine search with both teams in plain sight. It knows moves, items and
 * stats that a player in its seat couldn't, so it is for measuring only: it
 * shows how much there is to gain from reading ahead on the real engine.
 *
 *   node scripts/cpu-arena.js --a scripts/agents/search-open.js --b hard --games 100
 */
const search = require('../../src/champions/search');

const settings = {
  rollouts: Number(process.env.SEARCH_ROLLOUTS ?? 6), horizon: Number(process.env.SEARCH_HORIZON ?? 30), open: true,
};

module.exports = { name: 'search-open', choose: (table, random, sideId) => search.choose(table, random, sideId, settings) };
