/* Moves everything from one clock and one scroll position, so the text and the
   glass drawn under it never drift apart. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var ease = function (t) { return t * t * (3 - 2 * t); };
  var ramp = function (p, a, b) { return ease(clamp((p - a) / (b - a), 0, 1)); };
  // Fast start, soft landing: used for what arrives.
  var land = function (p, a, b) { return 1 - Math.pow(1 - clamp((p - a) / (b - a), 0, 1), 3); };

  var film = /[?&]film/.test(location.search);
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var world = $('#world'), stage = $('#stage'), spacer = $('#spacer'), nav = $('#nav'), traveler = $('#traveler');
  var scene = null;
  try { scene = window.BeatScene($('#gl')); } catch (e) { console.error(e); }
  if (!scene) document.documentElement.classList.add('nogl');

  // Three arrangements: a computer, a phone held up (small), a phone lying down (flat).
  // The limits are those of the stylesheet. pocket: any phone.
  var LYING = matchMedia('(min-width:560px) and (max-height:500px)'), flat = false, pocket = false;
  var W = 0, H = 0, GH = 0, small = false, S = {}, t = 0, y = 0, target = 0, lastY = 0, travel = 0;
  var now = 0, mouse = [0, 0], cam = [0, 0], hits = [[0, 9, 0], [0, 9, 0], [0, 9, 0], [0, 9, 0]], beatNow = 0;
  var tone = 0, travelSize = [0, 0], sharp = 1;

  var markRatio = scene ? scene.setMark('BeatReply') : 0;
  if (markRatio) { $('.mark').textContent = ''; $('.mark').style.aspectRatio = markRatio; }
  $$('.scene').forEach(function (s) { s.style.setProperty('--len', s.dataset.len); });
  var glass = [];
  function pane(el) {
    el._sc = 1; el._rot = 0; el._o = 1; el._lit = 0;
    el._base = parseFloat(el.dataset.lit || 0); el._dense = parseFloat(el.dataset.dense || .5); el._cop = 'copper' in el.dataset ? 1 : 0;
    el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') el._over = 1; });
    el.addEventListener('pointerleave', function () { el._over = 0; el._down = 0; });
    el.addEventListener('pointerdown', function () { el._down = 1; });
    el.addEventListener('pointerup', function () { el._down = 0; });
    el._hot = 0; el._press = 0;
    glass.push(el); return el;
  }
  $$('[data-g]').forEach(pane);

  // One place writes the position, the size, the turn and the opacity of an
  // element, and remembers them for the glass drawn under it.
  function put(el, x, yy, sc, rot, o, blur) {
    el._sc = sc; el._rot = rot; el._o = o;
    el.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + yy.toFixed(2) + 'px,0) scale(' + sc.toFixed(4) + ') rotate(' + rot.toFixed(3) + 'deg)';
    el.style.opacity = o.toFixed(3);
    el.style.visibility = o < .004 ? 'hidden' : 'visible';
    if (blur !== undefined) el.style.filter = blur > .15 && !calm ? 'blur(' + blur.toFixed(1) + 'px)' : 'none';
  }
  function rise(el, v, from, out) {
    out = out || 0;
    put(el, 0, (1 - v) * (from || 70) - out * 90, 1 + out * .06, 0, v * (1 - out), (1 - v) * 14 + out * 12);
  }

  // The height that stays visible whether the address bar is there or not.
  var steady = document.createElement('i'); steady.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden'; document.body.appendChild(steady);
  // Windows gives the scrollbar its own strip: the page and the glass are drawn beside
  // it, while innerWidth counts it. Forgetting it moved the glass off its text (seen
  // 30 Dec 2026). Nothing on a Mac or a phone, where it floats over the page.
  var gauge = document.createElement('i'); gauge.style.cssText = 'position:fixed;top:0;left:0;width:60px;height:60px;overflow:scroll;visibility:hidden;pointer-events:none'; document.body.appendChild(gauge);
  function pageWidth() { return innerWidth - (gauge.offsetWidth - gauge.clientWidth); }
  // The place to come back to while a phone is being turned round.
  var kept = null, settle = 0;
  function layout(force) {
    // Not LYING.matches: Safari announces the new size before it applies the new rules.
    // The arrangement follows innerWidth, like the rules of the style sheet.
    var nw = pageWidth(), nh = innerHeight, lying = innerWidth >= 560 && nh <= 500, hand = lying || innerWidth <= 820, at = null;
    if (hand) nh = Math.min(nh, steady.offsetHeight || nh);
    // The messages to send float beside the phone, or wait inside it on a phone.
    var home = hand ? talk.box : $('.play');
    if (talk.picks.parentNode !== home) home.appendChild(talk.picks);
    var seat = hand ? $('.nav-end') : document.body; if (hop.el.parentNode !== seat) seat.insertBefore(hop.el, seat === document.body ? spacer : seat.firstChild);
    // A phone's address bar sliding away must not move the page.
    if (force || nw !== W || lying !== flat || Math.abs(nh - H) > 160 || !hand) {
      if (S.fin && hand) at = kept || HOP.spot(S, target, H);
      W = nw; H = nh; flat = lying; pocket = hand; small = hand && !lying; if (hand) nav.style.width = '';
      document.documentElement.style.setProperty('--vh', H / 100 + 'px');
    }
    $$('section').forEach(function (s) { S[s.id] = { el: s, pin: $('.pin', s), top: s.offsetTop, h: s.offsetHeight }; });
    $$('[data-in]').forEach(function (el) { var a = 0, n = el; while (n && n !== world) { a += n.offsetTop; n = n.offsetParent; } el._top = a; });
    travelSize = [traveler.offsetWidth, traveler.offsetHeight];
    var slot = $('#slot'); slot.style.width = travelSize[0] + 'px'; slot.style.height = travelSize[1] + 'px';
    tuning.reserve(dl.box); fit(); talk.pack(); talk.measure();
    spacer.style.height = world.offsetHeight + 'px';
    if (at) { hop.trip = null; y = target = lastY = HOP.back(S, at, H); if (Math.abs(target - scrollY) > 1) scrollTo({ top: target, behavior: 'instant' }); }
    GH = pocket ? Math.max(innerHeight, $('#gl').clientHeight) : innerHeight;
    if (scene) scene.resize(W, GH, film ? (window.devicePixelRatio || 1) : Math.min(window.devicePixelRatio || 1, pocket ? 2 : 1.75) * sharp);
  }
  // On a phone, what is under the title gets the height that is really left:
  // a browser with its bars leaves 650 pixels where the full screen has 850.
  function fit() {
    var act = $('#accueil .actions'), dms = [hero.dms[0], hero.dms[1]], ph = chat.phone;
    hero.dms.concat(trk.clips).forEach(function (el) { el.style.top = el.style.left = el.style.display = ''; }); ph.style.height = ''; hero.fit = 1; chat.need = [0, 0, 0, 0, 0];
    if (!pocket) return;
    if (flat) {
      // Beside the title and beside the button: only what has the room for it.
      var h1 = $('#accueil h1'), left = nav.offsetLeft - nav.offsetWidth / 2; hero.row = act.offsetTop + act.offsetHeight / 2;
      hero.room = act.offsetLeft - left - 14; hero.x = left + hero.room / 2;
      var free = (W - hero.lines[0].offsetWidth) / 2 - left - 12, two = [hero.dms[2], hero.dms[3]], fits = two.every(function (d) { return d.offsetWidth <= free; });
      two.forEach(function (d) { d.style.top = h1.offsetTop + hero.lines[0].offsetHeight + 'px'; if (!fits) d.style.display = 'none'; });
      hero.fit = Math.min(1, hero.room / dms[0].offsetWidth); dms[0].style.top = hero.row + 'px'; dms[0].style.left = W - hero.x + 'px'; if (hero.fit < .86) dms[0].style.display = 'none';
    } else {
      hero.base = act.offsetTop + act.offsetHeight; hero.zone = H - hero.base;
      var three = hero.zone > 200; hero.at = three ? [.20, .51, .82] : [.27, .73, 1];
      dms.forEach(function (el, i) { el.style.top = hero.base + hero.zone * hero.at[i + 1] + 'px'; }); if (!three) dms[1].style.display = 'none';
    }

    var list = $('.thread'), top = list.offsetTop, room = flat ? H - ph.offsetTop - 12 : H - ph.offsetTop - chat.ping.offsetHeight - (H - chat.ping.offsetTop - chat.ping.offsetHeight) - 14;
    if (ph.offsetHeight > room) {
      var inner = room - top - 16; ph.style.height = room + 'px';
      // Always a whole number of messages: none stays cut in half under the name.
      var rows = [chat.slot].concat(chat.msgs).map(function (m) { return m.offsetTop - top; });
      chat.need = chat.msgs.map(function (m) { var over = m.offsetTop - top + m.offsetHeight - inner; return over <= 0 ? 0 : rows.filter(function (r) { return r >= over; })[0] || over; });
    }
    [chat.slot].concat(chat.msgs).forEach(function (m) { m._top = m.offsetTop - top; });

    if (!small) return;
    var h = $('#assistant h2'), from = h.offsetTop + h.offsetHeight, sum = trk.clips.reduce(function (n, c) { return n + c.offsetHeight; }, 0);
    trk.gap = clamp((H - from - 14 - sum) / 3.6, 10, H * .08); from += trk.gap * .9;
    trk.clips.forEach(function (c) { c.style.top = from + c.offsetHeight / 2 + 'px'; from += c.offsetHeight + trk.gap; c._lane = from - trk.gap / 2; });
  }
  function prog(id) { var s = S[id]; return (y - s.top) / (s.h - H); }

  // --- each scene ------------------------------------------------------------
  var hero = { lines: $$('#accueil .l'), lead: $('#accueil .lead'), act: $('#accueil .actions'), dms: $$('#accueil .dm') };
  function doHero() {
    var p = clamp(prog('accueil'), -.2, 1.3), go = clamp(p, 0, 1), i0 = calm ? 9 : t;
    hero.lines.forEach(function (l, i) {
      var v = land(i0, .15 + i * .16, 1.35 + i * .16), out = ramp(go, .10 + (2 - i) * .05, .62 + (2 - i) * .05);
      put(l, 0, (1 - v) * 110 - out * (190 - i * 50), 1 + out * (.16 + i * .06), 0, v * (1 - out), (1 - v) * 18 + out * 16);
    });
    var v = land(i0, .8, 1.9), out = ramp(go, .04, .34);
    rise(hero.lead, v, 40, out); rise(hero.act, land(i0, .95, 2.0), 40, out);
    var float = flat ? .4 : 1; // little room beside the title of a phone lying down
    hero.dms.forEach(function (d, i) {
      var z = parseFloat(d.dataset.depth), a = land(i0, .9 + i * .14, 2.3 + i * .14), o = ramp(go, .18 + i * .03, .78 + i * .03);
      put(d, (Math.sin(t * .42 + i * 2.1) * 10 * z + cam[0] * -34 * z) * float, Math.cos(t * .55 + i * 1.7) * 11 * z * float + (1 - a) * 120 - go * 260 * z + cam[1] * 26 * z,
        (i ? 1 : hero.fit) * mix(.7, 1, a) * (1 + go * .55 * z), (parseFloat(d.dataset.rot) + Math.sin(t * .5 + i) * 1.4) * mix(float, 1, .3), a * (1 - o));
    });
  }

  var chat = { lines: $$('#demo .l'), clock: $('#clock'), caps: [$('#cap0'), $('#cap1')], box: $('.clock'), phone: $('#phone'), msgs: $$('#phone .msg'), ping: $('#ping'), state: $('#state'), slot: $('#slot') };
  var when = [.24, .37, .46, .60, .69];
  function doChat() {
    var p = prog('demo'), out = ramp(p, .955, 1.06);
    chat.lines.forEach(function (l, i) { rise(l, land(p, -.10 + i * .035, .06 + i * .035), 80, out); });
    rise(chat.box, land(p, .0, .14), 80, out);
    var a = land(p, -.12, .10), swing = Math.sin(t * .5);
    put(chat.phone, pocket ? 0 : cam[0] * -14, (1 - a) * H * .55 + swing * (pocket ? 3 : 8) - out * H * .5, mix(.88, 1, a), (1 - a) * 5 + (pocket ? 0 : swing * .5), a * (1 - out * .9));
    var up = 0; chat.need.forEach(function (n, i) { up = mix(up, n, ramp(p, when[i] - .03, when[i] + .04)); });
    var stay = function (m) { return up > m._top ? clamp(1 - (up - m._top) / (m.offsetHeight * .45), 0, 1) : 1; };
    chat.msgs.forEach(function (m, i) {
      var v = land(p, when[i], when[i] + .05);
      put(m, (1 - v) * (m.classList.contains('out') ? 36 : -36), (1 - v) * 30 - up, mix(.82, 1, v), 0, v * stay(m));
    });
    chat.slot.style.transform = 'translateY(' + (-up).toFixed(1) + 'px)'; chat.first = stay(chat.slot);
    var min = p < .34 ? 134 : p < .58 ? mix(134, 137, ramp(p, .34, .40)) : p < .80 ? mix(137, 141, ramp(p, .58, .64)) : mix(141, 570, ramp(p, .82, .92));
    min = Math.round(min);
    var txt = ('0' + Math.floor(min / 60)).slice(-2) + ':' + ('0' + min % 60).slice(-2);
    if (chat.txt !== txt) { chat.clock.textContent = txt; chat.txt = txt; }
    var wake = ramp(p, .84, .90);
    chat.caps[0].style.opacity = 1 - wake; chat.caps[1].style.opacity = wake;
    chat.clock.style.color = 'rgb(' + [mix(246, 245, wake), mix(238, 185, wake), mix(231, 134, wake)].map(Math.round) + ')';
    var stop = p > .74 ? 'À toi de jouer' : 'L’assistant répond';
    if (chat.st !== stop) { chat.state.textContent = stop; chat.st = stop; chat.state.style.color = p > .74 ? 'var(--copper)' : ''; }
    var g = land(p, .745, .82);
    put(chat.ping, (1 - g) * (pocket ? 0 : 130), (1 - g) * 50 + Math.sin(t * .8 + 1) * (flat ? 2 : 5), mix(.6, 1, g), (1 - g) * -6 + (pocket ? 0 : -2 + Math.sin(t * .6)), g * (1 - out));
  }
  // The first DM leaves the opening screen and lands in the conversation.
  function doTraveler() {
    var h = clamp(prog('accueil'), 0, 1), a = calm ? 1 : land(t, .85, 2.2);
    var hx = flat ? hero.x : W * (small ? .35 : .165), hy = flat ? hero.row : small ? hero.base + hero.zone * hero.at[0] : H * .665, float = flat ? .3 : 1;
    var fly = ramp(y, S.demo.top - H * .98, S.demo.top + H * .10), r = chat.slot.getBoundingClientRect();
    var x = mix(hx + (Math.sin(t * .47) * 14 + cam[0] * -44) * float, r.left + r.width / 2, fly);
    var yy = mix(hy + (Math.cos(t * .6) * 13 + cam[1] * 30) * float + (1 - a) * 120 - h * H * .1, r.top + r.height / 2, fly) - Math.sin(fly * Math.PI) * H * .10;
    traveler.style.pointerEvents = fly < .05 ? 'auto' : 'none'; traveler.tabIndex = fly < .05 ? 0 : -1;
    var big = flat ? Math.min(1, hero.room / travelSize[0]) : small ? 1.12 : 1.24, sc = mix(big * (1 + h * .15), chat.phone._sc, fly);
    put(traveler, x - travelSize[0] / 2, yy - travelSize[1] / 2, sc * mix(.7, 1, a), mix((-4 + Math.sin(t * .5) * 1.5) * mix(float, 1, .3), chat.phone._rot, fly) + Math.sin(fly * Math.PI) * 9, a * mix(1, chat.first * chat.phone._o * (y > S.demo.top + S.demo.h - H ? 1 - ramp(prog('demo'), .955, 1.06) : 1), fly));
  }

  var trk = { lines: $$('#assistant .l'), clips: $$('.clip') };
  function doTracks() {
    var p = prog('assistant'), out = ramp(p, .95, 1.10);
    trk.lines.forEach(function (l, i) { rise(l, land(p, -.10 + i * .04, .08 + i * .04), 80, out); });
    var hx = mix(-.04, 1.04, clamp((p - .10) / .80, 0, 1)) * W; trk.x = hx;
    trk.o = ramp(p, .03, .12) * (1 - out);
    trk.clips.forEach(function (c, i) {
      var v = land(p, -.06 + i * .05, .12 + i * .05), on = small ? ramp(p, .14 + i * .26, .24 + i * .26) : ramp(hx, c.offsetLeft - 10, c.offsetLeft + 60);
      var past = small ? 0 : ramp(hx, c.offsetLeft + c.offsetWidth, c.offsetLeft + c.offsetWidth + 160);
      c._glow = on * (1 - past * .6) * .85;
      put(c, (1 - v) * W * .35, -c.offsetHeight / 2 + Math.sin(t * .6 + i * 1.9) * 5 - on * (1 - past) * 8 - out * 120, mix(.86, 1, v) + on * (1 - past) * .025, 0, v * (1 - out));
    });
  }

  var dl = { lines: $$('#style .l'), knob: $('#knob'), tones: $$('.tone'), ans: $$('.answers p'), box: $('.answers'), q: $('.q'), tune: $('.tune') };
  var tuning = window.BeatTune.init(document, function () { dl.pop = now; });
  function doDial() {
    var p = prog('style'), out = ramp(p, .95, 1.10), a = land(p, -.12, .10);
    dl.lines.forEach(function (l, i) { rise(l, land(p, -.08 + i * .04, .09 + i * .04), 80, out); });
    rise(dl.q, land(p, .02, .14), 60, out); rise(dl.tune, land(p, .0, .13), 70, out);
    var b = land(p, .04, .17); put(dl.box, 0, (1 - b) * 90 + Math.sin(t * .55) * 5 - out * 90, mix(.9, 1, b) * (1 + (calm ? 0 : .022 * Math.exp(-(now - (dl.pop || -9)) * 7))), 0, b * (1 - out));
    tone = ramp(p, .30, .42) + ramp(p, .62, .74);
    var ang = -52 + tone * 52;
    put(dl.knob, 0, Math.sin(t * .5) * 6, mix(.5, 1, a) * (1 - out * .3), ang, a * (1 - out));
    var R = small ? dl.knob.offsetWidth / 2 + 52 : flat ? dl.knob.offsetWidth / 2 + 28 : 192, wide = flat ? 30 : 0, zone = dl.knob.parentNode.offsetWidth;
    dl.tones.forEach(function (el, i) {
      var th = (-52 + i * 52) * Math.PI / 180, near = 1 - clamp(Math.abs(tone - i), 0, 1);
      var ex = i === 1 ? 0 : (i ? 1 : -1) * (small ? 16 : flat ? 24 : 34);
      var x = Math.sin(th) * (R + wide) * mix(.4, 1, a) + ex, half = el.offsetWidth / 2;
      if (flat) x = clamp(x, half - 4 - el.offsetLeft, zone + 4 - el.offsetLeft - half);
      put(el, x - half, -Math.cos(th) * R * mix(.4, 1, a) - el.offsetHeight / 2 + Math.sin(t * .5 + i * .8) * 6, mix(.7, 1 + near * .07, a), 0, a * (1 - out));
      el._cop = ease(near); el.style.color = near > .5 ? '#24160c' : '';
    });
    dl.ans.forEach(function (el, i) { var n = ease(clamp(1 - Math.abs(tone - i) * 2.2, 0, 1)); el.style.opacity = n; el.style.transform = 'translateY(' + ((i - tone) * 26).toFixed(1) + 'px)'; });
  }

  var pd = { lines: $$('#depart .l'), pads: $$('.pad'), det: $$('.details p'), box: $('.details') };
  function doPads() {
    var p = prog('depart'), out = ramp(p, .96, 1.12), k = clamp((p - .10) / .84, 0, .9999) * 6;
    pd.lines.forEach(function (l, i) { rise(l, land(p, -.10 + i * .04, .07 + i * .04), 80, out); });
    pd.pads.forEach(function (el, i) {
      var v = land(p, -.10 + i * .022, .07 + i * .022), on = ramp(k, i, i + .18), now = on * (1 - ramp(k, i + .85, i + 1.05));
      if (i === 5) now = on;
      el.style.setProperty('--q', clamp((k - i - .12) / .55, 0, 1).toFixed(3));
      el._glow = on * .42 + now * .9; el._cop = now; el.style.color = now > .5 ? '#24160c' : ''; el.style.setProperty('--n', now > .5 ? '#5a3315' : '');
      put(el, 0, (1 - v) * 190 + Math.sin(t * .6 + i * .9) * 4 - out * 60, mix(.7, 1, v) * (1 + now * .035 - .08 * Math.exp(-Math.pow((k - i - .08) * 9, 2))), 0, v * (1 - out));
    });
    pd.box._o = (1 - out) * land(p, 0, .1); pd.box._sc = 1; pd.box._rot = 0;
    pd.det.forEach(function (el, i) {
      var on = ramp(k, i + (i ? -.02 : -1), i + .2) * (i === 5 ? 1 : 1 - ramp(k, i + .82, i + 1));
      el.style.opacity = on * (1 - out) * land(p, 0, .1); el.style.transform = 'translateY(' + ((1 - on) * (k > i + .5 ? -18 : 18)).toFixed(1) + 'px)';
    });
  }

  // The visitor plays the artist: a message is sent, the assistant thinks, answers,
  // and stops when it should. Runs on the clock, not on the scroll.
  var T = window.BeatTalk;
  var talk = {
    lines: $$('#essai .l'), lead: $('#essai .lead'), phone: $('#try'), box: $('#talk'), picks: $('#picks'), list: $$('.pick'), next: $('#next'), why: $('#why'), hand: $('#hand'), back: $('#back'), say: $('#say'),
    msgs: [], todo: [], up: 0, mine: false, id: null, seen: false,
    // A short phone keeps the messages that fit, never a cut one.
    pack: function () { talk.list.forEach(function (b) { b.style.display = ''; }); if (!pocket) return; [4, 1, 3, 5, 2, 0].forEach(function (i) { if (Math.max.apply(null, talk.list.map(function (b) { return b.offsetTop + b.offsetHeight; })) > talk.box.clientHeight + 1) talk.list[i].style.display = 'none'; }); },
    measure: function () { talk.room = talk.box.clientHeight; talk.msgs.forEach(function (m) { m._top = m.offsetTop; m._h = m.offsetHeight; }); var l = talk.msgs[talk.msgs.length - 1]; talk.over = l ? Math.max(0, l._top + l._h + 4 - talk.room) : 0; },
    wait: function (s, f) { talk.todo.push([now + s, f]); },
    add: function (who, text, from) {
      var m = document.createElement('div'); m.className = 'msg' + (who === 'Artiste' ? '' : ' out'); m.dataset.g = ''; m.dataset.r = 20; m.dataset.dense = who === 'Artiste' ? 1.7 : 1.62; if (who !== 'Artiste') m.dataset.lit = who === 'Toi' ? .25 : .8;
      if (text === null) { m.classList.add('dots'); m.innerHTML = '<i></i><i></i><i></i>'; m.setAttribute('aria-label', 'L’assistant écrit'); }
      else {
        var small = document.createElement('small'); small.textContent = who; m.appendChild(small);
        text.replace(/ ([?!:;])/g, '\u00a0$1').split(T.links).forEach(function (part, i) { if (i % 2) { var u = document.createElement('u'); u.textContent = part; m.appendChild(u); } else m.appendChild(document.createTextNode(part)); });
      }
      talk.box.appendChild(pane(m)); m._born = now; talk.msgs.push(m); talk.measure();
      if (from) { var a = from.getBoundingClientRect(), b = talk.box.getBoundingClientRect(); m._from = [a.left - b.left - m.offsetLeft, a.top - b.top - m._top + Math.max(talk.up, talk.over)]; }
      return m;
    },
    drop: function (m) { m.remove(); glass.splice(glass.indexOf(m), 1); talk.msgs.splice(talk.msgs.indexOf(m), 1); },
    clear: function () { talk.todo = []; talk.msgs.slice().forEach(talk.drop); talk.up = talk.over = 0; talk.chips([]); talk.id = null; talk.phone.classList.remove('on'); talk.list.forEach(function (b) { b._glow = 0; b.removeAttribute('aria-current'); }); },
    tell: function (s) { talk.why.textContent = s; },
    turn: function (mine) {
      talk.mine = mine; talk.hand.textContent = mine ? (pocket ? 'Rendre la main' : 'Rendre la main à l’assistant') : 'Reprendre la main'; talk.hand.setAttribute('aria-pressed', String(mine));
      talk.say.placeholder = mine ? 'Réponds, c’est toi le beatmaker' : 'Écris comme un artiste';
    },
    chips: function (ids) {
      talk.next.textContent = '';
      ids.forEach(function (id) { var b = document.createElement('button'); b.type = 'button'; b.textContent = T.nodes[id].me; b.addEventListener('click', function () { talk.play(id, b); }); talk.next.appendChild(b); });
      talk.measure();
    },
    play: function (id, from, text) {
      var n = T.nodes[id]; talk.todo = []; talk.msgs.filter(function (m) { return m.classList.contains('dots'); }).forEach(talk.drop);
      talk.phone.classList.add('on'); talk.back.hidden = false; talk.id = id; talk.seen = true; if (talk.mine) talk.turn(false);
      talk.add('Artiste', text || n.me, from); talk.chips([]); talk.tell('L’assistant lit le message.');
      var dots; talk.wait(.75, function () { dots = talk.add('Assistant IA', null); });
      talk.wait(1.9, function () { talk.drop(dots); talk.add('Assistant IA', n.bot); talk.tell(n.why); talk.chips(n.next); if (n.stop) talk.turn(true); });
    },
    start: function (id, from) { var r = from && { getBoundingClientRect: (function (q) { return function () { return q; }; })(from.getBoundingClientRect()) }; talk.clear(); talk.list.forEach(function (b) { if (b.dataset.play === id) { b._glow = .7; b.setAttribute('aria-current', 'true'); } }); talk.play(id, r); }
  };
  talk.turn(false);
  talk.hand.addEventListener('click', function () {
    if (talk.mine) { talk.turn(false); talk.tell('L’assistant répondra au prochain message.'); }
    else { talk.todo = []; talk.msgs.filter(function (m) { return m.classList.contains('dots'); }).forEach(talk.drop); talk.turn(true); talk.chips([]); talk.phone.classList.add('on'); talk.back.hidden = false; talk.tell('L’assistant s’est arrêté dans cette conversation. Il continue dans les autres.'); }
  });
  talk.back.addEventListener('click', function () { talk.clear(); talk.turn(false); talk.back.hidden = true; talk.tell('Choisis un autre message.'); });
  $('#write').addEventListener('submit', function (e) {
    e.preventDefault(); var text = talk.say.value.trim(); if (!text) return; talk.say.value = '';
    if (talk.mine) { talk.add('Toi', text); talk.tell('Tu gères cet échange. L’assistant te laisse la place.'); return; }
    var id = T.read(text); if (id) return talk.play(id, null, text);
    talk.phone.classList.add('on'); talk.back.hidden = false; talk.add('Artiste', text); talk.tell(T.lost); talk.chips(['prix', 'catalogue', 'recherche']);
  });
  function doTalk(dt) {
    var p = prog('essai'), out = ramp(p, .93, 1.12), a = land(p, -.38, .06);
    talk.lines.forEach(function (l, i) { rise(l, land(p, -.34 + i * .07, .05 + i * .07), 80, out); });
    rise(talk.lead, land(p, -.18, .12), 60, out); rise(talk.why, land(p, -.08, .18), 40, out);
    put(talk.phone, pocket ? 0 : cam[0] * -14, (1 - a) * H * .5 + Math.sin(t * .5) * (pocket ? 2 : 6) - out * H * .4, mix(.9, 1, a), (1 - a) * -4, a * (1 - out));
    // Someone who only scrolls sees a first exchange start by itself.
    if (!talk.seen && !pocket && p > -.02 && p < .9) talk.start('prix', talk.list[0]);
    var due = talk.todo.filter(function (d) { return d[0] <= now; }); talk.todo = talk.todo.filter(function (d) { return d[0] > now; }); due.forEach(function (d) { d[1](); });
    talk.up += ((talk.over || 0) - talk.up) * (calm ? 1 : 1 - Math.exp(-dt * 11));
    var hide = pocket ? clamp((talk.shut || 0), 0, 1) : 0; talk.shut = (talk.shut || 0) + ((talk.phone.classList.contains('on') ? 1 : 0) - (talk.shut || 0)) * (calm ? 1 : 1 - Math.exp(-dt * 12));
    talk.list.forEach(function (b, i) {
      var v = land(p, -.22 + i * .035, .10 + i * .035);
      put(b, pocket ? 0 : (1 - v) * -120 + cam[0] * -18 * (1 + i % 3 * .5), (1 - v) * 60 + Math.sin(t * .55 + i * 1.6) * (pocket ? 1.5 : 5) - out * 90, mix(.8, 1, v), pocket ? 0 : [-1.6, 1.2, -.6, 1.5, -1.1, .8][i] + Math.sin(t * .4 + i) * .5, v * (1 - out) * (1 - hide));
    });
    talk.picks.style.pointerEvents = hide > .5 ? 'none' : '';
    talk.msgs.forEach(function (m) {
      var v = calm ? 1 : land(now - m._born, 0, m._from ? .8 : .45), gone = talk.up > m._top ? clamp(1 - (talk.up - m._top) / (m._h * .45), 0, 1) : 1, f = m._from || [m.classList.contains('out') ? 26 : -26, 24];
      put(m, (1 - v) * f[0], (1 - v) * f[1] - talk.up, mix(m._from ? 1 : .84, 1, v), (1 - v) * (m._from ? 5 : 0), (m._from ? 1 : v) * gone);
    });
  }

  // The same morning, twice: one edge uncovers the other day.
  var wp = { lines: $$('#avant .l'), box: $('#wipe'), a: $('.sans'), b: $('.avec'), edge: $('#edge'), hold: null, cut: 0 };
  function doWipe(dt) {
    var p = prog('avant'), out = ramp(p, .94, 1.12), v = land(p, -.24, .10);
    wp.lines.forEach(function (l, i) { rise(l, land(p, -.22 + i * .05, .06 + i * .05), 80, out); });
    put(wp.box, 0, (1 - v) * H * .45 + Math.sin(t * .5) * 5 - out * 120, mix(.86, 1, v), (1 - v) * 3, v * (1 - out));
    if (wp.hold !== null && !wp.drag && Math.abs(y - wp.at) > 160) wp.hold = null;
    var to = wp.hold !== null ? wp.hold : ramp(p, .20, .78);
    wp.cut += (to - wp.cut) * (calm || wp.drag ? 1 : 1 - Math.exp(-dt * 14));
    var c = (wp.cut * 100).toFixed(2);
    wp.a.style.clipPath = 'inset(0 0 0 ' + c + '%)'; wp.b.style.clipPath = 'inset(0 ' + (100 - c) + '% 0 0)'; wp.edge.style.left = c + '%'; wp.edge.setAttribute('aria-valuenow', Math.round(c));
    wp.edge.classList.toggle('done', wp.cut > .995 && !wp.drag);
  }
  function wipeTo(v) { wp.hold = clamp(v, 0, 1); wp.at = y; }
  wp.box.addEventListener('pointerdown', function (e) { wp.box.setPointerCapture(e.pointerId); wp.drag = true; wipeAt(e); });
  wp.box.addEventListener('pointermove', function (e) { if (wp.drag) wipeAt(e); });
  ['pointerup', 'pointercancel'].forEach(function (n) { wp.box.addEventListener(n, function () { wp.drag = false; wp.at = y; }); });
  function wipeAt(e) { var r = wp.box.getBoundingClientRect(); wipeTo((e.clientX - r.left) / r.width); }
  wp.edge.addEventListener('keydown', function (e) { var d = { ArrowLeft: -.1, ArrowRight: .1, Home: -1, End: 1 }[e.key]; if (d) { e.preventDefault(); wipeTo(wp.cut + d); } });

  var ins = $$('[data-in]');
  function doFlow() {
    ins.forEach(function (el) {
      var n = small ? 0 : parseFloat(el.dataset.in || 0), q = (y + H - el._top) / H - n * .07, v = land(q, .0, .55);
      var isGlass = 'g' in el.dataset;
      if (isGlass) put(el, 0, (1 - v) * (130 + n * 40) + Math.sin(t * .5 + n * 1.4 + el._top) * 4, mix(.9, 1, v), 0, clamp(v * 1.6, 0, 1));
      else rise(el, v, 90);
    });
  }

  var fin = { lines: $$('#fin .l'), btn: $('#fin .btn'), mark: $('.mark'), foot: $('footer') };
  function doEnd() {
    var p = prog('fin');
    fin.lines.forEach(function (l, i) { rise(l, land(p, -.55 + i * .14, .15 + i * .14), 90); });
    fin.foot._o = ramp(p, .7, 1); fin.foot._sc = 1; fin.foot._rot = 0;
    var b = land(p, -.15, .4); put(fin.btn, 0, (1 - b) * 80 + Math.sin(t * .7) * 4, mix(.7, 1, b), 0, b);
    var m = land(p, -.1, .95); put(fin.mark, 0, (1 - m) * H * .42, 1, 0, clamp(m * 1.3, 0, 1));
    fin.foot.style.opacity = ramp(p, .7, 1);
  }

  // --- the strings -----------------------------------------------------------
  function keys(list) { // [[scroll, values], ...]
    if (y <= list[0][0]) return list[0][1];
    for (var i = 1; i < list.length; i++) if (y < list[i][0]) {
      var k = ease((y - list[i - 1][0]) / (list[i][0] - list[i - 1][0]));
      return list[i][1].map(function (v, j) { return mix(list[i - 1][1][j], v, k); });
    }
    return list[list.length - 1][1];
  }
  function strings() {
    var asp = W / GH, gy = function (px) { return 1 - px / GH * 2; }, gx = function (px) { return (px / W * 2 - 1) * asp; };
    var o = ['accueil', 'demo', 'avant', 'assistant', 'style', 'depart'].map(function (id) { return S[id].top; });
    var A = 0, B = 0, m = 0, seq = [0, 1, 0, 2, 3, 0];
    for (var i = 1; i < 6; i++) {
      var k = clamp((y - (o[i] - H * .85)) / (H * 1.1), 0, 1);
      if (k > 0) { A = seq[i - 1]; B = seq[i]; m = k; }
    }
    if (m >= 1) { A = B; m = 0; }
    var p = clamp(prog('demo'), -.3, 1.2), am = small ? .55 : 1;
    var wv = keys([[0, [small ? -.60 : -.66, (small ? .95 : .52) * am, 1.35, 1]], [o[1], [small ? -.2 : -.2, 1 * am, 2.2, 1]], [o[2] - H * .4, [.05, .8 * am, 2.6, .5]], [o[2] + H, [-.05, .55 * am, 1.8, .42]], [o[5] - H * .5, [.0, .5 * am, 1.6, .5]], [o[5] + H, [-.02, .55 * am, 3.2, .52]],
      [S.tarifs.top, [.05, 1.15 * am, 3.4, .5]], [S.questions.top, [-.1, .9 * am, 2.6, .42]], [S.fin.top - H * .3, [-.05, 1.0 * am, 1.5, .8]], [S.fin.top + S.fin.h - H, [small ? -.42 : -.46, (small ? .9 : .62) * am, 2.3, small ? .8 : .95]]]);
    var kr = dl.knob.getBoundingClientRect(), ks = S.style.top, near = clamp(1 - Math.abs(clamp(y, ks - H, ks + S.style.h) - y) / H, 0, 1);
    var lanes = trk.clips.map(function (c) { return gy(S.assistant.top - y + clamp(y - S.assistant.top, 0, S.assistant.h - H) + (small ? c._lane : c.offsetTop)); });
    return {
      t: t, A: A, B: B, m: m, beat: beatNow, W: wv,
      V: small ? [0, mix(-.75, -.28, ramp(p, -.2, .2)), .98 * asp * 1.6, mix(1.30, .55, ramp(p, -.15, .9))] : [asp * mix(.20, .515, ramp(p, -.2, .25)), mix(-.35, -.04, ramp(p, -.2, .2)), mix(.98, 1.08, ramp(p, 0, 1)), mix(1.32, .30, ramp(p, -.15, .92))],
      R0: [lanes[0], lanes[1], lanes[2], small ? Math.max(14, trk.gap * .5) / GH * 2 : .165], R1: [gx(trk.x || 0), y / H * .55 + t * .02],
      K: [gx(kr.left + kr.width / 2), gy(kr.top + kr.height / 2), dl.knob.offsetWidth / 2 / GH * 2, tone],
      head: [trk.x || 0, small ? .0 : .02, small ? .74 : .66, trk.o || 0],
      cam: cam, hits: [].concat.apply([], hits), gain: 1, travel: travel,
      mark: markBox(), glow: keys([[0, [asp * .5, -.55, 1, .5]], [o[1], [asp * .35, 0, .95, .5]], [o[2], [asp * .1, -.3, .8, .4]], [o[3], [-asp * .4, -.2, .7, .5]], [o[4], [-asp * .45, 0, 1, .4]], [o[5], [asp * .3, .1, .75, .5]], [S.tarifs.top, [asp * .5, .3, .7, .5]], [S.fin.top, [0, -.7, 1.15, .4]]]).map(function (v, i) { return small && i > 1 ? v * .62 : v; })
    };
  }

  function markBox() {
    if (!markRatio || !fin.mark._o || y < S.fin.top - H) return null;
    var r = fin.mark.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, o: fin.mark._o };
  }

  function panes() {
    var list = [];
    glass.forEach(function (el) {
      if (el.offsetParent === null && el !== nav && el !== traveler && el !== hop.el || el === hop.el && (pocket || !el.offsetWidth)) return;
      var r = el.getBoundingClientRect();
      if (r.bottom < -80 || r.top > innerHeight + 80 || r.right < -80 || r.left > W + 80) return;
      var o = 1, sc = 1, rot = 0, n = el;
      while (n && n !== world && n !== document.body) { if (n._o !== undefined) { o *= n._o; sc *= n._sc; rot += n._rot; } n = n.parentElement; }
      if (o < .01) return;
      el._hot += ((el._over ? 1 : 0) - el._hot) * .14;
      list.push({ x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, w: el.offsetWidth * sc, h: el.offsetHeight * sc, r: Math.min(parseFloat(el.dataset.r || 99), el.offsetHeight / 2) * sc, rot: rot * Math.PI / 180, o: o, copper: el._cop, dense: el._dense, lit: el._base + (el._glow || 0) + el._hot * (el._cop ? .5 : .28) });
    });
    return list;
  }

  // Where a text sits, so the strings behind it can go out of focus.
  var veiled = $$('[data-veil]');
  function veils() {
    var list = [];
    veiled.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight || !r.width) return;
      var o = 1, n = el;
      while (n && n !== world) { if (n._o !== undefined) o *= n._o; n = n.parentElement; }
      if (o > .02) list.push({ x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, w: r.width, h: r.height, o: o });
    });
    return list;
  }

  // The button that goes one section further (its rules are in hop.js).
  var HOP = window.BeatHop, hop = { el: $('#hop'), name: $('#hop-name b'), box: $('#hop-name'), touch: matchMedia('(pointer: coarse)').matches, wide: 0, turn: 0, trip: null, at: -1, hints: HOP.hints(), was: 0, tip: 0, words: '' }, TIP = 'Défile plus vite avec la flèche';
  function doHop(dt) {
    var max = world.offsetHeight - H, T = hop.trip;
    if (T) {
      T.t += dt; var u = Math.min(1, T.t / T.d); target = mix(T.from, HOP.place(T.i, S, H, max), ease(u));
      if (!film) scrollTo({ top: target, behavior: 'instant' });
      if (u === 1) hop.trip = null;
    }
    // On the way it keeps the name of the place it is going to.
    var next = hop.trip ? hop.trip.i : HOP.after(HOP.here(S, target, H, max)), name = HOP.STOPS[next][1];
    if (hop.at !== next) { hop.at = next; hop.el.setAttribute('aria-label', next ? 'Section suivante : ' + name : name); hop.el.title = next ? '' : name; }
    var k = calm ? 1 : 1 - Math.exp(-dt * 11);
    // The hint: the arrow lights up and says what it is for. On a phone it takes the logo's place.
    var near = hop.el._over || hop.el.matches(':focus-visible'), moved = Math.abs(target - hop.was) / H; hop.was = target;
    var tip = HOP.hint(hop.hints, moved, dt, !!hop.trip || !next || near || /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName));
    var lit = hop.tip; hop.tip += ((tip ? 1 : 0) - hop.tip) * (calm ? 1 : 1 - Math.exp(-dt * 8)); if (!tip && hop.tip < .004) hop.tip = 0;
    if (hop.tip || lit) { [nav, hop.el].forEach(function (el) { el.style.setProperty('--tip', hop.tip.toFixed(3)); }); hop.el.style.setProperty('--wave', calm ? 0 : (now * .75 % 1).toFixed(3)); hop.el._glow = hop.tip * .5; }
    var words = !near && (tip || hop.words === TIP && hop.wide > 1) ? TIP : name;
    if (hop.words !== words) { hop.words = words; hop.name.textContent = words; }
    if (!pocket) { hop.wide += ((tip || next && near ? hop.name.offsetWidth : 0) - hop.wide) * k; hop.box.style.width = hop.wide.toFixed(1) + 'px'; }
    hop.turn += ((next ? 0 : 180) - hop.turn) * k;
    hop.el.style.setProperty('--turn', hop.turn.toFixed(1) + 'deg'); hop.el.style.setProperty('--done', clamp(y / max, 0, 1).toFixed(4));
  }
  hop.el.addEventListener('click', function () {
    HOP.used(hop.hints);
    var max = world.offsetHeight - H, i = HOP.after(hop.trip ? hop.trip.i : HOP.here(S, target, H, max)), to = HOP.place(i, S, H, max);
    if (calm) { go(to); target = to; return; }
    hop.trip = { i: i, from: target, t: 0, d: HOP.seconds(i, Math.abs(to - target) / H) };
  });
  // The visitor's own scroll always wins.
  ['wheel', 'touchmove'].forEach(function (e) { addEventListener(e, function () { hop.trip = kept = null; }, { passive: true }); });
  addEventListener('keydown', function (e) { if (/^(Arrow|Page|Home|End)/.test(e.key) || (e.key === ' ' && e.target !== hop.el)) hop.trip = null; });

  function step(dt) {
    if (!calm) t += dt;
    now += dt;
    doHop(dt);
    y += (target - y) * (calm ? 1 : 1 - Math.exp(-dt * (pocket ? 15 : 6.5)));
    if (Math.abs(target - y) < .05) y = target;
    travel += (y - lastY) / H * .5; lastY = y;
    cam[0] += (mouse[0] * .055 + (calm ? 0 : Math.sin(t * .23) * .035) - cam[0]) * Math.min(1, dt * 3);
    cam[1] += (mouse[1] * .045 + (calm ? 0 : Math.cos(t * .19) * .028) - cam[1]) * Math.min(1, dt * 3);
    hits.forEach(function (h) { h[1] += dt; });
    var b = 0;
    if (!beat.paused && window.BEAT_ENV) b = (+BEAT_ENV[Math.floor(beat.currentTime * 30)] || 0) / 9;
    if (film && window.BEAT_ENV) b = (+BEAT_ENV[Math.floor(t * 30)] || 0) / 9;
    beatNow += (b - beatNow) * Math.min(1, dt * (b > beatNow ? 30 : 9));

    world.style.transform = 'translate3d(0,' + (-y).toFixed(2) + 'px,0)';
    Object.keys(S).forEach(function (id) { var s = S[id]; if (s.pin) s.pin.style.transform = 'translate3d(0,' + clamp(y - s.top, 0, s.h - H).toFixed(2) + 'px,0)'; });
    doHero(); doChat(); doTraveler(); doTalk(dt); doWipe(dt); doTracks(); doDial(); doPads(); doFlow(); doEnd();
    // The menu gathers itself once the visitor starts to go down.
    if (!pocket) nav.style.width = mix(Math.min(1180, W - 32), 800, ramp(y, H * .1, H * .8)).toFixed(1) + 'px';
    if (scene && !window.__skip) scene.draw(strings(), panes(), veils());
  }

  // --- input -----------------------------------------------------------------
  var beat = $('#beat'), music = $('#music');
  music.addEventListener('click', function () { if (beat.paused) beat.play(); else beat.pause(); });
  ['play', 'pause'].forEach(function (e) { beat.addEventListener(e, function () { music.setAttribute('aria-pressed', String(!beat.paused)); music.title = beat.paused ? 'Allumer la musique' : 'Couper la musique'; }); });
  addEventListener('scroll', function () { if (hop.trip && !HOP.foreign(scrollY, target, hop.touch)) return; hop.trip = null; target = scrollY; }, { passive: true });
  addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') mouse = [e.clientX / W * 2 - 1, 1 - e.clientY / innerHeight * 2]; });
  addEventListener('click', function (e) { if (!e.target.closest('a,button,summary,details')) { hits.shift(); hits.push([e.clientX / W, 0, 1]); } });
  function go(yy) { hop.trip = null; scrollTo({ top: yy, behavior: 'instant' }); }
  function reach(id) { var s = S[id]; if (!s) return false; go(s.top + (s.pin && s.top ? (s.h - H) * .12 : 0)); return true; }
  $$('a[href^="#"]').forEach(function (a) { a.addEventListener('click', function (e) { if (reach(a.getAttribute('href').slice(1))) e.preventDefault(); }); });
  // An address with a part of the page in it (index.html#tarifs), old names included.
  var OLD = { demo: 'essai', personnalite: 'style', preparation: 'depart', offres: 'tarifs' };
  function fromAddress() {
    var id = location.hash.slice(1); id = OLD[id] || id;
    if (id === 'comparatif') { var d = $('#comparatif'); d.open = true; layout(); go(d._top - H * .16); return true; }
    return reach(id);
  }
  addEventListener('hashchange', fromAddress);
  // The questions are folded again when the visitor comes back.
  function fold() { $$('#questions details').forEach(function (d) { d.open = false; }); }
  document.addEventListener('visibilitychange', function () { if (document.hidden) fold(); }); addEventListener('pagehide', fold);
  dl.tones.forEach(function (b, i) { b.addEventListener('click', function () { go(S.style.top + (S.style.h - H) * [.2, .52, .85][i]); }); });
  $$('[data-play]').forEach(function (b) { b.addEventListener('click', function () {
    var far = !b.classList.contains('pick'); if (far) go(S.essai.top + (S.essai.h - H) * .3); talk.back.hidden = false; talk.turn(false); talk.start(b.dataset.play, far ? null : b);
  }); });
  pd.pads.forEach(function (b, i) { b.addEventListener('click', function () { go(S.depart.top + (S.depart.h - H) * ((i + .7) / 6 * .84 + .10)); }); });
  // The page is moved by hand: bring what the keyboard reaches into view.
  world.addEventListener('focusin', function (e) {
    if (!e.target.matches(':focus-visible')) return;
    var r = e.target.getBoundingClientRect(); if (r.top > 80 && r.bottom < H - 20) return;
    var id = (e.target.closest('section') || { id: 'accueil' }).id, s = S[id]; go(s.pin ? s.top + (s.h - H) * (id === 'fin' ? 1 : id === 'accueil' ? 0 : id === 'essai' ? .3 : .6) : y + r.top - H * .4);
  });
  // A phone being turned changes size in several steps, and the browser moves the page
  // meanwhile: come back to the same place at each step, and once more when it is over.
  addEventListener('resize', function () {
    if (pocket && pageWidth() !== W) { kept = kept || HOP.spot(S, target, H); clearTimeout(settle); settle = setTimeout(function () { if (kept) layout(true); kept = null; }, 400); }
    layout();
  });
  if (LYING.addEventListener) LYING.addEventListener('change', function () { layout(true); });
  $$('details').forEach(function (d) { d.addEventListener('toggle', function () { layout(); }); });

  layout(true);
  if (!film && location.hash && !scrollY) fromAddress();
  y = target = film ? 0 : scrollY; lastY = y;
  if (scene) { var first = strings(); first.A = first.B = 1; scene.draw(first, [], []); }
  if (film) {
    window.__ready = true; window.__hop = hop;
    window.__info = function () { return { H: H, max: world.offsetHeight - H, tops: Object.keys(S).reduce(function (o, k) { o[k] = [S[k].top, S[k].h]; return o; }, {}) }; };
    window.__step = function (yy, dt, mx, my) { if (yy !== null) target = yy; if (mx !== undefined) mouse = [mx, my]; step(dt); };
    step(0);
  } else {
    var last = performance.now(), n = 0, sum = 0, before = 0, done = false;
    (function loop(now) {
      var dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
      if (!document.hidden) {
        // A machine that cannot keep up gets a slightly softer picture instead of a
        // jerky one. If that changes nothing (a phone saving its battery is held at
        // 30 pictures a second), the sharp picture comes back for good.
        if (!done) {
          n++; sum += dt;
          if (n === 50) {
            var mean = sum / n; n = 0; sum = 0;
            if (before && mean > before * .88) { sharp /= .78; done = true; layout(); }
            else if (mean > .024 && sharp > .5) { before = mean; sharp *= .78; layout(); }
            else before = 0;
          }
        }
        step(dt);
      }
      requestAnimationFrame(loop);
    })(last);
  }
})();
