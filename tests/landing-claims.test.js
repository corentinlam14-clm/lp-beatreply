// The landing must not promise what the app does not do (Corentin, 2026-12-13).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const plain = html.replace(/&nbsp;/g, ' ');

test('no « Prendre la main » button: in the app, answering is what stops the assistant', () => {
  assert.doesNotMatch(html, /Prendre la main/);
});

// Corentin, 2026-12-25: the plans start with what has been seen working; the
// rest is tested first, then added. To come back here, each needs its proof:
// - replies that follow the buyer's way of writing: measured, no visible difference;
// - relances: switched off in the app.
test('the plans promise only what has been seen working', () => {
  for (const promise of [
    /écrit comme l’acheteur|façon d’écrire/i,
    /s’adapte à chaque acheteur|calées sur l’acheteur/i,
    /Plus poussé/i,
    /relance/i,
    /Bientôt<\/span>/,
  ]) {
    assert.doesNotMatch(plain, promise);
  }
});

test('prices and monthly limits decided on 24 Dec 2026, the same on the cards and in the table', () => {
  assert.doesNotMatch(plain, /illimitée/i);
  assert.doesNotMatch(plain, /19,99|29,99/);
  const card = (name) => plain.split(`<h3>${name}</h3>`)[1].split('</article>')[0];
  assert.match(card('Essai gratuit'), /14 jours[^]*<li>Jusqu’à 15 conversations<\/li>/);
  assert.match(card('Standard'), /9,99 €[^]*<li>Jusqu’à 30 conversations par mois<\/li>/);
  assert.match(card('Premium'), /14,99 €[^]*<li>Jusqu’à 60 conversations par mois<\/li>/);
  assert.match(plain, /Conversations gérées par l’assistant<\/td><td role="cell">15 au total<\/td><td role="cell">30 par mois<\/td><td role="cell">60 par mois<\/td>/);
});

test('the cards and the table show the same prices', () => {
  const cards = [...plain.matchAll(/<p class="price">([\d,]+) € <small>par mois/g)].map((m) => m[1]);
  const table = [...plain.matchAll(/>([\d,]+) €\/mois</g)].map((m) => m[1]);
  assert.equal(cards.length, 2);
  assert.deepEqual(table, cards);
});

test('the page can be found, and every file and page it points to exists', () => {
  assert.doesNotMatch(html, /noindex/);
  const links = [...html.matchAll(/(?:href|src)="([^"#:]+)(?:#[^"]*)?"/g)].map((m) => m[1].split('?')[0]);
  for (const page of ['contact.html', 'cgu.html', 'mentions-legales.html', 'politique-de-confidentialite.html']) {
    assert.ok(links.includes(page), page);
  }
  for (const link of links) assert.ok(fs.existsSync(path.join(root, link)), link);
});

test('links from the other pages land on a part that exists', () => {
  for (const page of ['contact.html', 'tarifs.html']) {
    const text = fs.readFileSync(path.join(root, page), 'utf8');
    for (const [, id] of text.matchAll(/index\.html#([a-z]+)/g)) {
      assert.match(html, new RegExp(`id="${id}"`), `${page} #${id}`);
    }
  }
});

test('step 4 shows prods with their key and tempo, the same as in the demo', () => {
  const talk = fs.readFileSync(path.join(root, 'assets/liquide/talk.js'), 'utf8').replace(/\\u00a0/g, ' ');
  const rows = [...plain.matchAll(/<em>([^<]+)<b>([A-G]#?) Min - (\d+) BPM<\/b><\/em>/g)];
  assert.equal(rows.length, 2);
  for (const [, title, key, bpm] of rows) assert.match(talk, new RegExp(`${title}[^']*${bpm} BPM en ${key} Minor`));
});

test('demo: one prod comes with its own link, the whole catalogue with the shop link', () => {
  const window = {};
  new Function('window', fs.readFileSync(path.join(root, 'assets/liquide/talk.js'), 'utf8'))(window);
  const { nodes, links } = window.BeatTalk;
  const shown = (id) => nodes[id].bot.split(links).filter((part) => part.startsWith('beatstars')).map((l) => l.replace(/\u2011/g, '-'));
  assert.deepEqual(shown('chill'), ['beatstars.com/ton-nom/palm-shade']);
  assert.deepEqual(shown('fort'), ['beatstars.com/ton-nom/boulevard']);
  assert.deepEqual(shown('ecoute'), ['beatstars.com/ton-nom/midnight-soul']);
  assert.deepEqual(shown('reel'), ['beatstars.com/ton-nom/velvet-night']);
  for (const id of ['lien', 'catalogue']) assert.deepEqual(shown(id), ['beatstars.com/ton-nom'], id);
});

// The legal texts say what the app does (checked against the code on 2026-12-27).
// The dashboard shows the same ones: change and publish both together.
const legal = (page) => fs.readFileSync(path.join(__dirname, '..', page), 'utf8').replace(/<[^>]+>/g, '').replaceAll('&nbsp;', ' ');
test('the legal notice gives the business register and what the service does', () => {
  const text = legal('mentions-legales.html');
  assert.ok(text.includes('Immatriculation : Registre national des entreprises (RNE), numéro 102 683 877'));
  assert.ok(text.includes("BeatReply n'encaisse aucun paiement et n'est pas partie aux ventes"));
});
test('the terms say when the assistant comes back, and that it stays polite', () => {
  const text = legal('cgu.html');
  assert.ok(text.includes('la conversation se rouvre et l\'assistant lui répond'));
  assert.ok(text.includes("L'assistant reste poli, quel que soit le ton choisi."));
  assert.ok(text.includes("si une personne ne répond plus, l'assistant ne lui réécrit pas de lui-même"));
});
test('privacy and deletion cover the politeness check, the browser and the opinions', () => {
  const text = legal('politique-de-confidentialite.html');
  assert.ok(text.includes('vérifie que la réponse reste polie avant son envoi'));
  assert.ok(text.includes('si tu masques la fiche du contact'));
  assert.ok(legal('suppression-donnees.html').includes("carnet d'adresses, liste de proches et avis envoyés"));
});
