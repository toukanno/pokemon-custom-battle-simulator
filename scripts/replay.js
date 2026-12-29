#!/usr/bin/env node
/**
 * Prints a match from the text that 「場面をコピー」 gives, turn by turn, with
 * what each side chose.
 *
 *   node scripts/replay.js TOKEN
 */
const { decode, reviewMatch } = require('../src/champions/match');

const battleId = process.argv[2]?.split('：').at(-1).trim();
const match = decode(battleId);
if (!match) {
  console.error('Pass the token of a match, the long text after 再現用.');
  process.exit(1);
}
const names = (team) => team.map(({ species, item, ability }) => `${species} @ ${item ?? '-'} (${ability})`).join(', ');
console.log(`${match.style ?? 'singles'}, ${match.pool ?? 'champions'}, CPU ${match.difficulty}\nplayer: ${names(match.player)}\ncpu: ${names(match.opponent)}`);
for (let step = 1; step <= match.turns.length; step += 1) {
  const { events, result } = reviewMatch({ battleId, step });
  console.log(`\n#${step} ${match.turns[step - 1].choices.map(([side, choice]) => `${side}: ${choice}`).join(' | ')}`);
  for (const { text } of events) console.log(`  ${text}`);
  if (result) console.log(`  => ${result.winner} (${result.reason})`);
}
