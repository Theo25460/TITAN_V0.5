/* La suite de l'histoire : bâtir, sortir du village, la nuit du Grand Héron, le lendemain. Les prix et les gains viennent de l'économie du jeu. */
'use strict';
const GAINS = [160, 40, 40, 20, 20];                          // une journée d'activité, du premier jour au cinquième
const OUVRAGES = {
  auberge: { nom: 'L’auberge', prix: 130, x: 7.4, y: 5.4, l: 7.2, h: 6.0, acces: [6.4, 4.2], haut: [7.4, 5.4, 5.6], frappe: [[5.0, 4.5, 135], [9.6, 4.2, -135]], toit: [6.5, 4.5, .85, 1], voir: { x: 7.0, zoom: 1.0, y: .02 }, onde: 7 },
  tour: { nom: 'La tour de guet', prix: 70, x: 16.6, y: 5.6, l: 4.6, h: 7.2, acces: [15.0, 4.0], haut: [16.6, 5.6, 6.6], frappe: [[14.6, 4.6, 135], [18.3, 4.2, -135]], toit: [16.5, 6.7, .55, 1], voir: { x: 15.4, zoom: .98, y: .06 }, onde: 5 },
};
const REPARER = 50;
const Etat = () => monde.etat;
const abri = () => (Etat().bati.auberge ? 'auberge' : 'tour');
const enseignes = [];
/* une réplique posée dans le décor : on la touche là où ça se passe */
function enseigne(texte, x, y, z, f) { const b = document.createElement('button'); b.type = 'button'; b.className = 'enseigne'; b.textContent = texte; b.addEventListener('click', f); $('#monde2d').append(b); enseignes.push({ b, x, y, z }); }
function ranger() { for (const e of enseignes.splice(0)) e.b.remove(); }
function suivreEnseignes() { for (const e of enseignes) { const [x, y] = Rendu.versEcran(e.x, e.y, e.z); placer(e.b, x, y, e.b.offsetWidth, e.b.offsetHeight, 10); } }
const jusque = (f) => Vie.jusque(f);
const noir = (a, d = .6) => glisser(d, (q) => { const v = Rendu.etat.voile, s = v[3]; Rendu.etat.voile = [.012, .016, .024, s + (a - s) * q]; });
function cible(o) { monde.cibles = monde.cibles.filter((c) => c.id !== o.id); if (o.toucher) monde.cibles.push({ actif: () => true, ...o }); }
const ote = (id) => { monde.cibles = monde.cibles.filter((c) => c.id !== id); };
/* le joueur n'est ni sur un chantier ni devant un prix : l'histoire peut reprendre la parole */
const calme = () => jusque(() => !monde.chantier && !monde.songe && monde.mode === 'libre');
const apres = (s, f) => glisser(s, () => {}).then(f);
const dansVillage = () => monde.scene.nom === 'village';

/* ============ les pièces : l'activité du jour, simulée ============ */
function proposerBouger(s = 0, prix) { attendre(s).then(() => { if (!prix || (monde.prix && Etat().pieces < prix)) $('#bouge').hidden = false; }); }
$('#bouge').addEventListener('click', async () => {
  const b = $('#bouge'), r = b.getBoundingClientRect(), E = Etat(); b.hidden = true;
  const n = GAINS[Math.min(E.actifs, GAINS.length - 1)]; E.actifs++;
  Son.joie(); monde.joueur.clair = 1;
  await verser(n, [r.left + r.width / 2, r.top + 10]);
  if (monde.prix) etiquette(monde.prix);
  if (monde.bouge) { const f = monde.bouge; monde.bouge = null; f(); }
});

/* ============ 3. bâtir ============ */
function songer(n) {
  const O = OUVRAGES[n], s = monde.scene, k = `${n}-1`; if (monde.songe && monde.songe.id === n) return;
  fermerSonge();
  s.montre[k] = true; s.bati[k] = 1; s.alpha[k] = 0; s.songe[k] = 1;
  const j = {}; O.j = j; Son.toucher();
  camera({ x: O.voir.x, zoom: O.voir.zoom, y: O.voir.y }, 1.1);
  s.charger(monde.moment, [k]).then(() => glisser(.8, (q) => { if (O.j === j) s.alpha[k] = .9 * q; }));
  monde.songe = { id: n, fermer() { O.j = null; etiquette(null); const a = s.alpha[k]; glisser(.4, (q) => { if (!O.j) s.alpha[k] = a * (1 - q); }).then(() => { if (!O.j) { s.montre[k] = false; s.songe[k] = 0; s.alpha[k] = 1; } }); if (monde.mode === 'libre') camera({ suivre: monde.joueur, zoom: monde.plan, y: 0 }, 1); } };
  etiquette({ nom: O.nom, prix: O.prix, x: O.haut[0], y: O.haut[1], z: O.haut[2], payer: () => batirOuvrage(n), manque: () => { murmurer(monde.qui('isaure') || monde.joueur, 'Les pièces viennent de tes pas.', 3); proposerBouger(0, O.prix); } });
  if (Etat().pieces < O.prix) proposerBouger(.9, O.prix);
}
async function batirOuvrage(n) {
  if (monde.chantier) return; monde.chantier = n;
  try { await construire(n); } finally { monde.chantier = null; if (Etat().etape !== 'village') Histoire.libre(); }   // au premier chantier, la scène des arrivées prend la suite
}
async function construire(n) {
  const O = OUVRAGES[n], s = monde.scene, k = `${n}-1`, E = Etat(), j = monde.joueur;
  monde.songe = null; O.j = {}; etiquette(null); guider(null); $('#bouge').hidden = true; monde.mode = 'scene';
  const [bx, by] = Rendu.versEcran(O.haut[0], O.haut[1], O.haut[2] * .45);
  await verser(-O.prix, null, [bx, by]);
  E.bati[n] = 1; garder(); E.bati[n] = 0;                       // si l'on quitte pendant le chantier, il est fini au retour
  await s.charger(monde.moment, [k, `${n}-chantier`, `ombre-${n}-1`]);
  const ouvriers = ['tomaz', 'odile'].map((q) => monde.qui(q)).filter(Boolean);
  ouvriers.forEach((p, i) => { Vie.arreter(p); const [x, y, c] = O.frappe[i]; p.aller(x, y, { allure: p.at.cycles.courir ? 'courir' : 'marcher' }).then((ok) => { if (ok) { p.vise = c; p.geste(p.at.cycles.frapper ? 'frapper' : 'pencher'); } }); });
  j.aller(O.acces[0], O.acces[1] - .8).then((ok) => { if (ok) j.regarder(O.x, O.y + 2); });
  camera({ x: O.voir.x, zoom: O.voir.zoom * 1.05, y: O.voir.y }, 1.2);
  s.songe[k] = 0; s.bati[k] = 0; s.alpha[k] = 1; s.montre[k] = true;
  const c = `${n}-chantier`; s.montre[c] = true; s.bati[c] = 0; await glisser(1.5, (q) => { s.bati[c] = q; if (Math.random() < .3) poussiere(O.x + alea(-O.l / 2, O.l / 2), O.y - .6, .1, 1, .3); }); s.bati[c] = 1;
  /* le chantier avance seul ; chaque coup de marteau du joueur l'aide */
  let q = 0, aide = 0;
  monde.mode = 'geste'; monde.geste = { debut() { if (parole) finirParole(); aide = Math.min(.3, aide + .085); if (!j.chemin.length) { j.geste('frapper', 'debout'); j.phase = .55; j.regarder(O.x, O.y + 2); } poussiere(O.x + alea(-O.l / 3, O.l / 3), O.y - .4, alea(.5, 3), 5, .4); etincelles(j.x + .4, j.y, 1, 3, .6); }, fin() {} };
  guider({ x: O.x - O.l * .15, y: O.y - .4, z: 1.2 }, true); apres(2.6, () => guider(null));
  const T = monde.qui('tomaz'); if (T) apres(1.4, () => murmurer(T, un(['Droit, c’est droit.', 'Tiens. Tape là.']), 2.4));
  await new Promise((ok) => { monde.surImage = (dt) => {
    const d = dt * (.055 + aide); aide = Math.max(0, aide - dt * .22); q = Math.min(1, q + d);
    s.bati[k] = q; s.alpha[`${n}-0`] = 1 - doux(borne((q - .35) / .4, 0, 1)); s.montre[`ombre-${n}-1`] = true; s.alpha[`ombre-${n}-1`] = q;
    if (Math.random() < dt * 6) poussiere(O.x + alea(-O.l / 2, O.l / 2), O.y - .5, q * O.h * .8, 1, .4);
    if (q >= 1) { monde.surImage = null; ok(); }
  }; });
  monde.mode = 'scene'; monde.geste = null; guider(null);
  await glisser(1.1, (a) => { s.bati[c] = 1 - a; }); s.montre[c] = false;
  E.bati[n] = 1; s.reposer(); garder(); if (monde.jeuxFumee) monde.jeuxFumee();
  Son.joie(); Rendu.vue.secousse = .3; poussiere(O.x, O.y - .8, .2, 40, O.l * .5);
  const R = Rendu.etat, w = O.onde; glisser(1.6, (a) => { R.onde = [O.x, O.y + 2, a * w * 2, .55 * (1 - a)]; }, sort).then(() => { R.onde = [0, 0, 0, 0]; });
  await attendre(1);
  for (const p of ouvriers) { p.geste('debout'); p.regarder(j.x, j.y); }
  if (T) await dire(T, un(['Il passera l’hiver. Le suivant aussi.', 'Ça se tient. Moi aussi, presque.']));
  ouvriers.forEach((p) => { if (p.id === 'odile' && E.etape === 'sentier') p.aller(18.4, 1.3); else Vie.mener(p); });
}

/* deux personnes de plus : le village attire parce qu'il a un toit */
async function arrivees() {
  const [L, S] = await Promise.all([venir('lison', 23.4, .2), venir('sacha', 24.6, -.6)]);
  await Histoire.scene(async () => {
    $('#jeu').classList.add('film');
    camera({ x: 16, zoom: 1.12, y: 0 }, 1.6);
    S.pressee = 1.1; S.aller(12.2, -1.0, { allure: 'courir' }); L.aller(14.6, .2, { allure: 'marcher' });
    await attendre(1.6); camera({ suivre: S, zoom: 1.2 }, 1);
    await dire(S, abri() === 'auberge' ? 'Un toit ! Un vrai toit !' : 'Je monte ! Je monte tout en haut !', { muet: 1 });
    camera({ suivre: L, zoom: 1.2 }, 1);
    await dire(L, abri() === 'auberge' ? 'Et une cheminée. Poussez-vous, je fais du pain.' : 'On l’a vue de la route, votre tour.', { muet: 1 });
  }, () => { L.stop(); S.stop(); L.x = 11.6; L.y = .6; S.x = 9.8; S.y = -1.2; S.pressee = 1; });
  Etat().gens = [...new Set([...Etat().gens, 'lison', 'sacha'])]; garder();
}

/* ============ 4. hors du village ============ */
const VALLEE = {
  bornes: [-21.5, -7.6, 20.5, 8.6], lim: 19.6, vides: {}, foyer: false, fondX: -9, courant: 1, basMin: -.62,
  objets: { sol: { y: 99, vent: .5 }, bouleau: { y: 7.4, vent: 1 }, frene: { y: 9.8, vent: 1 }, saule: { y: 8.2, vent: 1 }, barque: { y: 6.2 }, 'cairn-0': { y: 3.0 }, 'cairn-1': { y: 2.9, z0: 0, z1: 2.0 }, avant: { y: -9.2, vent: 1.4 } },
  obstacles: () => [{ x: -7.6, y: 3.4, r: 1.0 }, { x: 14.4, y: 6.6, u0: -2.4, u1: 2.4, v0: -1.1, v1: 1.1 }, { x: 11.3, y: 5.2, r: .3 }, { x: -3.2, y: 5.6, r: .9 }, { x: 7.6, y: 3.9, r: .7 }, { x: -11.8, y: 5.4, r: .7 }, { x: 17.8, y: 4.6, r: .8 }, { x: -15.2, y: 7.4, r: .6 }],
  reposer() { for (const n in this.couches) this.montre[n] = true; this.montre['cairn-1'] = (this.bati['cairn-1'] ?? 0) > 0; this.grille(); },
  utiles() { return Object.keys(this.couches); },
};
async function changerDeScene(s, moment) {
  await s.charger(moment, s.utiles());
  const R = Rendu.etat; if (monde.scene !== s) monde.scene.oublier(monde.moment);
  monde.grains = []; monde.cibles = []; monde.guide = null; guider(null); etiquette(null); for (const p of monde.gens) if (p.mot) { p.mot.el.remove(); p.mot = null; }
  monde.scene = s; s.reposer(); R.a = R.b = moment; R.mix = 0; monde.moment = moment; melerLumiere(moment, moment, 0);
  s.calme = monde.calme;
}
async function vallee() {
  const E = Etat(), R = Rendu.etat, j = monde.joueur, O = await venir('odile', monde.qui('odile').x, monde.qui('odile').y);
  const village = monde.village = monde.scene;
  Vie.tout(false);
  const val = monde.val = monde.val || Object.assign(new Scene('vallee', VALLEE), {});
  const pret = val.H ? Promise.resolve() : val.preparer(), J_ = venir('joren', 16.6, 3.4).then((p) => { p.visible = false; return p; });
  await noir(1, .7); await pret; const Jo = await J_;
  monde.dehors = monde.gens; for (const p of monde.gens) { p.stop(); if (p.mot) { p.mot.el.remove(); p.mot = null; } }
  await changerDeScene(val, 'jour'); monde.gens = [j, O, Jo]; Jo.visible = true; Jo.occupe = O.occupe = false;
  Son.ambiance('feu', 0); Son.ambiance('aube', .4);
  /* le monde est gris devant, et reprend ses couleurs derrière celui qui marche */
  const voile_ = { x: -34, y: 1, r: 17, f: 2 }; let loin = -19; R.gris = 1; R.couleurs = [voile_]; R.grisCiel = .35;
  const passage_ = (dt) => { loin = Math.max(loin, j.x); const but = loin + 34 + 2.6; voile_.r += (but - voile_.r) * Math.min(1, dt * 2.2); R.grisCiel = .35 * borne(1 - (loin + 19) / 30, 0, 1); if (Math.abs(voile_.r - but) > .3 && Math.random() < dt * 14) grain({ x: voile_.x + voile_.r + alea(-.6, .3), y: alea(-5, 6), z: alea(.1, 1.2), vz: alea(.1, .5), duree: 1.6, r: .02, a: .8, c: [1, .86, .5], plus: 1 }); };
  j.x = -19; j.y = 0; O.x = -20.4; O.y = -.5; Jo.x = 16.4; Jo.y = 3.6; Jo.cap = -45; Jo.geste('assis');
  if (!Jo.at.cycles.assis) Jo.geste('debout');
  monde.cam.suivre = null; monde.cam.x = -16.4; monde.cam.zoom = 1.1; monde.cam.y = .04;
  monde.surImage = passage_;
  noir(0, .9); j.aller(-16.8, .1); O.aller(-18.2, -.6);
  await dire(O, 'Il est tout gris, ce chemin.', { muet: 1 });
  Histoire.libre(); guider({ x: -13.4, y: -.4 });
  /* Odile suit ; passé le cairn, elle ouvre la marche et attend */
  let devant = false;
  const suivre = (dt) => {
    passage_(dt); if (O.occupe || monde.mode !== 'libre') return;
    if (devant) { const but = Math.min(Math.max(j.x + 1.9, -6.5), 9.6); if (but - O.x > .8) O.aller(but, -.1, { allure: O.at.cycles.courir && but - O.x > 4 ? 'courir' : 'marcher' }).then((ok) => { if (ok && devant) O.regarder(j.x, j.y); }); return; }
    if (!O.chemin.length && Math.hypot(O.x - j.x, O.y - j.y) > 2.7) O.aller(j.x - 1.5, j.y - .5, { allure: Math.abs(O.x - j.x) > 5 && O.at.cycles.courir ? 'courir' : 'marcher' }); else if (O.chemin.length && O.allure === 'marcher') O.pressee = Math.abs(O.x - j.x) > 4 ? 1.7 : 1;
  };
  monde.surImage = suivre;
  await jusque(() => j.x > -14.6); guider(null);
  murmurer(O, 'Oh. Ça revient. Derrière toi.', 3);
  const mener_ = () => { if (devant || j.x > 7.5) return; devant = true; O.pressee = 1.15; murmurer(O, 'Viens. J’entends de l’eau.', 3); monde.but = { get x() { return Math.min(j.x + 2, 8.4); }, y: -1.5, fin: { x: 8.4, y: .3 } }; monde.butT = 3; monde.butD = 0; };   // le chemin se montre deux secondes après Odile
  jusque(() => j.x > -4 || monde.scene !== val).then(() => { if (monde.scene === val && !pris) mener_(); });
  /* le cairn : relever ce qui montrait le chemin */
  let n = 0, pris = false;
  cible({ id: 'cairn', nom: 'Relever les pierres', x: -7.6, y: 2.8, l: 2.2, h: 1.5, async toucher() {
    if (pris) return; if (Math.hypot(j.x + 8.5, j.y - 2.3) > .4) { if (!await j.aller(-8.5, 2.3)) return; } if (pris) return; pris = true; guider(null);
    j.regarder(-7.6, 3.4); j.geste('pencher'); j.phase = .12; await glisser(.5, () => {}); n++; Son.bois(); poussiere(-7.6, 2.8, .1, 8, .5);
    const a = val.bati['cairn-1'] ?? 0; val.montre['cairn-1'] = true; await glisser(.7, (q) => { val.bati['cairn-1'] = a + (n / 2 - a) * q; val.alpha['cairn-0'] = n > 1 ? 1 - q : 1; }, sort); j.geste('debout'); pris = false;
    if (n < 2) return guider({ x: -7.6, y: 2.8, z: .6 });
    ote('cairn'); val.montre['cairn-0'] = false; Son.joie(); etincelles(-7.6, 2.8, 1, 14, .7);
    const c = couleur(-7.6, 3.4, .1); glisser(2, (q) => { c.r = 9 * q; }, sort);
    const [px, py] = Rendu.versEcran(-7.6, 2.8, .3); await verser(20, [px, py]);
    O.occupe = true; O.regarder(-7.6, 3.4); await dire(O, 'Vingt pièces, sous la dernière. Pour qui passerait.'); O.occupe = false; mener_();
  } });
  apres(1.6, () => { if (monde.scene === val && n < 1 && !pris && !devant) guider({ x: -7.6, y: 2.8, z: .4 }); });
  await jusque(() => j.x > 7.5 && !pris && monde.mode === 'libre'); ote('cairn'); monde.but = null; guider(null); devant = false; O.pressee = 1;
  /* la barque */
  monde.mode = 'scene'; j.stop(); O.occupe = true;
  await Histoire.scene(async () => {
    $('#jeu').classList.add('film');
    camera({ x: 13.2, zoom: 1.12, y: .02 }, 2); O.aller(10.6, 2.6); const d = couleur(14.4, 6.5, .1); glisser(2.4, (q) => { d.r = 6 * q; }, sort);
    await j.aller(11.9, 2.4); j.regarder(14.4, 6.5);
    await dire(O, 'La lettre est pour lui. Le pêcheur.');
    Jo.geste(Jo.at.cycles.lever ? 'lever' : 'debout', 'debout'); Jo.regarder(j.x, j.y);
    await dire(Jo, 'Hm. Parti. Il reste sa barque.');
    await dire(Jo, 'Chaque matin, il sonnait la cloche. Le héron venait.');
    /* le jour tombe, une ombre passe sur l'eau */
    const H = await venir('heron', 30, 27, { fixe: 1, sansOmbre: 1, spectre: .75, lointain: 1 }); H.z = val.lac - .5; H.cap = -90; H.ech = 1.35; H.alpha = 0;
    const soir = heure('soir', monde.calme ? 1.5 : 4.5); camera({ x: 11.6, zoom: 1, y: .10 }, 2.4);
    await attendre(1.2); H.aller(-8, 27, { libre: 1, allure: 'marcher' }); glisser(2, (q) => { H.alpha = q; }); Son.jouer('efface', .8);
    j.regarder(8, 27); O.regarder(8, 27); Jo.regarder(8, 27);
    await attendre(3); await dire(O, 'Il va vers le village.', { muet: 1 }); await soir;
    glisser(2.5, (q) => { H.alpha = 1 - q; }).then(() => { H.visible = false; });
    camera({ x: 13.0, zoom: 1.08, y: .02 }, 1.4);
    Jo.regarder(14.4, 6.5); await dire(Jo, 'On la ramène ? Elle est lourde. Il fera nuit.');
  }, async () => { await heure('soir'); const H = monde.gens.find((p) => p.id === 'heron'); if (H) { H.stop(); H.visible = false; } j.stop(); O.stop(); j.x = 11.9; j.y = 2.4; O.x = 10.6; O.y = 2.6; monde.cam.suivre = null; monde.cam.x = 13; monde.cam.zoom = 1.08; monde.cam.y = .02; });
  /* le choix se touche là où il se fait */
  const barque_ = await new Promise((ok) => { enseigne('Tirer la barque', 14.8, 6.2, 2.0, () => ok(true)); enseigne('Rentrer en courant', 10.9, -1.5, .1, () => ok(false)); });
  ranger(); Son.toucher(); E.choix.barque = barque_; if (!E.gens.includes('joren')) E.gens.push('joren');
  if (barque_) { j.aller(12.4, 4.2).then(() => { j.vise = 60; j.geste('pencher'); }); Jo.aller(12.6, 5.6).then(() => { Jo.geste('pencher'); }); await attendre(1.6); await dire(Jo, 'Hm. À trois.'); Son.bois(); Rendu.vue.secousse = .5; poussiere(14.4, 5.6, -.2, 20, 1.6); await attendre(.7); } else { for (const p of [j, O, Jo]) p.aller(p.x - 9, -.3 - Math.random(), { allure: p.at.cycles.courir ? 'courir' : 'marcher' }); camera({ suivre: j }, .6); await attendre(1.6); }
  E.etape = 'nuit'; E.moment = barque_ ? 'nuit' : 'soir'; garder(); await noir(1, .8);
  monde.surImage = null; j.stop(); O.stop(); Jo.stop(); O.occupe = false; O.pressee = 1;
  monde.gens = monde.dehors; if (!monde.gens.includes(Jo)) monde.gens.push(Jo);
  await changerDeScene(village, barque_ ? 'nuit' : 'soir'); R.couleurs = [{ x: FOYER[0], y: FOYER[1], r: 90, f: 1 }]; R.grisCiel = 0; Son.ambiance('feu', .55);
}

/* ============ 5. la nuit du Grand Héron ============ */
const CLOCHE = [-17.9, 8.6];
async function rentrer(p) {                                     // une personne court se mettre à l'abri
  if (p.abri) return; p.abri = true; Vie.arreter(p); p.occupe = false; p.clair = 1;
  const [x, y] = abri() === 'auberge' && Etat().bati.auberge ? [7.0, 4.9] : [-6.2, 3.1];
  p.pressee = 1.25; const court = p.at.cycles.courir ? 'courir' : 'marcher';
  await p.aller(x + alea(-.3, .3), y, { allure: court }); p.pressee = 1;
  if (Etat().bati.auberge) { await glisser(.35, (q) => { p.alpha = 1 - q; }); p.visible = false; if (p.mot) { p.mot.el.remove(); p.mot = null; } } else { p.x = x + alea(-1, .8); p.y = 4.0; p.geste('pencher'); }
}
async function nuit() {
  const E = Etat(), R = Rendu.etat, j = monde.joueur, tard = !!E.choix.barque, I = monde.qui('isaure');
  Vie.tout(false); monde.cibles = []; monde.scene.trous = {}; fermerSonge();
  await heure(tard ? 'nuit' : 'soir');
  const Hp = venir('heron', 12, 40, { fixe: 1, sansOmbre: 1, spectre: .62, alpha: 0, lointain: 0 }).then((h) => { h.visible = false; return h; });
  for (const id of E.gens) { const p = await venir(id, 0, 0); p.abri = false; p.alpha = 1; }
  const P = { tomaz: [1.2, -.8], odile: [17.4, -.2], lison: [9.6, .8], sacha: [-7.6, -1.9], joren: [18.6, .4] };
  for (const p of monde.gens) if (P[p.id]) { [p.x, p.y] = P[p.id]; p.geste('debout'); p.cap = alea(-60, 60); }
  Object.assign(I, { x: -4.95, y: 2.3, cap: 45 }); I.geste('assis'); I.occupe = false;
  j.x = 18.2; j.y = -.4; j.geste('debout'); j.cap = -90; j.visible = true;
  monde.cam.suivre = null; monde.cam.x = 16; monde.cam.zoom = 1.12; monde.cam.y = 0; R.couleurs = [{ x: FOYER[0], y: FOYER[1], r: 90, f: 1 }]; R.gris = 1; R.grisCiel = 0;
  R.lanterne = [j.x, j.y, 3.4, 0];
  const lampe = () => { R.lanterne = [j.x, j.y - .3, 3.6, .34 * R.nuit]; }; monde.surImage = lampe;
  const aRentrer = () => monde.gens.filter((p) => P[p.id] && !p.abri && p.visible);
  noir(0, .8);
  let H;
  if (!tard) {
    /* on a le temps : chacun se met à l'abri d'un geste */
    j.aller(8.6, -1.2, { allure: 'courir' }); camera({ suivre: j, zoom: 1.3, y: 0 }, 1.2);
    await dire(I, 'Il arrive. Fais-les rentrer.', { muet: 1, reste: 2.6 });
    monde.mode = 'libre'; monde.tri = true;
    const clignote = (dt) => { lampe(); const L = aRentrer(); if (L.length) { L.sort((a, b) => Math.abs(a.x - monde.cam.x) - Math.abs(b.x - monde.cam.x)); const q = L[0]; if (!monde.guide || monde.guide.p !== q) guider({ p: q, get x() { return q.x; }, get y() { return q.y; }, get z() { return q.z + .1; } }); } else if (monde.guide) guider(null); };
    monde.surImage = clignote;
    monde.versAbri = (p) => { Son.toucher(); rentrer(p); if (Math.random() < .6) murmurer(p, un({ tomaz: ['Je prends mes outils.'], odile: ['La lettre. J’ai la lettre.'], lison: ['Le pain est dedans. Moi aussi.'], sacha: ['Je n’ai pas peur. Je cours, c’est tout.'], joren: ['Hm.'] }[p.id] || ['Vite.']), 1.8); };
    await jusque(() => !aRentrer().length); monde.versAbri = null; monde.tri = false; guider(null); monde.surImage = lampe;
    monde.mode = 'scene'; camera({ x: 3.4, zoom: .96, y: .04 }, 2.4); await heure('nuit', monde.calme ? 1.5 : 3.6);
  } else {
    await dire(monde.qui('joren'), 'Elle est à l’eau. Écoute.', { muet: 1 });
  }
  H = await Hp; const but = OUVRAGES[abri()];
  Object.assign(H, { x: but.x + 1, y: 40, z: -1.9, cap: -30, ech: 1.5, visible: true, alpha: 0, lointain: 0, spectre: .62, pressee: 2.1, foulee: 1.7 });
  const sol_ = () => Math.max(-1.9, Math.min(0, monde.scene.hauteur(H.x, Math.min(H.y, 21)))); H.fixe = 1;
  let calme = 0, coups = 0, fini = false, pas0 = 0, temps = 0, frappe = false, touche_ = false;
  /* les pas du Héron se sentent avant qu'on le voie */
  const bat = (dt) => {
    lampe(); H.z += ((H.y > 21 ? -1.9 : sol_()) - H.z) * Math.min(1, dt * 2.5);
    const p = Math.floor(H.phase * 2); if (H.chemin.length && p !== pas0) { pas0 = p; const pres = borne(1.2 - Math.hypot(H.x - j.x, H.y - j.y) / 34, .15, 1); if (!monde.calme) Rendu.vue.secousse = Math.max(Rendu.vue.secousse, .55 * pres); Son.jouer('impact', .55 * pres); if (H.y < 22) poussiere(H.x, H.y - .3, .1, 6, .7, [.16, .18, .22]); else for (let i = 0; i < 10; i++) grain({ x: H.x + alea(-.8, .8), y: H.y - .4, z: monde.scene.lac, vx: alea(-1, 1), vz: alea(1, 3), g: 5, duree: .8, r: .05, a: .5, c: [.5, .6, .75] }); }
    if (fini) return; temps += dt; calme = Math.max(0, calme - dt * .10);
    R.effroi += ((.34 * (1 - calme / 3)) - R.effroi) * Math.min(1, dt * .8);
  };
  monde.surImage = bat; Son.jouer('efface', 1); Son.ambiance('vent', .7);
  glisser(3, (q) => { H.alpha = q; });
  camera({ x: but.x - 3, zoom: .9, y: .03 }, 2.2);
  const poste = [but.x - 5.6, 12.8];
  H.aller(...poste, { libre: 1, allure: 'marcher' });
  await attendre(2.6);
  const casser = async () => {
    if (frappe || fini) return; frappe = true; const n = abri(), O = OUVRAGES[n];
    H.vise = 45; H.geste('frappe', 'debout'); await glisser(1.15, () => {}); if (fini) { frappe = false; return; }
    if (E.casse) { Son.jouer('impact', .6); Rendu.vue.secousse = .5; frappe = false; return; }
    const T = O.toit; monde.scene.trous[`${n}-1`] = [T[0], T[1], .05, 1]; Son.jouer('impact', 1); Son.bois(); Rendu.vue.secousse = 1;
    for (let i = 0; i < 40; i++) grain({ x: T[0] + alea(-.8, .8), y: O.y - .6, z: T[1] + alea(-.4, .5), vx: alea(-2.4, 2.4), vz: alea(0, 3), g: 6, duree: alea(.7, 1.5), r: alea(.03, .09), a: .9, c: [.42, .33, .18] }); poussiere(T[0], O.y - .6, T[1], 26, 1.1);
    glisser(.35, (q) => { monde.scene.trous[`${n}-1`] = [T[0], T[1], .05 + (T[2] - .05) * q, 1]; }, sort);
    E.casse = n; garder(); await attendre(1); frappe = false;
  };
  if (tard) {
    for (const p of aRentrer()) rentrer(p); await jusque(() => !H.chemin.length || H.y < 14.5); H.stop(); await casser(); await attendre(.5);
  }
  murmurer(I, 'La cloche ! Celle du pêcheur !', 4);
  if (E.bati.tour) { const S = monde.gens.find((p) => p.id === 'sacha'); if (S) apres(2.6, () => dire(null, 'La cloche ! Il l’écoute !', { ou: [16.6, 8, 7.5], reste: 2 })); }
  /* au joueur : traverser la nuit jusqu'à la cloche */
  await attendre(.4); monde.mode = 'libre'; camera({ suivre: j, zoom: 1.4, y: 0 }, 1.1);
  guider({ x: CLOCHE[0] - .35, y: CLOCHE[1] - .2, z: 1.7 }, true);
  const fleche = $('#cap'); monde.vers = CLOCHE[0];
  let sonne = false;
  const sonner = async () => {
    if (sonne) return; if (Math.hypot(j.x - (CLOCHE[0] - .35), j.y - (CLOCHE[1] - 1.1)) > .5) { if (!await j.aller(CLOCHE[0] - .35, CLOCHE[1] - 1.1, { allure: 'courir' })) return; } if (sonne) return;
    sonne = true; monde.vers = null; j.regarder(CLOCHE[0] - .35, CLOCHE[1] + 1); j.geste('sonner', 'debout'); j.phase = .2; touche_ = true;
    coups++; calme = Math.min(3, coups); Son.jouer('cloche', 1); monde.scene.clair.cloche = 1; Rendu.vue.secousse = .2;
    glisser(2.4, (q) => { R.onde = [CLOCHE[0], CLOCHE[1], q * 44, .9 * (1 - q)]; }, (q) => q).then(() => { if (!monde.scene.clair.cloche) R.onde = [0, 0, 0, 0]; });
    if (coups === 1) {
      /* un regard vers lui, puis la caméra revient ; tant qu'on tient la corde, tout toucher sonne */
      monde.mode = 'geste'; monde.geste = { debut: sonner, fin() {} };
      camera({ x: H.x - 1.5, zoom: .9, y: .03 }, 1.3); attendre(.7).then(() => { if (!frappe) { H.stop(); H.vise = -60; H.geste('sursaut'); } });
      attendre(2.5).then(() => { if (!fini) camera({ x: CLOCHE[0] + 2.2, zoom: 1.05, y: .01 }, 1.2); });
    }
    await glisser(coups < 3 ? .75 : .4, () => {}); sonne = false; if (coups < 3) guider({ x: CLOCHE[0] - .35, y: CLOCHE[1] - .2, z: 1.7 }, true);
  };
  cible({ id: 'cloche', couche: 'cloche', nom: 'Sonner la cloche', x: CLOCHE[0] - .3, y: CLOCHE[1] - .5, l: 2.8, h: 3.4, toucher: sonner });
  /* tant qu'il n'entend rien, il tape au carreau */
  (async () => { await jusque(() => fini || (!H.chemin.length && !tard)); for (;;) { await jusqueOu(() => coups > 0 || fini, tard ? 9 : 5); if (coups > 0 || fini) return; await casser(); } })();
  await jusque(() => coups >= 3); fini = true; monde.geste = null; guider(null); ote('cloche'); monde.vers = null;
  /* il s'arrête, une patte en l'air. Il se souvient. */
  monde.mode = 'scene';
  await Histoire.scene(async () => {
    $('#jeu').classList.add('film');
    H.geste('sursaut'); H.vise = -45; glisser(4, (q) => { R.effroi *= 1 - q; }); Son.jouer('apaisement', .9);
    camera({ x: H.x, zoom: .95, y: .04 }, 2.6); await attendre(2.4);
    await dire(I, 'Il s’arrête. C’est l’heure du poisson.', { muet: 1 });
    H.pressee = 2.2;
    if (tard) {
      H.aller(-12.6, 24.5, { libre: 1, allure: 'marcher' }); camera({ x: -12.4, zoom: 1, y: .05 }, 5);
      await attendre(4.6); const c = couleur(-12, 22, .1); glisser(3.4, (q) => { c.r = 14 * q; H.spectre = .62 * (1 - q); H.clair = .4 * Math.sin(q * 3.14); });
      await jusqueOu(() => !H.chemin.length || Histoire.saute, 9); H.stop(); H.geste('debout'); H.vise = -60;
      await dire(I, 'La barque. Il l’a reconnue.', { muet: 1 }); await attendre(1.2);
    } else {
      H.aller(4, 44, { libre: 1, allure: 'marcher' }); camera({ x: 2.5, zoom: 1, y: .05 }, 3); await attendre(3.4);
      await dire(I, 'Il reviendra. Il cherche toujours.', { muet: 1 });
    }
    glisser(2.5, (q) => { H.alpha = 1 - q; }); await attendre(1.6);
  }, () => { R.effroi = 0; finirParole(); H.stop(); H.visible = false; H.alpha = 1; });
  R.onde = [0, 0, 0, 0]; monde.surImage = null;
  E.etape = 'lendemain'; E.moment = 'matin'; garder(); await noir(1, .9); await changerDeScene(monde.scene, 'matin'); R.a = R.b = 'matin';
}
/* attendre une chose, mais pas plus de s secondes */
function jusqueOu(f, s) { const fin = monde.t + s; return Vie.jusque(() => f() || monde.t > fin); }

/* ============ 6. le lendemain ============ */
async function lendemain() {
  const E = Etat(), R = Rendu.etat, j = monde.joueur, s = monde.scene;
  R.lanterne = [0, 0, 3, 0]; R.effroi = 0; R.gris = 1; R.couleurs = [{ x: FOYER[0], y: FOYER[1], r: 90, f: 1 }]; R.grisCiel = 0; monde.cibles = []; monde.guide = null; guider(null);
  await heure('matin'); s.trous = {}; if (E.casse) s.trous[`${E.casse}-1`] = OUVRAGES[E.casse].toit;
  const porte = E.bati.auberge ? [7.0, 4.9] : [-6.2, 3.0];
  for (const id of E.gens) { const p = await venir(id, porte[0], porte[1]); p.abri = false; p.alpha = 1; p.stop(); p.occupe = false; if (id === 'isaure') { p.x = -4.95; p.y = 2.3; p.cap = 45; p.geste('assis'); } }
  j.visible = true; j.x = 3.4; j.y = -.4; j.cap = -45; j.geste('debout');
  const O = E.casse && OUVRAGES[E.casse], T = monde.qui('tomaz'), S = monde.qui('sacha'), I = monde.qui('isaure');
  monde.cam.suivre = null; monde.cam.x = 5.6; monde.cam.zoom = 1; monde.cam.y = .04;
  noir(0, 1.4);
  const sortent = monde.gens.filter((p) => p !== j && p.id !== 'isaure' && VIE[p.id]); sortent.forEach((p, i) => { p.visible = false; apres(.5 + i * .65, () => { p.visible = true; p.alpha = 0; glisser(.4, (q) => { p.alpha = q; }); p.aller(p.id === 'tomaz' ? (O ? O.acces[0] - .4 : 4.4) : 5.4 + i * 1.5, p.id === 'tomaz' ? (O ? O.acces[1] - .9 : 1) : -.9 - (i % 2) * .9).then((ok) => ok && p.regarder(j.x, j.y)); }); });
  await attendre(3.4);
  if (O) {
    if (T) { T.regarder(O.x, O.y + 3); camera({ x: O.voir.x - .6, zoom: 1.08, y: O.voir.y }, 1.6); await dire(T, 'Ça se répare.'); }
    Histoire.libre(); Vie.tout(true); guider({ x: O.toit[0], y: O.y - .3, z: O.toit[1] });
    const ouvrir = () => { Son.toucher(); guider(null); camera({ x: O.voir.x, zoom: O.voir.zoom, y: O.voir.y }, 1); proposerBouger(.7, REPARER); monde.songe = { id: 'toit', fermer() { etiquette(null); if (monde.mode === 'libre') camera({ suivre: j, zoom: monde.plan, y: 0 }, 1); if (E.casse) guider({ x: O.toit[0], y: O.y - .3, z: O.toit[1] }); } };
      etiquette({ nom: 'Réparer le toit', prix: REPARER, x: O.toit[0], y: O.y - .3, z: O.toit[1] + .9, manque: () => proposerBouger(0, REPARER), payer: () => reparer(E.casse) }); };
    cible({ id: 'toit', nom: 'Réparer le toit', x: O.x, y: O.y - .1, l: O.l, h: O.h, couche: `${E.casse}-1`, toucher: ouvrir });
    await jusque(() => !E.casse && !monde.chantier); guider(null);
  } else {
    /* rien n'est cassé : seulement des traces */
    if (S) { camera({ x: 6, zoom: 1.12, y: 0 }, 1.4); await dire(S, 'Il a marché là ! Regarde ! Là aussi !'); }
    if (T) await dire(T, 'Pas une tuile. Hm. C’est la cloche.');
    Histoire.libre(); Vie.tout(true);
  }
  /* la raison de revenir */
  await attendre(1.2);
  const H = await venir('heron', -9.6, 26, { fixe: 1, sansOmbre: 1, lointain: 0 });
  await Histoire.scene(async () => {
    $('#jeu').classList.add('film');
    if (E.choix.barque) {
      Object.assign(H, { x: -18.0, y: 15.6, z: -.92, ech: .42, spectre: 0, alpha: 1, visible: true, cap: 45, clair: .3 }); H.geste('debout');
      const o = monde.gens.find((p) => p.id === 'odile'); if (o) { Vie.arreter(o); o.occupe = true; o.stop(); o.visible = true; o.alpha = 1; o.x = -15.3; o.y = 10; o.vise = undefined; o.cap = 160; o.geste('debout'); }
      glisser(3, (q) => { R.brume = R.brume + (.22 - R.brume) * q; }); await camera({ x: -14.9, zoom: 1.6, y: .02 }, 3.4);
      await dire(o, 'Il est revenu. Tout petit.', { muet: 1 }); await dire(T || I, 'Une planche, un peu de poix. Demain, elle flotte.', { muet: 1, ...(T ? {} : {}) });
    } else {
      H.visible = false; const o = monde.gens.find((p) => p.id === 'odile'); if (o) { Vie.arreter(o); o.occupe = true; o.stop(); o.visible = true; o.alpha = 1; o.x = 17.6; o.y = .8; o.vise = undefined; o.cap = 90; o.geste('debout'); }
      await camera({ x: 15.6, zoom: 1.04, y: .04 }, 3);
      await dire(o, 'La lettre est toujours là. Sa barque aussi.', { muet: 1 }); await dire(o, 'Demain, on va la chercher ?', { muet: 1 });
    }
    await camera({ x: 0, zoom: .84, y: .10 }, 3.4); $('#demain').hidden = false; await attendre(4.2);
  }, () => { $('#demain').hidden = true; const o = monde.gens.find((p) => p.id === 'odile'); if (o) { o.occupe = false; Vie.mener(o); } });
  E.etape = 'libre'; garder();
}
async function reparer(n) {
  if (monde.chantier) return; monde.chantier = n;
  try { await refaireToit(n); } finally { monde.chantier = null; }
}
async function refaireToit(n) {
  const O = OUVRAGES[n], s = monde.scene, k = `${n}-1`, E = Etat(), T = monde.qui('tomaz'), j = monde.joueur;
  monde.songe = null; etiquette(null); guider(null); $('#bouge').hidden = true; ote('toit'); monde.mode = 'scene';
  await verser(-REPARER, null, Rendu.versEcran(O.toit[0], O.y - .3, O.toit[1]));
  if (T) { Vie.arreter(T); T.aller(...O.frappe[0].slice(0, 2)).then((ok) => { if (ok) { T.vise = 135; T.geste('frapper'); } }); }
  j.aller(O.acces[0], O.acces[1] - .8); camera({ x: O.voir.x, zoom: O.voir.zoom * 1.08, y: O.voir.y }, 1);
  await s.charger(monde.moment, [`${n}-chantier`]); const c = `${n}-chantier`; s.montre[c] = true; s.bati[c] = 0; await glisser(1.2, (q) => { s.bati[c] = q; });
  await glisser(3.6, (q) => { s.trous[k] = [O.toit[0], O.toit[1], O.toit[2] * (1 - q), 1]; if (Math.random() < .12) { poussiere(O.toit[0], O.y - .5, O.toit[1], 2, .5); Son.marteau(); } });
  s.trous = {}; E.casse = null; garder(); Son.joie(); await glisser(.9, (q) => { s.bati[c] = 1 - q; }); s.montre[c] = false; s.reposer();
  if (T) { T.geste('debout'); T.regarder(j.x, j.y); await dire(T, 'Voilà. Mieux qu’hier.'); Vie.mener(T); }
  Histoire.libre();
}

/* ============ l'ordre des choses ============ */
function ciblesDuVillage() {
  const E = Etat();
  for (const n of ['auberge', 'tour']) { const O = OUVRAGES[n]; if (!E.bati[n]) cible({ id: n, nom: `${O.nom}, à relever`, x: O.x, y: O.y, l: O.l, h: O.h * .62, couche: `${n}-0`, toucher: () => songer(n) }); else cible({ id: n, nom: O.nom, x: O.x, y: O.y, l: O.l, h: O.h, couche: `${n}-1`, toucher: () => profiter(n) }); }
  if (E.etape !== 'nuit' && E.etape !== 'lendemain') cible({ id: 'cloche', couche: 'cloche', nom: 'La cloche du ponton', x: -18.2, y: 8.1, l: 2.4, h: 3.2, async toucher() { const j = monde.joueur; if (!await j.aller(-18.25, 7.5)) return; j.regarder(-18.2, 9.5); j.geste('sonner', 'debout'); Son.jouer('cloche', .7); monde.scene.clair.cloche = 1; glisser(1.8, (q) => { Rendu.etat.onde = [-17.9, 8.6, q * 14, .5 * (1 - q)]; }, sort); } });
}
/* un bâtiment debout sert à quelque chose : l'auberge nourrit, la tour montre loin */
async function profiter(n) {
  const O = OUVRAGES[n], j = monde.joueur;
  if (!await j.aller(...O.acces)) return;
  if (monde.mode !== 'libre') return;
  if (n === 'tour') { monde.mode = 'scene'; Son.jouer('piece', .2); await camera({ x: 19.5, zoom: .80, y: .22 }, 2.2); await attendre(1.4); Histoire.libre(); } else { const L = monde.qui('lison'); j.regarder(O.x, O.y + 2); poussiere(j.x, j.y, 1.2, 4, .2, [.9, .9, .88]); if (L) murmurer(L, un(['Tiens. Le bout. C’est le meilleur.', 'Doucement. C’est chaud.', 'Il en reste. Il en reste toujours.']), 2.6); j.clair = 1; Son.joie(); }
}
monde.jeuxFumee = null;

Histoire.suite = async () => {
  const E = Etat(), s = monde.scene, R = Rendu.etat;
  for (;;) {
    if (E.etape === 'village') {
      ciblesDuVillage(); await attendre(1.5);
      if (!E.bati.auberge && !E.bati.tour) {
        const T = monde.qui('tomaz'); monde.but = { x: 5.4, y: 4.6, z: .6 };
        await jusque(() => (E.bati.auberge || E.bati.tour) && !monde.chantier); monde.but = null;
        guider(null); await attendre(.4);
      }
      await arrivees(); ciblesDuVillage(); Histoire.libre(); Vie.tout(true); E.etape = 'sentier'; garder();
    } else if (E.etape === 'sentier') {
      ciblesDuVillage(); Histoire.libre(); Vie.tout(true); await attendre(2.5); await calme();
      const O = monde.qui('odile'); Vie.arreter(O); if (Math.hypot(O.x - 18.2, O.y - 1) > 6) { O.x = 14.8; O.y = -.6; } O.aller(18.4, 1.3).then(() => O.regarder(monde.joueur.x, monde.joueur.y));
      camera({ x: 17, zoom: 1.12, y: 0 }, 1.6); await attendre(1.2); await dire(O, 'Ma lettre est pour le pêcheur. Tu viens ?', { muet: 1 }); await calme(); Histoire.libre();
      let part = false; const montrer = () => { if (!part) guider({ x: 19.6, y: 2.4, z: 1.7 }, true); }; montrer(); monde.but = { x: 19.6, y: 2.4, z: 1.7 };
      cible({ id: 'panneau', nom: 'Partir dans la vallée', x: 19.6, y: 2.2, l: 2.2, h: 2.9, couche: 'panneau', async toucher() { if (part) return; guider(null); if (await monde.joueur.aller(19.2, .4)) part = true; else montrer(); } });
      const p0 = Histoire.parle; Histoire.parle = (p) => (p.id === 'odile' ? async () => { part = true; } : null);
      await jusque(() => part && !monde.chantier); Histoire.parle = p0; monde.but = null; fermerSonge(); $('#bouge').hidden = true; guider(null); monde.mode = 'scene'; monde.joueur.aller(23, .4, { libre: 1 }); O.aller(23, -.2, { libre: 1 }); await attendre(.7);
      E.etape = 'vallee'; garder();
    } else if (E.etape === 'vallee') await vallee();
    else if (E.etape === 'nuit') await nuit();
    else if (E.etape === 'lendemain') { await lendemain(); } else { ciblesDuVillage(); Histoire.libre(); Vie.tout(true); if (E.actifs < 5) proposerBouger(); return; }
  }
};
