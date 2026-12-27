// Held items and abilities the battle engine actually applies. Anything that is
// not listed is rejected when a team is built, so an option is never ignored silently.
const ITEMS = {
  kodawari_scarf: { name: 'Choice Scarf', speedMultiplier: 1.5, locksMove: true },
  heavy_duty_boots: { name: 'Heavy-Duty Boots', ignoresHazards: true },
};

const BATTLE_ABILITIES = {
  men_eki: { name: 'Immunity', immuneStatuses: ['poison', 'toxic'] },
  sunaokosu: { name: 'Sand Stream', entryWeather: 'sandstorm' },
  rough_skin: { name: 'Rough Skin', contactDamage: 1 / 8 },
};

// custom: free-form battles that may start from an arbitrary state.
// gen9: Terastallization is registered on the team and triggered once per side.
const BATTLE_RULES = ['custom', 'gen9'];

const lookup = (table, id) => (typeof id === 'string' && Object.hasOwn(table, id) ? table[id] : null);
const getItem = (id) => lookup(ITEMS, id);
const getBattleAbility = (id) => lookup(BATTLE_ABILITIES, id);

module.exports = { ITEMS, BATTLE_ABILITIES, BATTLE_RULES, getItem, getBattleAbility };
