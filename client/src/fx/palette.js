// The light of every type, from its white-hot core out to the smoke around it.

const palette = (core, light, main, deep, dark) => ({ core, light, main, deep, dark });

export const PALETTES = {
  normal: palette('#ffffff', '#fff3d6', '#ffd79a', '#c9a06a', '#2a2118'),
  fire: palette('#fff6d0', '#ffc247', '#ff6a1a', '#d42a08', '#2c1210'),
  water: palette('#eefcff', '#8fe3ff', '#2f9dff', '#1450d8', '#0a1f4a'),
  electric: palette('#ffffff', '#fff38a', '#ffd012', '#ff9d00', '#2a220a'),
  grass: palette('#f6ffd0', '#c2f56a', '#5fd03f', '#1f8f3a', '#0e2414'),
  ice: palette('#ffffff', '#d9fbff', '#8be6ff', '#4aa9f0', '#123049'),
  fighting: palette('#fff3dc', '#ffb35c', '#ff5a2e', '#b81f1f', '#2c0d0d'),
  poison: palette('#fbe0ff', '#e08cf5', '#a83fd0', '#5c1b8c', '#1f0a2e'),
  ground: palette('#fff2cf', '#f0c069', '#c98a3c', '#7d4f22', '#2b1a0b'),
  flying: palette('#ffffff', '#e4f3ff', '#a7cdff', '#6f93f0', '#16203c'),
  psychic: palette('#fff0fa', '#ff9ddb', '#ff3f9d', '#a127d8', '#2a0a33'),
  bug: palette('#fdffd8', '#e5f56a', '#a8d01e', '#5f8a10', '#1c2608'),
  rock: palette('#fff3d6', '#e3c584', '#a98a55', '#6b5433', '#241b10'),
  ghost: palette('#f1e2ff', '#b98bff', '#7a3fe0', '#3a1a8a', '#120828'),
  dragon: palette('#f0ecff', '#8fe9ff', '#5a5bff', '#7a2cff', '#0d0b3a'),
  dark: palette('#ffd9e6', '#ff4d7a', '#a3205c', '#4a1550', '#08040c'),
  steel: palette('#ffffff', '#e6f0ff', '#a9bddc', '#6d83a8', '#161d29'),
  fairy: palette('#ffffff', '#ffe0f4', '#ff8fd0', '#ffb86b', '#3a1230'),
};
export const RAINBOW = ['#ff6fa5', '#ffb45e', '#fff07a', '#7cf5b0', '#6cc8ff', '#b98bff'];
PALETTES.stellar = { ...palette('#ffffff', '#fff3c9', '#b98bff', '#6cc8ff', '#14122e'), many: RAINBOW };

export const paletteOf = (element) => PALETTES[element] ?? PALETTES.normal;
/** What a type throws around, in its own colours. */
export const colorsOf = (element) => {
  const { many, light, main, deep } = paletteOf(element);
  return many ?? [light, main, deep];
};
export const AILMENTS = { brn: 'fire', par: 'electric', slp: 'psychic', frz: 'ice', psn: 'poison', tox: 'poison' };
