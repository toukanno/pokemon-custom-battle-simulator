const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const read = (file) => readFileSync(join(__dirname, '../../client/src', file), 'utf8');

test('the support link opens the Ko-fi page in a new tab and says whose page it is', () => {
  assert.match(read('utils/supportLink.js'), /SUPPORT_URL = 'https:\/\/ko-fi\.com\/rainbowmd'/);
  const link = read('components/SupportLink.jsx');
  assert.match(link, /href=\{SUPPORT_URL\} target="_blank" rel="noopener noreferrer"/);
  assert.match(link, /同じ作者のRainbowMDのKo-fiページ/);
});

test('the support link stands on the setup and result screens only, away from the ad, and one switch takes it away', () => {
  const app = read('App.jsx');
  assert.equal(app.match(/<SupportLink \/>/g).length, 2);
  const at = app.indexOf('{SUPPORT_LINK_ENABLED && <SupportLink />}');
  assert.ok(app.indexOf('className="setup-extras"') < at && at < app.indexOf("{screen === 'selection' && ("));
  assert.ok(app.includes("{SUPPORT_LINK_ENABLED && screen === 'result' && <SupportLink />}"));
  assert.ok(app.indexOf('<ShopAd />') < app.indexOf('className="setup-columns"'));
});
