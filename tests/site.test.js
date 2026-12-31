const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const client = join(__dirname, '../client');
const html = readFileSync(join(client, 'index.html'), 'utf8');
const SITE = 'https://battle.toukanno.com/';

/** Width and height, from the start-of-frame marker of a JPEG. */
function jpegSize(data) {
  for (let at = 2; at < data.length; at += 2 + data.readUInt16BE(at + 2)) {
    if (data[at + 1] >= 0xc0 && data[at + 1] <= 0xc2) return [data.readUInt16BE(at + 7), data.readUInt16BE(at + 5)];
  }
  return null;
}

test('search engines and link previews get the public address', () => {
  expect(html).toContain(`<link rel="canonical" href="${SITE}" />`);
  expect(html).toContain(`<meta property="og:url" content="${SITE}" />`);
  expect(html).toContain(`<meta property="og:image" content="${SITE}og.jpg" />`);
  expect(readFileSync(join(client, 'public/robots.txt'), 'utf8')).toContain(`Sitemap: ${SITE}sitemap.xml`);
  expect(readFileSync(join(client, 'public/sitemap.xml'), 'utf8')).toContain(`<loc>${SITE}</loc>`);
});

test('the preview picture is 1200 by 630 and light enough to load', () => {
  const picture = readFileSync(join(client, 'public/og.jpg'));
  expect(jpegSize(picture)).toEqual([1200, 630]);
  expect(picture.length).toBeLessThan(300_000);
});
