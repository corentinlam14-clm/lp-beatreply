(function (root) {
  'use strict';

  var STORAGE_KEY = 'beatreply-music';
  var LABEL_ON = 'Couper la musique';
  var LABEL_OFF = 'Remettre la musique';
  var GESTURES = ['click', 'touchend', 'keydown'];
  // Keys that only move focus or hold a modifier: not a real "I am here" gesture.
  var IGNORED_KEYS = ['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape'];

  // The visitor's choice lives on the device only. Every access is guarded:
  // storage can throw (private window, blocked site data).
  function readOff(storage) {
    try {
      return !!storage && storage.getItem(STORAGE_KEY) === 'off';
    } catch (e) {
      return false;
    }
  }

  function writeOff(storage, off) {
    try {
      if (!storage) return;
      if (off) {
        storage.setItem(STORAGE_KEY, 'off');
      } else {
        storage.removeItem(STORAGE_KEY);
      }
    } catch (e) {
      /* the choice is simply not remembered */
    }
  }

  function defaultStorage() {
    try {
      return window.localStorage;
    } catch (e) {
      return null;
    }
  }

  // options: { button, src } plus, for tests only: { document, storage, createAudio }
  function init(options) {
    options = options || {};
    var button = options.button;
    var doc = options.document || (typeof document !== 'undefined' ? document : null);
    var createAudio = options.createAudio || (typeof window !== 'undefined' && window.Audio
      ? function (src) { return new window.Audio(src); }
      : null);
    var storage = options.storage !== undefined ? options.storage : defaultStorage();

    if (!button || !options.src || !doc || !createAudio) {
      if (button) {
        button.hidden = true;
      }
      return null;
    }

    // preload none: nothing is downloaded until the music actually starts.
    var audio = createAudio(options.src);
    audio.loop = true;
    audio.volume = 0.5;
    audio.preload = 'none';

    // "wanted" = the visitor has not switched the music off. It is true by
    // default, even before the first gesture lets the browser play it.
    var wanted = !readOff(storage);

    function render() {
      button.setAttribute('aria-pressed', String(wanted));
      button.setAttribute('aria-label', wanted ? LABEL_ON : LABEL_OFF);
      button.classList.toggle('is-muted', !wanted);
    }

    function start() {
      var result;
      try {
        result = audio.play();
      } catch (e) {
        result = null;
        wanted = false;
        render();
        return;
      }
      if (result && typeof result.catch === 'function') {
        result.catch(function () {
          // Blocked by the browser: show the muted state, silently, and do not
          // remember it as the visitor's choice.
          wanted = false;
          render();
        });
      }
    }

    function stop() {
      try {
        audio.pause();
      } catch (e) { /* nothing to stop */ }
    }

    // The icon always decides for itself, including as the very first gesture.
    button.addEventListener('click', function () {
      disarm();
      if (wanted) {
        wanted = false;
        stop();
        writeOff(storage, true);
        render();
      } else {
        wanted = true;
        writeOff(storage, false);
        render();
        start();
      }
    });

    var armed = false;

    function onFirstGesture(event) {
      if (event && event.type === 'keydown' && IGNORED_KEYS.indexOf(event.key) !== -1) {
        return;
      }
      disarm();
      if (event && event.target && (event.target === button || (button.contains && button.contains(event.target)))) {
        return; // the icon handler decides
      }
      if (wanted) {
        start();
      }
    }

    function disarm() {
      if (!armed) return;
      armed = false;
      GESTURES.forEach(function (name) {
        doc.removeEventListener(name, onFirstGesture, true);
      });
    }

    render();

    // Browsers forbid sound before a gesture: the first one anywhere starts it,
    // unless the visitor turned the music off on a previous visit.
    if (wanted) {
      armed = true;
      GESTURES.forEach(function (name) {
        doc.addEventListener(name, onFirstGesture, true);
      });
    }

    // No visibility handler on purpose: the music keeps playing when the
    // visitor switches tab.

    return { audio: audio, isWanted: function () { return wanted; } };
  }

  var api = { init: init, STORAGE_KEY: STORAGE_KEY };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BeatReplyMusicToggle = api;
  }
})(typeof window !== 'undefined' ? window : this);
