// The landing must not promise what the app does not do (Corentin, 2026-12-13).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');

test('no « Prendre la main » button: in the app, answering is what stops the assistant', () => {
  assert.doesNotMatch(html, /Prendre la main/);
});

test('every mention of a number of relances is marked as coming', () => {
  const items = html.match(/<li>\d+ relances.*?<\/li>/g);
  assert.equal(items.length, 2);
  for (const item of items) assert.match(item, /Bientôt/);
  assert.match(html, /Relances automatiques <span class="soon">Bientôt/);
});
