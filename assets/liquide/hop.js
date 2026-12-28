// The button that goes one section further: where it stops, what it says, how long
// it takes. It only moves the scroll, so every animation plays on the way.
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BeatHop = api;
})(typeof self !== 'undefined' ? self : this, function () {
  // [section, name, share of its travel where everything in it has arrived]
  var STOPS = [['accueil', 'Retour en haut', 0], ['demo', 'La conversation', .92], ['essai', 'Essayer', .34], ['avant', 'Avant / après', .86], ['assistant', 'L’assistant', .92], ['style', 'Ton style', .86], ['depart', 'Les six étapes', .93], ['tarifs', 'Prix', 0], ['questions', 'Questions', 0], ['fin', 'Rejoindre la bêta', 1]];
  // The section on screen: it counts a little before its top is reached.
  function here(S, y, H, max) {
    var n = 0;
    STOPS.forEach(function (s, i) { if (y >= S[s[0]].top - H * .4) n = i; });
    return y >= max - 4 ? STOPS.length - 1 : n;
  }
  function after(i) { return (i + 1) % STOPS.length; }
  function place(i, S, H, max) { var s = S[STOPS[i][0]]; return Math.min(s.pin ? s.top + (s.h - H) * STOPS[i][2] : s.top, max); }
  // From the number of screens to cross: time to see what goes by (Lucas, 2026-12-28).
  // The way back up is a quick rewind.
  function seconds(i, screens) { return i ? Math.max(1.6, Math.min(4.4, 1 + screens * .75)) : 3.4; }
  // Did somebody else move the page, with the scrollbar for example? A phone has no
  // scrollbar, and Safari there may report a position some pixels off: never stop for it.
  function foreign(at, expected, touch) { return !touch && Math.abs(at - expected) > 24; }
  // When a phone is turned round, every section changes height: remember the section and
  // the share of it already read, then find the same place again. Only the sizes given
  // here count, never the page itself, which may already have changed.
  function travel(s, H) { return s.pin ? s.h - H : s.h; }
  function end(S, H) { return S.fin.top + S.fin.h - H; }
  function spot(S, y, H) { var id = STOPS[here(S, y, H, end(S, H))][0]; return [id, (y - S[id].top) / travel(S[id], H)]; }
  function back(S, kept, H) { var s = S[kept[0]]; return Math.max(0, Math.min(end(S, H), s.top + travel(s, H) * kept[1])); }
  // The hint beside the arrow, for somebody who scrolls by hand: after so many screens
  // since the last one, a few seconds at a time, and never again once the arrow was used.
  var SCREENS = [1.2, 7, 7], STAY = 4.5;
  function hints() { return { seen: 0, left: 0, screens: 0 }; }
  function hint(h, moved, dt, busy) {
    h.left = busy ? 0 : Math.max(0, h.left - dt);
    // More than a screen at once is a jump from the menu.
    if (moved < 1) h.screens += moved;
    if (!busy && !h.left && h.seen < SCREENS.length && h.screens >= SCREENS[h.seen]) { h.seen++; h.left = STAY; h.screens = 0; }
    return h.left > 0;
  }
  function used(h) { h.seen = SCREENS.length; h.left = 0; }
  return { STOPS: STOPS, here: here, after: after, place: place, seconds: seconds, foreign: foreign, spot: spot, back: back, hints: hints, hint: hint, used: used };
});
