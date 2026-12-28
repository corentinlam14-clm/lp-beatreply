const test = require('node:test');
const assert = require('node:assert/strict');
const { reply, EMOJIS, LENGTHS } = require('../assets/liquide/tune.js');
const EMOJI = /\p{Extended_Pictographic}/gu;
const all = (fn) => [0, 1, 2].forEach((tone) => [0, 1, 2].forEach((other) => fn(tone, other)));

test('the settings carry the names they have in the app', () => {
  assert.deepEqual(EMOJIS, ['Aucun', 'Modéré', 'Fréquent']);
  assert.deepEqual(LENGTHS, ['Courtes', 'Équilibrées', 'Détaillées']);
});

test('the emoji setting really adds emojis: none, one, then more', () => {
  all((tone, length) => {
    const count = [0, 1, 2].map((emoji) => (reply(tone, emoji, length).match(EMOJI) || []).length);
    assert.equal(count[0], 0);
    assert.equal(count[1], 1);
    assert.ok(count[2] > 1);
  });
});

test('the length setting makes the answer longer each time, and it always gives the price', () => {
  all((tone, emoji) => {
    const sizes = [0, 1, 2].map((length) => reply(tone, emoji, length).length);
    assert.ok(sizes[0] < sizes[1] && sizes[1] < sizes[2]);
    for (const length of [0, 1, 2]) assert.match(reply(tone, emoji, length), /70\s€/);
  });
});

// Corentin, 2026-12-25: a professional tone says « vous », here and in the app.
test('only Professionnel says « vous », like the real assistant, and it opens with « Bonjour »', () => {
  all((emoji, length) => {
    assert.match(reply(2, emoji, length), /^Bonjour/);
    for (const tone of [0, 1]) assert.doesNotMatch(reply(tone, emoji, length), /vous\b|ez\b/i);
    assert.doesNotMatch(reply(2, emoji, length), /\b(?:tu|te|ton|ta|tes)\b|t’/i);
  });
});

const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');

// Lucas, 2026-12-28: three points on a line, no more gauge.
test('each setting is three points, named as in the app, and starts where the written answers are', () => {
  for (const [id, names, start] of [['t-emoji', EMOJIS, 0], ['t-length', LENGTHS, 1]]) {
    const group = html.split(`id="${id}"`)[1].split('</div>')[0];
    const points = [...group.matchAll(/<input type="radio" name="([^"]+)" value="(\d)"( checked)?>.*?<span>([^<]+)<\/span>/g)];
    assert.deepEqual(points.map((m) => [m[1], m[2], m[4]]), names.map((name, i) => [id, String(i), name]));
    assert.deepEqual(points.map((m) => !!m[3]), names.map((_, i) => i === start));
    assert.match(html, new RegExp(`<b id="${id}-v"[^>]*>${names[start]}</b>`));
  }
  assert.doesNotMatch(html, /type="range"/);
});

test('the page starts on the answers written in it', () => {
  const block = html.split('id="answers"')[1].split('</div>')[0];
  const written = [...block.matchAll(/<p>(.*?)<\/p>/g)].map((m) => m[1].replace(/&nbsp;/g, ' ').replace(/&#8209;/g, '‑'));
  assert.deepEqual(written, [0, 1, 2].map((tone) => reply(tone, 0, 1).replace(/\u00a0/g, ' ')));
});
