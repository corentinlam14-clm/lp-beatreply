/* What the demonstration knows. Same prices, prods and links as the live
   landing page; the prods are invented. Nothing typed here leaves the page. */
window.BeatTalk = (function () {
  'use strict';
  var LINK = 'beatstars.com/ton‑nom';
  var N = {
    prix: { me: 'Salut\u00a0! Combien pour une WAV\u00a0?', bot: 'La licence WAV est à 70\u00a0€. Tu veux le lien de ma boutique pour écouter les prods\u00a0?', why: 'Il a lu tes tarifs.', next: ['lien', 'stems', 'exclu'] },
    mp3: { me: 'Et en MP3\u00a0?', bot: 'La licence MP3 est à 40\u00a0€. Tu veux le lien de ma boutique\u00a0?', why: 'Il a lu tes tarifs.', next: ['lien', 'exclu'] },
    stems: { me: 'Et avec les stems\u00a0?', bot: 'Avec les stems, c’est 150\u00a0€. Tu veux le lien de ma boutique\u00a0?', why: 'Il a lu tes tarifs.', next: ['lien', 'exclu'] },
    lien: { me: 'Oui, envoie\u00a0!', bot: 'Toutes mes prods sont sur ma boutique\u00a0:\n' + LINK, why: 'L’achat se fait sur ta boutique, comme aujourd’hui.', next: ['recherche', 'exclu'] },
    catalogue: { me: 'Yo\u00a0! Tu peux m’envoyer ton catalogue\u00a0?', bot: 'Bien sûr\u00a0! Toutes mes prods sont sur ma boutique\u00a0:\n' + LINK + '\nSi tu cherches un style en particulier, dis‑moi et je te guide.', why: 'Il partage ton lien, puis aide à choisir.', next: ['recherche', 'ecoute', 'prix'] },
    recherche: { me: 'Je cherche une prod West Coast.', bot: 'Avec plaisir\u00a0! Tu cherches quelque chose de chill ou plutôt énergique\u00a0?', why: 'Il précise la demande avant de proposer.', next: ['chill', 'fort'] },
    chill: { me: 'Plutôt chill.', bot: 'Alors écoute Palm Shade, 96\u00a0BPM en F\u00a0Minor\u00a0:\n' + LINK + '/palm‑shade', why: 'Prod choisie dans ton catalogue : Palm Shade, West Coast, chill.', next: ['prix', 'exclu'] },
    fort: { me: 'Énergique\u00a0!', bot: 'Alors écoute Boulevard, 102\u00a0BPM en D\u00a0Minor\u00a0:\n' + LINK + '/boulevard', why: 'Prod choisie dans ton catalogue : Boulevard, West Coast, énergique.', next: ['prix', 'exclu'] },
    ecoute: { me: 'Salut\u00a0! T’aurais de la trap à me faire écouter\u00a0?', bot: 'Grave\u00a0! J’ai de la trap avec Midnight Soul, 140\u00a0BPM en C\u00a0Minor\u00a0:\n' + LINK + '/midnight‑soul', why: 'Prod choisie dans ton catalogue : Midnight Soul, trap.', next: ['prix', 'exclu'] },
    reel: { me: 'J’adore la prod de ce reel\u00a0! Je peux l’écouter\u00a0?', bot: 'Merci\u00a0! C’est Velvet Night, 92\u00a0BPM en A\u00a0Minor\u00a0:\n' + LINK + '/velvet‑night', why: 'Avec Premium, il reconnaît la prod du reel partagé.', next: ['prix', 'exclu'] },
    exclu: { me: 'Je voudrais négocier une exclusivité.', bot: 'Bien sûr. Je laisse le beatmaker reprendre la conversation pour en discuter avec toi.', why: 'Il s’arrête là et te prévient. Réponds maintenant comme le beatmaker.', stop: true, next: [] },
    salut: { me: 'Salut\u00a0!', bot: 'Salut\u00a0! Tu cherches une prod en particulier\u00a0?', why: 'Il ouvre la discussion.', next: ['recherche', 'ecoute', 'prix'] },
    style: { me: '', bot: 'Avec plaisir\u00a0! Tu cherches quelque chose de chill ou plutôt énergique\u00a0?', why: 'Il précise la demande avant de proposer.', next: ['chill', 'fort'] }
  };
  // Order matters: a buyer who names a price while asking for exclusive rights negotiates.
  var RULES = [
    [/n[ée]goci|exclu|remise|r[ée]duc|moins cher/, 'exclu'], [/stem|piste/, 'stems'], [/mp3/, 'mp3'], [/prix|combien|tarif|co[ûu]te|wav|licen[cs]e|€|euro/, 'prix'],
    [/reel|r[ée]el\b|vid[ée]o|\bpost\b|story/, 'reel'], [/catalogue|boutique|\blien\b|\bsite\b/, 'catalogue'], [/chill|calme|doux|pos[ée]/, 'chill'], [/[ée]nerg|bounce|v[ée]n[èe]re|\bfort/, 'fort'],
    [/trap/, 'ecoute'], [/west\u00a0?coast/, 'recherche'], [/prod|beat|instru|style|cherche|[ée]cout|drill|r\u00a0?& ?b|rnb|boom\u00a0?bap|afro|loop/, 'style'],
    [/^(oui|ouais|ok|vas[- ]y|grave|yes|envoie)\b/, 'lien'], [/salut|yo\b|hey|hello|bonjour|bonsoir|wesh|cc\b|coucou|[çc]a va/, 'salut']
  ];
  function read(text) {
    var s = text.toLowerCase();
    for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(s)) return RULES[i][1];
    return null;
  }
  return { nodes: N, read: read, links: /(beatstars\.com\/\S+)/, lost: 'Cette démonstration connaît les prix, le catalogue, les styles et les exclusivités. Essaie l’un d’eux.' };
})();
