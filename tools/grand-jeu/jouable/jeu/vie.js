/* La vie du village. Chacun a ses habitudes selon le moment ; il marche, travaille, s'assoit, parle à voix haute, et répond quand on le touche.
   Les phrases viennent de la branche claude/grand-jeu-vie (tools/grand-jeu/vie/habitants). */
'use strict';
const VIE = {
  isaure: {
    nom: 'Isaure', touche: ['Officiellement, je suis là pour la soupe.', 'Quelqu’un doit surveiller le feu.', 'Tu as faim ? Ce n’est pas une question.', 'Le manteau ? Il est trop grand. Il tient chaud à deux.', 'La route est par là. Elle revient, elle aussi.'],
    matin: [['tisonner', 9, 15, 'siege', ['Celle-là boude.']], ['assis', 6, 10, 'siege', []], ['pencher', 5, 8, [-5.9, 2.4, 45], ['Il en manque un. Non. Je l’ai dans la main.']], ['debout', 5, 9, [-1.3, .4, 20], ['Rien. C’est bon signe, rien.']], ['debout', 5, 8, [-6.5, -.4, 130], []]],
    nuit: [['tisonner', 9, 14, 'siege', ['Celle-là boude.']], ['assis', 8, 14, 'siege', ['La suite ? Elle est restée là-haut.']]],
  },
  tomaz: {
    nom: 'Tomaz', grave: 1, touche: ['Hm. Ça tiendra.', 'Droit, c’est droit. Presque, ce n’est rien.', 'Ne t’appuie pas là-dessus.', 'J’écoute le bois. Il se plaint moins que les gens.', 'Un clou de moins, c’est un clou de gagné.'],
    matin: [['frapper', 8, 14, [4.0, 4.9, 45], []], ['pencher', 6, 9, [6.2, 4.6, 90], ['Du beau travail. Avant.']], ['debout', 5, 8, [2.2, 1.4, 45], ['Presque.']], ['frapper', 7, 12, [10.6, .9, 80], []], ['debout', 4, 7, [9.2, 3.9, 135], ['Toi, tu es la prochaine.']]],
    nuit: [['assis', 9, 16, 'siege2', ['Du frêne. Il parle trop.']], ['debout', 5, 8, [-.4, 1.3, -60], []]],
  },
  odile: {
    nom: 'Odile', touche: ['Une lettre. Elle sent le poisson, elle est pour toi.', 'Quarante et un pas. Hier, elle était plus petite, cette place.', 'Tu veux une pomme ? Elles viennent de loin. Moi aussi.', 'J’ai une adresse mangée par la pluie. « Au bout, à gauche ».'],
    matin: [['debout', 4, 7, [18.4, 1.7, 45], ['« Au bout, à gauche ». Ça me va.']], ['pencher', 5, 7, [-14.0, -1.4, 45], []], ['debout', 5, 8, [-16.4, 5.4, 135], ['L’eau est basse. Ou alors c’est moi qui suis grande.']], ['pencher', 4, 6, [13.2, -2.6, -45], ['Celle-là a marché plus que moi.']], ['debout', 4, 7, [.6, -2.4, 30], []]],
    nuit: [['debout', 6, 12, [-1.4, .5, -100], ['Tout est livré. Sauf la tache.']], ['pencher', 5, 7, [-1.6, .9, -45], []]],
  },
  lison: {
    nom: 'Lison', touche: ['Prends le bout. C’est le meilleur, le bout.', 'Raté, raté… Il est penché, c’est tout.', 'Entre ! Enfin, attends. Ça sèche.', 'Tu maigris. Je ne juge pas. Je note.'],
    matin: [['debout', 5, 8, [7.0, 4.2, 20], ['Il répond. Il est cuit.']], ['pencher', 6, 9, [4.8, 3.4, 45], []], ['debout', 4, 6, [3.9, 2.0, -45], ['Je suis là, je suis là.']], ['pencher', 5, 8, [9.4, 3.9, -30], []]],
    nuit: [['debout', 8, 14, [6.6, 4.2, -30], ['Il reste de la soupe. Il en reste toujours.']]],
  },
  sacha: {
    nom: 'Sacha', touche: ['Regarde ! Non. Raté. Attends.', 'Je suis monté tout en haut. Presque.', 'Tu cours vite ? Moi oui. Enfin, sur du plat.'],
    matin: [['pencher', 4, 6, [-9.4, -2.6, 60], ['Elle a bougé. Je crois.']], ['debout', 3, 5, [1.4, -3.6, 45], []], ['debout', 3, 5, [14.6, -1.8, 135], ['D’ici, on voit tout. Sauf derrière.']], ['pencher', 4, 6, [-2.4, -4.2, -45], []]],
    nuit: [['assis', 8, 14, [-1.2, .2, -60], ['Pas fatigué.']]],
  },
  joren: {
    nom: 'Joren', grave: 1, touche: ['Hm.', 'L’eau est bonne. Elle est froide, donc elle est bonne.', 'Je porte. C’est ce que je fais.'],
    matin: [['sonner', 7, 10, [1.5, 2.5, 90], []], ['pencher', 5, 8, [-6.8, 1.9, 140], []], ['debout', 5, 8, [3.0, -.2, 45], ['Hm.']], ['debout', 5, 8, [16.4, 4.0, 135], []]],
    nuit: [['debout', 8, 14, [-.9, 2.9, -80], []]],
  },
};
const SIEGES = { siege: [-4.95, 2.22, 45], siege2: [-1.95, 2.42, -45] };
/* quand deux personnes se croisent */
const CROISEES = [['tomaz', 'joren', 'Prêt ?', 'Hm.'], ['tomaz', 'sacha', 'Elle est de travers.', 'Oui ! Merci !'], ['isaure', 'joren', 'Il manque de l’eau.', 'Elle est derrière toi.'], ['isaure', 'lison', 'Ça va très bien sans.', 'Goûte. Voilà. Tu vois.'],
  ['isaure', 'odile', 'Alors ?', 'Deux ponts, un âne, pas de pluie.'], ['odile', 'tomaz', 'C’est un nom ou une tache ?', 'Une tache.'], ['lison', 'sacha', 'Tu as mangé ?', 'Deux fois !']];

const Vie = {
  /* une journée sans fin : on recommence tant que personne n'a besoin de cette personne */
  async mener(p) {
    if (p.vit_) return; p.vit_ = true;
    const J = VIE[p.id]; let n = 0;
    while (p.vit_) {
      const L = J[monde.moment === 'nuit' ? 'nuit' : 'matin'];
      const [cy, a, b, ou, mots] = n === 0 && p.debut ? p.debut : L[(n + (p.dephase || 0)) % L.length]; n++;
      const [x, y, cap] = typeof ou === 'string' ? SIEGES[ou] : ou;
      await Vie.libre(p);
      const ok = await p.aller(x, y); if (!p.vit_) break;
      if (!ok) { await Vie.libre(p); continue; }
      p.vise = cap; p.geste(p.at.cycles[cy] ? cy : 'debout');
      const fin = monde.t + alea(a, b);
      if (mots.length && Math.random() < .55 && !parole) murmurer(p, un(mots));
      await Vie.jusque(() => !p.vit_ || p.occupe || monde.t > fin);
      if (Math.random() < .5) Vie.croiser(p);
    }
  },
  arreter(p) { p.vit_ = false; p.stop(); },
  tout(oui) { for (const p of monde.gens) if (VIE[p.id]) oui ? Vie.mener(p) : Vie.arreter(p); },
  jusque: (f) => new Promise((ok) => { const e = { f, ok }; monde.attentes.add(e); }),
  libre: (p) => (p.occupe ? Vie.jusque(() => !p.occupe) : Promise.resolve()),
  croiser(p) {
    if (monde.mode !== 'libre') return;
    for (const [a, b, m1, m2] of CROISEES) {
      if (p.id !== a && p.id !== b) continue;
      const A = monde.qui(a), B = monde.qui(b); if (!A || !B || A.occupe || B.occupe || A.mot || B.mot || Math.hypot(A.x - B.x, A.y - B.y) > 4.5 || (A.cr && A.cr > monde.t)) continue;
      A.cr = monde.t + 60; A.regarder(B.x, B.y); B.regarder(A.x, A.y); murmurer(A, m1, 2.6); glisser(1.7, () => {}).then(() => B.visible && murmurer(B, m2, 2.6)); return;
    }
  },
  /* on touche quelqu'un : il s'arrête, se tourne, répond */
  async toucher(p) {
    const j = monde.joueur, J = VIE[p.id]; if (!J) return;
    p.clair = 1; p.occupe = true; Son.toucher();
    const assis = p.cycle === 'assis' || p.cycle === 'tisonner';
    if (!assis) p.stop();
    p.regarder(j.x, j.y); j.regarder(p.x, p.y);
    const jeton = (monde.jeton = {});
    if (Math.hypot(p.x - j.x, p.y - j.y) > 2.3 || Math.abs(p.x - j.x) < .85) { const s = Math.sign(j.x - p.x) || 1; const ok = await j.aller(p.x + s * 1.15, p.y - .35); if (!ok || jeton !== monde.jeton) { p.occupe = false; return; } }
    j.regarder(p.x, p.y); if (!assis) p.regarder(j.x, j.y);
    const vu = monde.etat.vu; const f = Histoire.parle && Histoire.parle(p);
    if (assis && p.at.cycles.lever) { p.geste('lever', p.cycle); }
    if (f) await f(); else { const i = vu[p.id] = ((vu[p.id] ?? -1) + 1) % J.touche.length; await dire(p, J.touche[i]); }
    p.occupe = false; garder();
  },
};
monde.qui = (id) => monde.gens.find((p) => p.id === id && p.visible);
