// How each type of attack does: twice, half and none at all.
const ATTACKS = {
  normal: ['', 'rock steel', 'ghost'],
  fire: ['grass ice bug steel', 'fire water rock dragon', ''],
  water: ['fire ground rock', 'water grass dragon', ''],
  electric: ['water flying', 'electric grass dragon', 'ground'],
  grass: ['water ground rock', 'fire grass poison flying bug dragon steel', ''],
  ice: ['grass ground flying dragon', 'fire water ice steel', ''],
  fighting: ['normal ice rock dark steel', 'poison flying psychic bug fairy', 'ghost'],
  poison: ['grass fairy', 'poison ground rock ghost', 'steel'],
  ground: ['fire electric poison rock steel', 'grass bug', 'flying'],
  flying: ['grass fighting bug', 'electric rock steel', ''],
  psychic: ['fighting poison', 'psychic steel', 'dark'],
  bug: ['grass psychic dark', 'fire fighting poison flying ghost steel fairy', ''],
  rock: ['fire ice flying bug', 'fighting ground steel', ''],
  ghost: ['psychic ghost', 'dark', 'normal'],
  dragon: ['dragon', 'steel', 'fairy'],
  dark: ['psychic ghost', 'fighting dark fairy', ''],
  steel: ['ice rock fairy', 'fire water electric steel', ''],
  fairy: ['fighting dragon dark', 'fire poison steel', ''],
};
export const TYPES = Object.keys(ATTACKS);
const CHART = Object.fromEntries(Object.entries(ATTACKS).map(([type, lists]) => [type, lists.map((list) => list.split(' '))]));

/** What an attack of a type is multiplied by against these types. */
export function multiplier(attack, types) {
  const [strong, weak, none] = CHART[attack];
  return types.reduce((product, type) => product * (none.includes(type) ? 0 : strong.includes(type) ? 2 : weak.includes(type) ? 0.5 : 1), 1);
}
