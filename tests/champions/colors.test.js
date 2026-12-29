const fs = require('node:fs');
const path = require('node:path');

const source = path.join(__dirname, '../../client/src');
const css = fs.readFileSync(path.join(source, 'styles/base.css'), 'utf8');
const color = (name) => (name === 'on-accent' ? '#ffffff' : new RegExp(`--${name}: (#[0-9a-f]{3,6});`).exec(css)[1].replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3'));

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const panels = ['bg', 'field', 'surface', 'surface-2', 'surface-3', 'accent-soft'];

test.each([
  ...['text', 'text-2', 'accent-ink'].flatMap((text) => panels.map((panel) => [text, panel])),
  ...['bg', 'field', 'surface', 'surface-2'].map((panel) => ['text-3', panel]),
  ['on-accent', 'accent'], ['on-accent', 'accent-hover'],
  ['danger', 'danger-soft'], ['danger', 'surface'], ['success', 'success-soft'], ['warning', 'surface'],
  ...['best', 'up', 'down', 'match-great', 'match-weak', 'match-even', 'burn', 'paralysis', 'freeze', 'sleep', 'ailment', 'mega-fill'].map((panel) => ['on-accent', panel]),
  ['ink', 'match-good'], ['text', 'ours'], ['text', 'theirs'], ['text-2', 'ours'], ['text-2', 'theirs'],
  ['mega', 'mega-soft'], ['mega', 'surface'], ['rise', 'surface'], ['fall', 'surface'],
])('%s can be read on %s', (text, panel) => {
  expect(contrast(color(text), color(panel))).toBeGreaterThanOrEqual(4.5);
});

test('the edge of a field and the ring of the focus stand out', () => {
  for (const line of ['line-strong', 'accent-line']) expect(contrast(color(line), color('surface'))).toBeGreaterThanOrEqual(3);
});

test('every type has a name that can be read on its colour', () => {
  const code = fs.readFileSync(path.join(source, 'utils/typeColors.js'), 'utf8').replaceAll('export function', 'function').replace('export default TYPE_COLORS;', '');
  const { colors, inkOn } = new Function(`${code}\nreturn { colors: TYPE_COLORS, inkOn };`)();
  for (const [type, background] of Object.entries(colors)) {
    const ink = inkOn(background).replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3');
    expect([type, contrast(ink, background) >= 4.5]).toEqual([type, true]);
  }
});
