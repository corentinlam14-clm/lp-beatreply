// The button that goes one section further (validated on a mock-up by Corentin, 2026-12-26).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const { STOPS, here, after, place, seconds, foreign, spot, back, hints, hint, used } = require('../assets/liquide/hop.js');

// The page as it is laid out on a window of a given height: scenes are pinned, the others flow.
function laid(high, flow) {
  const all = {};
  let top = 0;
  for (const [, kind, id, len] of html.matchAll(/<section class="(scene|flow)[^"]*" id="([^"]+)"(?: data-len="([\d.]+)")?/g)) {
    const h = kind === 'scene' ? Math.round(+len * high) : flow;
    all[id] = { top, h, pin: kind === 'scene' };
    top += h;
  }
  return all;
}
const H = 900;
const S = laid(H, 1100);
const max = S.fin.top + S.fin.h - H;

test('every section of the page has its stop, in the order of the page', () => {
  assert.deepEqual(STOPS.map((s) => s[0]), Object.keys(S));
});

test('pressing again and again goes through the whole page, then back to the top', () => {
  let y = 0;
  const seen = [];
  for (let i = 0; i < STOPS.length; i++) {
    const next = after(here(S, y, H, max));
    y = place(next, S, H, max);
    seen.push(next);
  }
  assert.deepEqual(seen, [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]);
  assert.equal(y, 0);
});

test('from anywhere inside a section, one press leads to the next one, further down', () => {
  STOPS.slice(0, -1).forEach(([id], i) => {
    for (const share of [0, 0.3, 0.55]) {
      const y = S[id].top + (S[id].h - H) * share;
      if (y >= S[STOPS[i + 1][0]].top - H * 0.4) continue; // already reaching the next one
      const next = after(here(S, y, H, max));
      assert.equal(next, i + 1, `${id} at ${share}`);
      assert.ok(place(next, S, H, max) > y);
    }
  });
});

test('it never goes past the end of the page, and it stops where the section is complete', () => {
  STOPS.forEach(([id], i) => {
    const y = place(i, S, H, max);
    assert.ok(y >= S[id].top && y <= max);
  });
  // The whole conversation, the third track, the sixth step: shown at the end of the travel.
  for (const id of ['demo', 'assistant', 'depart']) assert.ok(STOPS.find((s) => s[0] === id)[2] >= 0.9);
});

// Lucas, 2026-12-28: the sections went by too fast. Never a whole screen in less than a second.
test('a trip leaves time to see where it goes, longer when it is further, never endless', () => {
  assert.equal(seconds(1, 0), 1.6);
  assert.equal(seconds(1, 40), 4.4);
  for (let screens = 1; screens <= 4.4; screens += .1) assert.ok(screens / seconds(1, screens) <= 1.03, String(screens));
  assert.ok(seconds(1, 2) < seconds(1, 3));
  assert.ok(seconds(0, 23) < 4);
});

test('the visitor who drags the scrollbar takes over; a phone that reports a shifted position does not stop the trip', () => {
  assert.equal(foreign(1000, 1000.4, false), false);
  assert.equal(foreign(1008, 1000, false), false);
  assert.equal(foreign(1060, 1000, false), true);
  assert.equal(foreign(1060, 1000, true), false);
});

test('the names are those of the menu when the section is in the menu', () => {
  const menu = html.split('aria-label="Navigation principale"')[1].split('</nav>')[0];
  const links = [...menu.matchAll(/href="#([^"]+)">([^<]+)</g)];
  assert.ok(links.length >= 5);
  for (const [, id, name] of links) assert.equal(STOPS.find((s) => s[0] === id)[1], name);
});

test('the page has the button once, loads its rules before the page script, and says what it does without a mouse', () => {
  assert.equal(html.split('id="hop"').length, 2);
  assert.match(html, /<button type="button" id="hop"[^>]*aria-label="[^"]+"/);
  assert.ok(html.indexOf('assets/liquide/hop.js') > 0 && html.indexOf('assets/liquide/hop.js') < html.indexOf('assets/liquide/app.js'));
});

// A phone turned round: every section changes height, the visitor must not change section.
const up = laid(760, 1400);
const down = laid(340, 620);
const end = (all, high) => all.fin.top + all.fin.h - high;

test('a phone turned round stays at the same place of the same section', () => {
  STOPS.forEach(([id], i) => [0, .3, .5].forEach((share) => {
    const y = up[id].top + (up[id].pin ? up[id].h - 760 : up[id].h) * share;
    const kept = spot(up, y, 760);
    const there = back(down, kept, 340);
    assert.equal(kept[0], id);
    assert.equal(here(down, there, 340, end(down, 340)), i, `${id} at ${share}, lying down`);
    assert.ok(Math.abs(back(up, spot(down, there, 340), 760) - y) < 1, `${id} at ${share}, held up again`);
  }));
});

test('the end of the page stays the end of the page when the phone is turned', () => {
  assert.equal(back(down, spot(up, end(up, 760), 760), 340), end(down, 340));
});

// The hint beside the arrow, for somebody who scrolls by hand (asked on 2026-12-27).
const DT = 1 / 60;
// Scrolls by hand for a while; returns the number of seconds the hint was shown.
function scroll(h, screens, secondsTaken, busy) {
  const steps = Math.round(secondsTaken / DT);
  let shown = 0;
  for (let i = 0; i < steps; i++) if (hint(h, screens / steps, DT, busy)) shown += DT;
  return shown;
}

test('the hint waits until the visitor has scrolled by hand', () => {
  const h = hints();
  assert.equal(scroll(h, 0, 30), 0, 'somebody who reads is left alone');
  assert.equal(scroll(h, 1, 2), 0);
  assert.ok(scroll(h, .5, 1) > 0);
});

test('it stays a few seconds, comes back now and then, three times at most', () => {
  const h = hints();
  scroll(h, 1.3, 1);
  const first = scroll(h, 0, 20);
  assert.ok(first > 3 && first < 6, `${first} s`);
  assert.equal(scroll(h, 3, 10), 0, 'not again at once');
  let times = 0, on = false;
  for (let i = 0; i < 60 * 120; i++) { const now = hint(h, .01, DT); if (now && !on) times++; on = now; }
  assert.equal(times, 2, 'three in all');
});

test('it never comes back once the arrow was used', () => {
  const h = hints();
  scroll(h, 1.3, 1);
  used(h);
  assert.equal(hint(h, 0, DT), false);
  assert.equal(scroll(h, 40, 60), 0);
});

test('a jump from the menu is not scrolling, and nothing is said while the visitor is busy', () => {
  const h = hints();
  assert.equal(hint(h, 9, DT), false);
  assert.equal(scroll(h, 0, 5), 0);
  assert.equal(scroll(h, 3, 5, true), 0);
  scroll(h, .1, .1);
  assert.equal(hint(h, 0, DT), true, 'as soon as the visitor is free');
  assert.equal(hint(h, 0, DT, true), false, 'and it leaves at once when busy again');
});
