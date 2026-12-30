const data = require('./data.json');
const extra = require('./data-all.json');
const originals = require('./originals.json');
const { merge } = require('./merge');

/**
 * The two pools of Pokémon a match can be played with: `champions` is the
 * regulation, `all` adds every other Pokémon, the simulator's own
 * monsters, more items and Terastallization.
 * Names and descriptions are looked up in `all`, which holds both.
 */
const all = merge(data, extra, originals);
const POOLS = { champions: data, all };
const DEFAULT_POOL = 'champions';
const isPool = (value) => typeof value === 'string' && Object.hasOwn(POOLS, value);

/** The special kinds of Pokémon that a match can do without, in the order they are shown. */
const KINDS = { mythical: '幻', legendary: '伝説', sublegendary: '準伝説', ultrabeast: 'ウルトラビースト', paradox: 'パラドックス', original: 'オリジナル', originallegend: 'オリジナル伝説級' };
const areKinds = (value) => Array.isArray(value) && value.every((kind) => typeof kind === 'string' && Object.hasOwn(KINDS, kind)) && new Set(value).size === value.length;

module.exports = { data, all, POOLS, DEFAULT_POOL, isPool, KINDS, areKinds };
