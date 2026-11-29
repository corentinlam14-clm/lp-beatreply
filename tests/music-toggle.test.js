const test = require('node:test');
const assert = require('node:assert/strict');
const { init, STORAGE_KEY } = require('../assets/js/music-toggle.js');

// Minimal fakes: the script only needs addEventListener on the document, a
// button with attributes, a storage and an audio factory.
function makeEnv({ stored = null, playRejects = false, storageThrows = false } = {}) {
  const env = { reject: playRejects ? 'NotAllowedError' : null, pending: false };
  const listeners = {};
  const doc = {
    addEventListener(name, fn, capture) { (listeners[name] = listeners[name] || []).push({ fn, capture }); },
    removeEventListener(name, fn) { listeners[name] = (listeners[name] || []).filter((l) => l.fn !== fn); },
    fire(name, target, extra = {}) {
      const event = Object.assign({ type: name, target }, extra);
      (listeners[name] || []).slice().forEach((l) => l.fn(event));
    },
    count() { return Object.values(listeners).reduce((n, l) => n + l.length, 0); },
  };
  const attrs = {};
  const clicks = [];
  const button = {
    hidden: false,
    classList: { toggle(name, on) { attrs['class:' + name] = !!on; } },
    setAttribute(k, v) { attrs[k] = v; },
    addEventListener(name, fn) { if (name === 'click') clicks.push(fn); },
    contains(node) { return node === button; },
    click() {
      doc.fire('click', button);
      clicks.forEach((fn) => fn({ type: 'click', target: button }));
    },
  };
  const store = new Map(stored ? [[STORAGE_KEY, stored]] : []);
  const storage = storageThrows
    ? { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } }
    : { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const audio = {
    playing: false,
    plays: 0,
    play() {
      this.plays += 1;
      if (env.reject) {
        const error = new Error(env.reject);
        error.name = env.reject;
        return Promise.reject(error);
      }
      this.playing = true;
      if (env.pending) {
        // A play() still buffering: pause() rejects it with AbortError.
        return new Promise((resolve, reject) => { this.abort = () => { const e = new Error('aborted'); e.name = 'AbortError'; reject(e); }; });
      }
      return Promise.resolve();
    },
    pause() { this.playing = false; if (this.abort) { const a = this.abort; this.abort = null; a(); } },
  };
  const controller = init({ button, src: 'assets/audio/beat.m4a', document: doc, storage, createAudio: () => audio });
  return { doc, button, attrs, store, audio, controller, env };
}

const tick = () => new Promise((resolve) => setImmediate(resolve));
const page = { id: 'somewhere-on-the-page' };

test('audio is configured: loop, volume 0.5, preload none, nothing played before a gesture', () => {
  const { audio, attrs } = makeEnv();
  assert.equal(audio.loop, true);
  assert.equal(audio.volume, 0.5);
  assert.equal(audio.preload, 'none');
  assert.equal(audio.plays, 0);
  assert.equal(attrs['aria-pressed'], 'true');
  assert.equal(attrs.title, 'Couper la musique');
  assert.equal(attrs['aria-label'], undefined, 'the fixed label "Musique" lives in the HTML');
});

test('the first click anywhere on the page starts the music, once', async () => {
  const { doc, audio } = makeEnv();
  doc.fire('click', page);
  assert.equal(audio.playing, true);
  doc.fire('click', page);
  doc.fire('touchend', page);
  assert.equal(audio.plays, 1);
  assert.ok(doc.count() > 0, 'listeners stay until play() is known to be allowed');
  await tick();
  assert.equal(doc.count(), 0, 'gesture listeners are removed once play() resolved');
});

test('pointerup counts as a gesture too', () => {
  const { doc, audio } = makeEnv();
  doc.fire('pointerup', page);
  assert.equal(audio.playing, true);
});

test('touchend and a real key also start it, but Tab alone does not', () => {
  const touch = makeEnv();
  touch.doc.fire('touchend', page);
  assert.equal(touch.audio.playing, true);

  const key = makeEnv();
  key.doc.fire('keydown', page, { key: 'Tab' });
  assert.equal(key.audio.plays, 0);
  key.doc.fire('keydown', page, { key: 'a' });
  assert.equal(key.audio.playing, true);
});

test('stored "off": nothing starts on a gesture and the icon shows the muted state', () => {
  const { doc, audio, attrs } = makeEnv({ stored: 'off' });
  assert.equal(doc.count(), 0);
  doc.fire('click', page);
  assert.equal(audio.plays, 0);
  assert.equal(attrs['aria-pressed'], 'false');
  assert.equal(attrs.title, 'Remettre la musique');
  assert.equal(attrs['class:is-muted'], true);
});

test('the icon mutes and remembers "off", then plays again and removes the key', () => {
  const { doc, button, audio, store, attrs } = makeEnv();
  doc.fire('click', page); // playing
  button.click(); // mute
  assert.equal(audio.playing, false);
  assert.equal(store.get(STORAGE_KEY), 'off');
  assert.equal(attrs['aria-pressed'], 'false');
  button.click(); // back on
  assert.equal(audio.playing, true);
  assert.equal(store.has(STORAGE_KEY), false);
  assert.equal(attrs['aria-pressed'], 'true');
  assert.equal(attrs.title, 'Couper la musique');
});

test('first gesture on the icon (default on): it mutes, it does not start-then-stop', () => {
  const { button, audio, store, attrs } = makeEnv();
  button.click();
  assert.equal(audio.plays, 0);
  assert.equal(audio.playing, false);
  assert.equal(store.get(STORAGE_KEY), 'off');
  assert.equal(attrs['aria-pressed'], 'false');
});

test('first gesture on the icon (stored off): it plays', () => {
  const { button, audio, store, attrs } = makeEnv({ stored: 'off' });
  button.click();
  assert.equal(audio.plays, 1);
  assert.equal(audio.playing, true);
  assert.equal(store.has(STORAGE_KEY), false);
  assert.equal(attrs['aria-pressed'], 'true');
});

test('a refused play() (NotAllowedError) keeps the music wanted, stores nothing, re-arms, and a later gesture starts it', async () => {
  const { doc, audio, store, attrs, env } = makeEnv({ playRejects: true });
  doc.fire('touchend', page); // e.g. the end of a scroll swipe: no user activation
  await tick();
  assert.equal(audio.plays, 1);
  assert.equal(attrs['aria-pressed'], 'true', 'not muted');
  assert.equal(attrs['class:is-muted'], false);
  assert.equal(attrs['class:is-blocked'], true, 'but shown as not sounding');
  assert.equal(store.has(STORAGE_KEY), false);
  assert.ok(doc.count() > 0, 'gesture listeners are armed again');
  env.reject = null;
  doc.fire('click', page); // a real tap
  assert.equal(audio.plays, 2);
  assert.equal(audio.playing, true);
  await tick();
  assert.equal(attrs['class:is-blocked'], false);
  assert.equal(doc.count(), 0);
});

test('an AbortError (pause during a pending play) does not mute and does not touch the choice', async () => {
  const { doc, button, audio, store, attrs, env } = makeEnv();
  env.pending = true;
  doc.fire('click', page);
  assert.equal(audio.plays, 1);
  audio.pause(); // e.g. the first tap on the mic holds the music while it buffers
  await tick();
  assert.equal(attrs['aria-pressed'], 'true');
  assert.equal(attrs['class:is-blocked'], false);
  assert.equal(store.has(STORAGE_KEY), false);
  // The icon still mutes normally afterwards.
  button.click();
  assert.equal(attrs['aria-pressed'], 'false');
});

test('a blocked icon is tapped to retry', async () => {
  const { doc, button, audio, attrs, env } = makeEnv({ playRejects: true });
  doc.fire('click', page);
  await tick();
  env.reject = null;
  button.click();
  assert.equal(audio.playing, true);
  assert.equal(attrs['aria-pressed'], 'true');
});

test('the icon has a fixed accessible name in the page, with a title for sighted users', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
  const tag = html.match(/<button[^>]*id="copper-music-toggle"[^>]*>/)[0];
  assert.match(tag, /aria-label="Musique"/);
  assert.match(tag, /title="Couper la musique"/);
});

test('blocked storage never breaks anything', () => {
  const { doc, button, audio } = makeEnv({ storageThrows: true });
  doc.fire('click', page);
  assert.equal(audio.playing, true);
  assert.doesNotThrow(() => button.click());
  assert.equal(audio.playing, false);
});

test('without a button or a source, the toggle hides itself', () => {
  const { button } = makeEnv();
  const bare = { hidden: false };
  assert.equal(init({ button: bare, src: '' , document: {}, createAudio: () => ({}) }), null);
  assert.equal(bare.hidden, true);
  assert.equal(button.hidden, false);
});
