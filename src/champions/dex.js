const { Dex, TeamValidator } = require('@pkmn/sim');

// The mod carries every number and mechanic that differs from the main series.
const champions = require('@pkmn/mods/champions');

// Moves the game doesn't even let you choose while they would fail. The mod
// has this for Fake Out and Last Resort; these behave the same way.
const unusable = {
  spitup: (pokemon) => !pokemon.volatiles.stockpile,
  swallow: (pokemon) => !pokemon.volatiles.stockpile,
  burnup: (pokemon) => !pokemon.hasType('Fire'),
  doubleshock: (pokemon) => !pokemon.hasType('Electric'),
};
const Moves = { ...champions.Moves };
for (const [id, isUnusable] of Object.entries(unusable)) {
  Moves[id] = { inherit: true, ...Moves[id], onDisableMove(pokemon) { if (isUnusable(pokemon)) pokemon.disableMove(id); } };
}

const dex = Dex.mod('champions', { ...champions, Moves });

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
const allDex = Dex.mod(ALL, {
  ...champions, Moves,
  // A battle finds its rules by the mod its format names.
  Formats: champions.Formats.filter(({ name }) => name === SINGLES || name === DOUBLES).map((entry) => ({ ...entry, mod: ALL })),
  Scripts: {
    ...champions.Scripts,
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
