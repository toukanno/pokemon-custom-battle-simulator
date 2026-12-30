import { megaForms } from './champions.js';

// Forms there are only in battle, with other stats than before. The data hasn't got them.
const BATTLE_FORMS = { aegislashblade: [60, 140, 50, 140, 50, 60], palafinhero: [100, 160, 97, 106, 87, 100] };

/** The base stats of a Pokémon in a battle or its selection, as it is now. */
export function baseStatsOf(data, { species: id, own }) {
  if (own?.species === id) return own.baseStats;
  const entry = data.species[id] ?? data.megas[id] ?? data.forms?.[id];
  // Any other form, like a hungry Morpeko, keeps the stats it had.
  return entry?.stats ?? BATTLE_FORMS[id] ?? data.species[Object.keys(data.species).filter((other) => id.startsWith(other)).sort((a, b) => b.length - a.length)[0]]?.stats ?? null;
}

/**
 * A team's base stats, a row for each Pokémon and one for each Mega Evolution
 * it can still have: `known` is for the player's own team, whose stones are seen.
 */
export function statRows(data, { team, megaUsed = false }, known) {
  return team.flatMap((member, index) => {
    const stats = baseStatsOf(data, member);
    const megas = megaUsed ? [] : megaForms(data, member.species).filter(({ stone }) => (known || member.item ? stone === member.item : !member.lostItem));
    return [
      ...(stats ? [{ key: `${index}`, ja: member.ja, stats }] : []),
      ...megas.map(({ stone, form }) => ({ key: `${index}${stone}`, ja: form.ja, stats: form.stats, mega: true })),
    ];
  });
}
