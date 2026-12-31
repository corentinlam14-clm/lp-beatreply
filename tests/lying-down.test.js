// A phone lying down has its own arrangement (Corentin, 2026-12-26): between a
// computer and a phone held up, so the three sets of rules must never mix.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const css = read('assets/liquide/style.css');
const app = read('assets/liquide/app.js');
const LYING = '(min-width:560px) and (max-height:500px)';
const conditions = [...css.matchAll(/@media([^{]+)\{/g)].map((m) => m[1].trim());

test('the page script and the stylesheet agree on what a phone lying down is', () => {
  assert.ok(app.includes(`matchMedia('${LYING}')`));
  assert.ok(conditions.includes(LYING));
});

test('no rule for a phone held up reaches a phone lying down', () => {
  const phone = conditions.filter((c) => c.includes('max-width:820px'));
  assert.ok(phone.length >= 6);
  for (const c of phone) assert.match(c, /^\(max-width:820px\) and \(min-height:500\.02px\)[^,]*,\(max-width:559\.98px\)/, c);
});

test('a phone lying down starts from the computer arrangement, whatever its width', () => {
  const wide = conditions.filter((c) => c === '(min-width:821px)' || c.startsWith('(min-width:821px),'));
  assert.ok(wide.length >= 4);
  for (const c of wide) assert.equal(c, `(min-width:821px),${LYING}`);
});

test('the page keeps clear of the notch on both sides', () => {
  const block = css.split(`@media${LYING}{`)[1];
  assert.match(block, /env\(safe-area-inset-left/);
  assert.match(block, /env\(safe-area-inset-right/);
});

// Seen on Windows, 30 Dec 2026: the scrollbar has its own strip there, innerWidth
// counts it, and the glass was drawn 15 pixels off its text.
test('the glass is drawn on the width beside the scrollbar, whatever the machine', () => {
  assert.match(app, /function pageWidth\(\) \{ return innerWidth - \(gauge\.offsetWidth - gauge\.clientWidth\); \}/);
  assert.match(app, /var nw = pageWidth\(\)/);
  assert.match(css, /html\{[^}]*overflow-y:scroll/);
});
