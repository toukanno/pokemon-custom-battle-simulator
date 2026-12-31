const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

const client = join(__dirname, '../client');
const read = (file) => readFileSync(join(client, file), 'utf8');
const page = read('public/privacy.html');
const sources = readdirSync(join(client, 'src'), { recursive: true }).filter((file) => /\.jsx?$/.test(file)).map((file) => read(join('src', file))).join('\n');

test('the policy has an address of its own that the site, the sitemap and Vercel know', () => {
  expect(page).toContain('<link rel="canonical" href="https://battle.toukanno.com/privacy" />');
  expect(read('public/sitemap.xml')).toContain('<loc>https://battle.toukanno.com/privacy</loc>');
  expect(read('src/App.jsx')).toContain('<a href="/privacy">プライバシーポリシー</a>');
  const { rewrites } = JSON.parse(readFileSync(join(__dirname, '../vercel.json'), 'utf8'));
  expect(rewrites).toContainEqual({ source: '/privacy', destination: '/privacy.html' });
});

test('the policy names every service that pictures come from', () => {
  const hosts = [...sources.match(/SPRITE_HOSTS = \[(.*?)\]/)[1].matchAll(/https:\/\/([^/']+)/g)].map(([, host]) => host);
  expect(hosts.length).toBeGreaterThan(0);
  for (const host of hosts) expect(page).toContain(host);
});

test('the policy speaks of the ad exactly as long as there is one', () => {
  expect(page.includes('楽天アフィリエイト')).toBe(sources.includes('SHOP_AD_ENABLED = true'));
});

test('the policy speaks of the analytics exactly as long as they run', () => {
  expect(page.includes('Vercel Web Analytics')).toBe(read('index.html').includes('/_vercel/insights/script.js'));
});

test('no cookie is set, as the policy says', () => {
  expect(page).toContain('Cookieは使っていません');
  expect(sources + read('index.html')).not.toMatch(/document\.cookie|cookieStore/);
});
