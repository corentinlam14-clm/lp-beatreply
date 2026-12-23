const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { comesFromApp, leavesForApp } = require('../assets/js/site-relay.js');

const click = { button: 0 };
const app = { href: 'https://app.beatreply.com/login', target: '' };

test('uncovers the page only for a visit coming from the app', () => {
  assert.equal(comesFromApp('https://app.beatreply.com/', 'navigate'), true);
  assert.equal(comesFromApp('https://app.beatreply.com/', 'reload'), false);
  assert.equal(comesFromApp('https://app.beatreply.com/', 'back_forward'), false);
  assert.equal(comesFromApp('https://app.beatreply.com.example.com/', 'navigate'), false);
  assert.equal(comesFromApp('', 'navigate'), false);
});

test('covers the page only for a plain click towards the app', () => {
  assert.equal(leavesForApp(click, app), true);
  assert.equal(leavesForApp({ button: 0, metaKey: true }, app), false);
  assert.equal(leavesForApp({ button: 1 }, app), false);
  assert.equal(leavesForApp(click, { ...app, target: '_blank' }), false);
  assert.equal(leavesForApp(click, { href: 'https://example.com/', target: '' }), false);
  assert.equal(leavesForApp(click, null), false);
});

test('every page with a button to the app loads the effect in its head', () => {
  for (const page of ['index.html', 'contact.html']) {
    const html = fs.readFileSync(path.join(__dirname, '..', page), 'utf8');
    assert.match(html.split('</head>')[0], /<script src="assets\/js\/site-relay\.js\?v=1"><\/script>/);
  }
});
