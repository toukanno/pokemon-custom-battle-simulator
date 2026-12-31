const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');

const client = join(__dirname, '../../client/src');
const read = (file) => readFileSync(join(client, file), 'utf8');

test('the ad is only shown at the address that Rakuten knows, and one switch takes it away', () => {
  const script = `
    const { showsShopAd } = await import(${JSON.stringify(pathToFileURL(join(client, 'utils/shopAd.js')).href)});
    process.stdout.write(JSON.stringify([
      showsShopAd('battle.toukanno.com', false, true),
      showsShopAd('localhost', false, true),
      showsShopAd('pokemon-custom-battle-simulator.vercel.app', false, true),
      showsShopAd('preview.vercel.app', true, true),
      showsShopAd('battle.toukanno.com', false, false),
      showsShopAd('preview.vercel.app', true, false),
    ]));`;
  const shown = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' }));
  assert.deepEqual(shown, [true, false, false, true, false, false]);
});

test('the ad says what it is, and its link is marked as paid for', () => {
  const ad = read('components/ShopAd.jsx');
  assert.match(ad, />広告</);
  assert.match(ad, /紹介料を受け取る/);
  const tag = read('utils/shopAd.js').match(/<a href="([^"]+)" target="_blank" rel="nofollow sponsored noopener"/);
  assert.equal(new URL(tag[1]).hostname, 'hb.afl.rakuten.co.jp');
});

test('the ad stands on the setup screen only, above the settings and the list', () => {
  const app = read('App.jsx');
  assert.equal(app.match(/<ShopAd \/>/g).length, 1);
  const at = app.indexOf('<ShopAd />');
  assert.ok(app.indexOf("{screen === 'setup' && (") < at && at < app.indexOf("{screen === 'selection' && ("));
  assert.match(app, /<ShopAd \/>\}\s*<div className="setup-columns">/);
});
