const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
// The published pages only: what git follows.
const pages = execFileSync('git', ['ls-files', '*.html'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const SITE = 'https://corentinlam14-clm.github.io/lp-beatreply/';

test('every page has the same icon, for the tab and for the iPhone', () => {
  for (const page of pages) {
    const icons = read(page).match(/<link rel="(?:icon|apple-touch-icon)"[^>]*>/g) || [];
    assert.deepStrictEqual(icons.map((tag) => tag.match(/href="([^"]*)"/)[1]), ['assets/favicon.ico', 'assets/icone-180.png'], page);
  }
  assert.ok(fs.existsSync(path.join(root, 'assets/favicon.ico')) && fs.existsSync(path.join(root, 'assets/icone-180.png')));
});

test('a shared link shows the picture, at its full address', () => {
  for (const page of ['index.html', 'contact.html']) {
    const image = read(page).match(/property="og:image" content="([^"]*)"/)[1];
    assert.ok(image.startsWith(SITE), page);
    const size = fs.statSync(path.join(root, image.slice(SITE.length))).size;
    assert.ok(size < 300 * 1024, 'WhatsApp leaves out a heavy picture');
  }
});

test('the page of wrong addresses works from any depth, and leads back', () => {
  const html = read('404.html');
  const base = html.match(/<base href="([^"]*)">/)[1];
  assert.strictEqual(base, new URL(SITE).pathname);
  assert.ok(html.indexOf('<base') < html.search(/(?:href|src)="(?!\/lp)/), 'before the first link');
  const links = [...html.matchAll(/(?:href|src)="([^"#:]+)(?:#[^"]*)?"/g)].map((m) => m[1].split('?')[0]).filter((link) => link !== base);
  for (const link of links) assert.ok(fs.existsSync(path.join(root, link)), link);
  assert.ok(links.includes('index.html') && links.includes('contact.html'));
});
