const data = require('./data.json');
const extra = require('./data-all.json');
const { merge } = require('./merge');

/**
 * The two pools of Pokémon a match can be played with: `champions` is the
 * regulation, `all` adds every other Pokémon, more items and Terastallization.
 * Names and descriptions are looked up in `all`, which holds both.
 */
const all = merge(data, extra);
const POOLS = { champions: data, all };
const DEFAULT_POOL = 'champions';
const isPool = (value) => typeof value === 'string' && Object.hasOwn(POOLS, value);

module.exports = { data, all, POOLS, DEFAULT_POOL, isPool };
