const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const app = readFileSync(join(__dirname, '../../client/src/App.jsx'), 'utf8');
const readme = readFileSync(join(__dirname, '../../README.md'), 'utf8');

test('the public navigation uses the custom calculator domain and portal', () => {
  assert.match(app, /const DAMAGE_CALCULATOR = 'https:\/\/damage\.toukanno\.com\/'/);
  assert.match(app, /const PORTAL = 'https:\/\/toukanno\.com\/'/);
  assert.doesNotMatch(app, /pokemon-damage-calculator-three\.vercel\.app/);
  assert.match(readme, /\(https:\/\/damage\.toukanno\.com\/\)/);
  assert.match(readme, /\(https:\/\/toukanno\.com\/\)/);
});

test('both header anchors keep the game open, and the portal stays out of battle controls', () => {
  assert.match(app, /href=\{DAMAGE_CALCULATOR\} target="_blank" rel="noreferrer"/);
  assert.match(app, /\['loading', 'setup', 'failed', 'result'\]\.includes\(screen\) && \(\s*<a className="header-link" href=\{PORTAL\} target="_blank" rel="noopener noreferrer"/);
  assert.match(app, /メインサイト<span aria-hidden="true"> ↗<\/span><span className="visually-hidden">（新しいタブで開く）<\/span>/);
});
