(function (root) {
  'use strict';

  var STORAGE_KEY = 'beatreply-music';
  var TITLE_ON = 'Couper la musique';
  var TITLE_OFF = 'Remettre la musique';
  // pointerup too: a touchend that ends a scroll swipe is not a user activation.
  var GESTURES = ['click', 'touchend', 'pointerup', 'keydown'];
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
    // The browser refused to play (no user activation yet): not muted, nothing
    // stored, the icon only shows that the music is not sounding.
    var blocked = false;
    // True once a gesture (or the icon) is allowed to start the music.
    var started = false;
    var armed = false;

    function render() {
      button.setAttribute('aria-pressed', String(wanted));
      button.setAttribute('title', wanted ? TITLE_ON : TITLE_OFF);
      button.classList.toggle('is-muted', !wanted);
      button.classList.toggle('is-blocked', wanted && blocked);
    }

    function arm() {
      if (armed || !wanted) return;
      armed = true;
      GESTURES.forEach(function (name) {
        doc.addEventListener(name, onGesture, true);
      });
    }

    function disarm() {
      if (!armed) return;
      armed = false;
      GESTURES.forEach(function (name) {
        doc.removeEventListener(name, onGesture, true);
      });
    }

    function start() {
      var result;
      try {
        result = audio.play();
      } catch (e) {
        started = false;
        blocked = true;
        render();
        return;
      }
      if (result && typeof result.then === 'function') {
        result.then(function () {
          // Playback is really allowed now: the gestures have done their job.
          blocked = false;
          disarm();
          render();
        }, function (error) {
          // pause() while play() is still pending (buffering) rejects with
          // AbortError: that is our own doing, not a refusal.
          if (error && error.name === 'AbortError') return;
          // Refused (a scroll swipe is not a user activation): keep wanting
          // the music, not muted, and wait for the next real gesture.
          started = false;
          blocked = true;
          render();
          if (error && error.name === 'NotAllowedError') arm();
        });
      } else {
        disarm();
      }
    }

    function stop() {
      try {
        audio.pause();
      } catch (e) { /* nothing to stop */ }
    }

    // The icon always decides for itself, including as the very first gesture.
    button.addEventListener('click', function () {
      if (wanted && !blocked) {
        wanted = false;
        started = false;
        disarm();
        stop();
        writeOff(storage, true);
        render();
      } else if (wanted) {
        // Shown as "not sounding": a tap on it is a gesture, try again.
        started = true;
        start();
      } else {
        wanted = true;
        blocked = false;
        started = true;
        writeOff(storage, false);
        render();
        start();
      }
    });

    function onGesture(event) {
      if (event && event.type === 'keydown' && IGNORED_KEYS.indexOf(event.key) !== -1) {
        return;
      }
      if (event && event.target && (event.target === button || (button.contains && button.contains(event.target)))) {
        return; // the icon handler decides
      }
      if (wanted && !started) {
        started = true;
        start();
      }
    }

    render();

    // Browsers forbid sound before a gesture: the first one anywhere starts it,
    // unless the visitor turned the music off on a previous visit. The
    // listeners only go away once play() has actually been allowed.
    arm();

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
