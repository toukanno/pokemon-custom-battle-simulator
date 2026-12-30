const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { data, all } = require('../../src/champions/catalog');
const { dex } = require('../../src/champions/dex');

const url = (file) => JSON.stringify(pathToFileURL(path.join(__dirname, '../../client/src/utils', file)).href);

test('base stats are shown for whatever a Pokémon turns into', () => {
  // Every form there is only in battle, of everyone who can take part.
  const forms = Object.keys(all.species).filter((id) => all.species[id].kind !== 'original').flatMap((id) => {
    const species = dex.species.get(id);
    return (species.formeOrder ?? []).map((name) => dex.species.get(name)).filter((form) => [form.battleOnly].flat().includes(species.name) && !form.isMega);
  });
  expect(forms.length).toBeGreaterThan(10);
  const wanted = Object.fromEntries([...forms, ...Object.keys(data.megas).map((id) => dex.species.get(id))].map((form) => [form.id, Object.values(form.baseStats)]));
  const script = `
    import { readFileSync } from 'node:fs';
    const { mergeData } = await import(${url('pools.js')});
    const { baseStatsOf, statRows } = await import(${url('baseStats.js')});
    const load = (name) => JSON.parse(readFileSync(${JSON.stringify(path.join(__dirname, '../../src/champions'))} + '/' + name));
    const all = mergeData(load('data.json'), load('data-all.json'), load('originals.json'));
    const own = { species: 'kagariko', baseStats: [255, 20, 20, 20, 20, 20] };
    const team = [{ species: 'charizard', ja: 'リザードン', item: 'charizarditey' }, { species: 'kagariko', ja: 'まる', own }, { species: 'kagariko', ja: 'カガリコ' }];
    process.stdout.write(JSON.stringify({
      forms: Object.fromEntries(${JSON.stringify(Object.keys(wanted))}.map((id) => [id, baseStatsOf(all, { species: id })])),
      known: statRows(all, { team }, true), hidden: statRows(all, { team: [{ ...team[0], item: null }] }, false),
      without: [statRows(all, { team: [{ ...team[0], item: null }] }, true), statRows(all, { team, megaUsed: true }, false), statRows(all, { team: [{ ...team[0], item: null, lostItem: 'leftovers' }] }, false)].map((rows) => rows.filter(({ mega }) => mega).length),
    }));`;
  const result = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], { maxBuffer: 2 ** 24 }));
  expect(result.forms).toEqual(wanted);
  expect(result.known.map(({ ja, stats }) => [ja, stats[0]])).toEqual([['リザードン', 78], ['メガリザードンY', 78], ['まる', 255], ['カガリコ', 80]]);
  // Nobody knows which stone an opponent holds until it is seen.
  expect(result.hidden.map(({ ja }) => ja)).toEqual(['リザードン', 'メガリザードンX', 'メガリザードンY']);
  expect(result.without).toEqual([0, 0, 0]);
});
