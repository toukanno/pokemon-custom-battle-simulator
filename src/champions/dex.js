const { Dex, TeamValidator } = require('@pkmn/sim');

// The mod carries every number and mechanic that differs from the main series.
const mod = require('@pkmn/mods/champions');
const originals = require('./originals.json');

// Moves the game doesn't even let you choose while they would fail. The mod
// has this for Fake Out and Last Resort; these behave the same way.
const unusable = {
  spitup: (pokemon) => !pokemon.volatiles.stockpile,
  swallow: (pokemon) => !pokemon.volatiles.stockpile,
  burnup: (pokemon) => !pokemon.hasType('Fire'),
  doubleshock: (pokemon) => !pokemon.hasType('Electric'),
};
const Moves = { ...mod.Moves };
for (const [id, isUnusable] of Object.entries(unusable)) {
  Moves[id] = { inherit: true, ...Moves[id], onDisableMove(pokemon) { if (isUnusable(pokemon)) pokemon.disableMove(id); } };
}

// The simulator's own monsters, as they are from the start.
const Pokedex = Object.fromEntries(Object.entries(originals.species).map(([id, { num, name, types, stats: [hp, atk, def, spa, spd, spe], body }]) => [id, {
  num, name, types: types.map((type) => type[0].toUpperCase() + type.slice(1)), baseStats: { hp, atk, def, spa, spd, spe }, abilities: { 0: 'No Ability' }, heightm: body.height, weightkg: body.weight, color: 'White', eggGroups: ['Undiscovered'],
}]));

// The abilities only they can have. Nothing gives one to another Pokémon, and
// what gets past ふしぎなまもり gets past them.
const wonderGuard = Dex.data.Abilities.wonderguard;
const quadruple = {
  onModifyAtkPriority: 5,
  onModifyAtk() { return this.chainModify(4); },
  onModifySpAPriority: 5,
  onModifySpA() { return this.chainModify(4); },
};
const flags = { failroleplay: 1, noreceiver: 1, noentrain: 1, notrace: 1, failskillswap: 1 };
const nameOf = (id) => originals.abilities[id].name;
const Abilities = {
  ...mod.Abilities,
  mysticpower: {
    ...quadruple, name: nameOf('mysticpower'), flags: { ...flags, breakable: 1 }, rating: 5, num: 10001,
    // The log has to name this ability, not the one it borrows from.
    onTryHit(target, source, move) {
      const add = (...parts) => this.add(...parts.map((part) => (part === '[from] ability: Wonder Guard' ? `[from] ability: ${nameOf('mysticpower')}` : part)));
      return wonderGuard.onTryHit.call(Object.create(this, { add: { value: add } }), target, source, move);
    },
  },
  fiercemight: { ...quadruple, name: nameOf('fiercemight'), flags, rating: 5, num: 10002 },
};
const champions = { ...mod, Moves, Pokedex, Abilities };
const dex = Dex.mod('champions', champions);

const REGULATION = 'M-D';
const SINGLES = `[Gen 9 Champions] BSS Reg ${REGULATION}`;
const DOUBLES = `[Gen 9 Champions] VGC 2026 Reg ${REGULATION}`;

// Ranked singles registers 3 to 6 Pokémon and doubles 4 to 6, while the
// simulator's own ladder asks for 6. The rule is relaxed here so every size can
// be played. Neither shows the other side's items and moves beforehand.
const formatsOf = (from) => ({
  singles: from.formats.get(`${SINGLES}@@@!! Min Team Size = 3`, true),
  doubles: from.formats.get(`${DOUBLES}@@@!Open Team Sheets,!! Min Team Size = 4`, true),
});
const formats = formatsOf(dex);
const format = formats.singles;

/**
 * The rules for a match with every Pokémon: the same game with
 * Terastallization, which the mod turns off. A side has one Mega Evolution and
 * one Terastallization, never both on the same Pokémon.
 */
const ALL = 'championsall';

/** Gives an original the types and base stats that its player chose, which toSimulatorTeam left in its set. */
function onModifySpecies(species, pokemon) {
  const { own } = pokemon.set;
  if (!own || species.id !== pokemon.baseSpecies.id) return undefined;
  const { hp, atk, def, spa, spd, spe } = own.baseStats;
  const chosen = Object.assign(Object.create(Object.getPrototypeOf(species)), species, { types: own.types, baseStats: own.baseStats, bst: hp + atk + def + spa + spd + spe });
  // Whatever gives a Pokémon its own types back looks for them there.
  pokemon.baseSpecies = chosen;
  return chosen;
}

const allDex = Dex.mod(ALL, {
  ...champions,
  // A battle finds its rules by the mod its format names.
  Formats: champions.Formats.filter(({ name }) => name === SINGLES || name === DOUBLES).map((entry) => ({ ...entry, mod: ALL, onModifySpecies })),
  Scripts: {
    ...champions.Scripts,
    pokemon: {
      ...champions.Scripts.pokemon,
      /** Transform copies an ability too, but not one that only an original can have. */
      setAbility(ability, source, sourceEffect, isFromFormeChange, isTransform) {
        const id = typeof ability === 'string' ? ability : ability.id;
        if (isTransform && Object.hasOwn(originals.abilities, id) && !this.set.own) return false;
        return Object.getPrototypeOf(this).setAbility.call(this, ability, source, sourceEffect, isFromFormeChange, isTransform);
      },
    },
    actions: {
      ...champions.Scripts.actions,
      canTerastallize(pokemon) {
        return pokemon.canMegaEvo || pokemon.species.isMega ? null : pokemon.teraType;
      },
    },
  },
});
const RULES = { champions: { dex, formats }, all: { dex: allDex, formats: formatsOf(allDex) } };

function createValidator() {
  return new TeamValidator(format, dex);
}

module.exports = { dex, format, RULES, REGULATION, createValidator };
