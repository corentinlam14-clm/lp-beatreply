// The two sliders beside the dial: emojis and length change the sample answer.
// Prepared sentences, same setting names as the « Assistant IA » page of the app.
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BeatTune = api;
})(typeof self !== 'undefined' ? self : this, function () {
  var EMOJIS = ['Aucun', 'Modéré', 'Élevé'], LENGTHS = ['Courtes', 'Équilibrées', 'Détaillées'];
  // By tone: the price, more words, the question; then the emojis.
  var SAY = [
    ['Yes, c’est 70\u00a0€ la WAV\u00a0!', 'Dis\u2011moi le style que tu cherches et je te guide.', 'Je t’envoie le lien de ma boutique\u00a0?', ['🔥', '🙌']],
    ['La licence WAV est à 70\u00a0€.', 'Si tu cherches un style en particulier, dis\u2011le\u2011moi et je te guide.', 'Tu veux le lien de ma boutique pour écouter les prods\u00a0?', ['🙌', '🔥']],
    ['Bonjour, la licence WAV est proposée à 70\u00a0€.', 'Si vous recherchez un style en particulier, je peux vous orienter.', 'Souhaitez\u2011vous le lien de ma boutique pour écouter les prods\u00a0?', ['🙂', '✨']]
  ];
  function reply(tone, emoji, length) {
    var s = SAY[tone], text = s[0] + (emoji === 2 ? '\u00a0' + s[3][0] : '');
    if (length === 2) text += ' ' + s[1];
    if (length > 0) text += ' ' + s[2];
    return text + (emoji ? '\u00a0' + s[3][emoji - 1] : '');
  }
  // Sliders and answers stay together; done() is called when the text changed.
  function init(doc, done) {
    var emoji = doc.getElementById('t-emoji'), length = doc.getElementById('t-length'), lines = doc.querySelectorAll('#answers p');
    function write(e, l) { Array.prototype.forEach.call(lines, function (p, i) { p.textContent = reply(i, e, l); }); }
    function paint() {
      [[emoji, EMOJIS], [length, LENGTHS]].forEach(function (x) {
        var v = +x[0].value; x[0].style.setProperty('--at', v / 2); x[0].setAttribute('aria-valuetext', x[1][v]);
        doc.getElementById(x[0].id + '-v').textContent = x[1][v];
      });
      write(+emoji.value, +length.value);
    }
    [emoji, length].forEach(function (el) { el.addEventListener('input', function () { paint(); done(); }); });
    paint();
    // The longest answer keeps its room, so nothing moves under the finger.
    return { reserve: function (box) { box.style.minHeight = ''; write(2, 2); var h = box.offsetHeight; paint(); box.style.minHeight = h + 'px'; } };
  }
  return { reply: reply, init: init, EMOJIS: EMOJIS, LENGTHS: LENGTHS };
});
