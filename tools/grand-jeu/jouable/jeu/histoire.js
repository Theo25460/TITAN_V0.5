/* L'histoire : ce qui se passe, dans l'ordre. Chaque étape se joue avec le doigt. Les répliques d'Isaure sont celles de ouverture.json (branche claude/grand-jeu-histoire). */
'use strict';
const Histoire = {
  saute: false, etape: null,
  /* joue une suite d'images et de paroles qu'on peut passer ; ce qui doit être vrai à la fin l'est toujours */
  async scene(f, fin) {
    monde.mode = 'scene'; $('#passer').hidden = false; Histoire.saute = false; guider(null);
    try { await f(); } finally { if (fin) await fin(); Histoire.saute = false; $('#passer').hidden = true; $('#jeu').classList.remove('film'); }
  },
  passer() { Histoire.saute = true; finirParole(); },
  libre() { monde.mode = 'libre'; camera({ suivre: monde.joueur, zoom: monde.plan, y: 0 }, 1.2); },
};
const qui = (id) => monde.qui(id), J = () => monde.joueur;
const FOYER = [-3.4, 1.7];
const couleur = (x, y, r, f = 1) => { const q = { x, y, r, f }; Rendu.etat.couleurs.push(q); return q; };

async function venir(id, x, y, o = {}) {
  let p = monde.gens.find((q) => q.id === id);
  if (!p) { p = new Personne(id, id, x, y, { grave: VIE[id] && VIE[id].grave, ...o }); monde.gens.push(p); await p.charger(); }
  Object.assign(p, { x, y, visible: true, alpha: 1 }, o); if (!p.fixe) p.z = monde.scene.hauteur(p.x, p.y);
  return p;
}

/* ============ 1. la nuit, le feu ============ */
async function ouverture() {
  const R = Rendu.etat, I = qui('isaure'), j = J();
  let monde_couleur = R.couleurs[0];
  const lampes = [];
  await Histoire.scene(async () => {
    $('#jeu').classList.add('film');
    I.x = -4.7; I.y = 3.0; I.cap = 150; I.geste('debout');
    j.visible = false;
    await camera({ x: -4.3, zoom: 1.75, y: 0 }, .01);
    camera({ x: -3.9, zoom: 1.55 }, 9);
    await attendre(1.6);
    await dire(I, 'Quatre murs, une braise et moi. C’est tout le village.', { muet: 1 });

    /* les lanternes montent vers la Cime, puis s'éteignent */
    await camera({ x: -2.6, zoom: 1, y: .16 }, 2.6);
    const N = 13;
    for (let i = 0; i < N; i++) lampes.push({ u: -i * .078, a: 1 });
    monde.surImage = (dt) => { for (const l of lampes) { l.u += dt * .034; if (l.u < 0 || l.a <= .02) continue; const u = Math.min(1, l.u), lon = -4.6 + 6.2 * u + 1.1 * Math.sin(u * 10), lat = 1.5 + 4.6 * u + 3.4 * u * u, [x, y, z] = Rendu.duFond(lon, lat); const v = l.a * (.8 + .2 * Math.sin(monde.t * 7 + l.u * 90)); monde.grains.push({ vie: .5, nait: 0, duree: 1e3, passe: 1, x, y, z, vx: 0, vy: 0, vz: 0, g: 0, frein: 0, r: .20, a: v, c: [1, .66, .28], plus: 1 }, { vie: .5, nait: 0, duree: 1e3, passe: 1, x, y, z, vx: 0, vy: 0, vz: 0, g: 0, frein: 0, r: .9, a: v * .13, c: [1, .52, .18], plus: 1 }); } };
    lampes.forEach((l) => { l.u += .70; });
    await dire(I, 'Avant, il y avait les passeurs. Ils tenaient les chemins.', { muet: 1 });
    const eteindre = (async () => { for (const l of lampes) { glisser(.7, (q) => { l.a = 1 - q; }); await attendre(.24); } })();
    await dire(I, 'Les meilleurs sont partis vers la Cime. Sans une halte.', { muet: 1 });
    await eteindre;

    /* les couleurs s'en vont */
    await camera({ x: -3.6, zoom: 1.2, y: 0 }, 2);
    const perte = anim(6.5, (q) => { R.gris = 1; monde_couleur.r = 30 - 29 * q; R.grisCiel = .55 * q; }, (q) => 1 - (1 - q) ** 2);
    R.gris = 1;
    await dire(I, 'Personne n’est revenu. Alors plus personne n’a marché.', { muet: 1 });
    await dire(I, 'Un chemin vide s’efface. Les couleurs partent en premier.', { muet: 1 });
    await perte;

    /* la bête passe, loin dans le lac */
    const H = await passage();
    camera({ x: 2.2, zoom: 1.06, y: .06 }, 2.2); Son.jouer('efface', .7);
    await attendre(1.4);
    I.regarder(6, 30);
    await dire(I, 'Ne bouge pas. Celle-là ne fait que passer.', { muet: 1 });
    H.stop(); H.geste('debout'); H.vise = -45;
    await attendre(1.1);
    await dire(I, 'On l’a oubliée. Elle cherche qui s’en souvient.', { muet: 1 });
    H.aller(-14, 38, { libre: 1, allure: 'marcher' }); await attendre(2.6);

    /* elle se retourne enfin : tu es là */
    j.visible = true; j.x = .6; j.y = -1.2; j.regarder(...FOYER);
    camera({ x: -2.9, zoom: 1.4, y: 0 }, 2.4);
    await j.aller(-1.75, 1.15, { allure: 'marcher' });
    I.regarder(j.x, j.y); j.regarder(I.x, I.y);
    await attendre(.5);
    await dire(I, 'Tu as l’Atlas. Alors il en reste un.');
    await dire(I, 'Pose ton sac. On va commencer petit.');
  }, () => {
    monde.surImage = null; R.gris = 1; R.grisCiel = .55; monde_couleur.r = 1.1;
    const H = monde.gens.find((p) => p.id === 'heron'); if (H) { H.stop(); H.visible = false; }
    finirParole(); j.visible = true; j.stop(); j.x = -1.75; j.y = 1.15; j.regarder(...FOYER);
    I.stop(); I.x = -4.95; I.y = 2.3; I.cap = 45; I.vise = undefined; I.geste('debout');
  });
  monde.etat.etape = 'feu'; garder();
}
/* la grande bête, au loin */
async function passage() {
  const H = await venir('heron', 15, 38, { fixe: 1, sansOmbre: 1, spectre: .7, lointain: 1, ech: 1.5, foulee: 1.7 });
  H.z = (monde.scene.lac ?? 0) - .9; H.pressee = 1.9; H.cap = -90; H.aller(4.0, 38, { libre: 1, allure: 'marcher' });
  return H;
}

/* on souffle sur la braise en gardant le doigt posé */
async function ranimer() {
  const R = Rendu.etat, I = qui('isaure'), j = J();
  camera({ x: -3.3, zoom: 1.7, y: 0 }, 1.4);
  I.geste('assis');
  await dire(I, 'Le feu, d’abord. On souffle, mais pas trop fort.');
  j.aller(-2.55, 1.35).then(() => j.regarder(...FOYER));
  guider({ x: FOYER[0], y: FOYER[1], z: .25 }, true);
  let tenu = 0, trop = false;
  await new Promise((ok) => {
    monde.mode = 'geste';
    monde.geste = { debut() { tenu = 0; monde.appui = true; guider(null); j.geste('pencher'); j.phase = .3; }, fin() { monde.appui = false; } };
    monde.surImage = (dt) => {
      if (j.cycle === 'pencher' && monde.appui) j.phase = Math.min(j.phase + dt * .2, .55);
      if (!monde.appui) { monde.souffle = Math.max(0, monde.souffle - dt * 3); monde.feu = Math.max(.12, monde.feu - dt * .05); return; }
      tenu += dt; monde.souffle = Math.min(1, monde.souffle + dt * 2);
      if (Math.random() < dt * 16) etincelles(FOYER[0], FOYER[1], .1, 1, .8);
      if (Math.random() < dt * 9) { Son.souffle(monde.souffle); grain({ x: j.x - .25, y: j.y - .1, z: .62, vx: -1.3, vz: -.35, frein: .9, duree: .7, r: .05, gonfle: 2.4, a: .10, c: [.8, .82, .86] }); }
      if (tenu > 2.6 && !trop) { trop = true; monde.appui = false; monde.feu = Math.max(.15, monde.feu * .45); etincelles(FOYER[0], FOYER[1], .15, 46, 1.7); Rendu.vue.secousse = .4; murmurer(I, 'Pas trop fort, j’ai dit.', 2.6); setTimeout(() => { trop = false; guider({ x: FOYER[0], y: FOYER[1], z: .25 }, true); }, 700); return; }
      monde.feu = Math.min(1, monde.feu + dt * .31); R.couleurs[0].r = 1.1 + monde.feu * 2.6;
      if (monde.feu >= .97) { monde.surImage = null; ok(); }
    };
  });
  monde.appui = false; monde.mode = 'scene'; monde.geste = null; monde.feu = 1; monde.souffle = 0; monde.etat.feu = 1; guider(null); Son.ambiance('feu', .55); Son.joie();
  etincelles(FOYER[0], FOYER[1], .2, 60, 1.5);
  j.geste('debout'); j.regarder(I.x, I.y);
  camera({ x: -3.4, zoom: 1.2 }, 2.6);
  const q = R.couleurs[0]; glisser(3.2, (k) => { q.r = 3.7 + 4.6 * k; }, sort);
  await attendre(.9); I.geste('lever', 'assis');
  await dire(I, 'Voilà. On nous verra de loin.');
  await dire(I, 'J’espère que c’est une bonne nouvelle.');
  monde.etat.etape = 'puits'; garder();
}

/* ============ le premier pas, et le puits ============ */
async function puits() {
  const I = qui('isaure'), j = J(), P = [2.6, 3.6];
  await dire(I, 'Le puits, maintenant. Il est là, sous les pierres.');
  Histoire.libre(); guider({ x: 1.1, y: 1.6 });
  const pas1 = monde.guide; Vie.jusque(() => monde.guide !== pas1 || Math.hypot(j.x - 1.1, j.y - 1.6) < .7).then(() => { if (monde.guide === pas1) guider({ x: P[0], y: P[1] - 1, z: .3 }); });
  await new Promise((ok) => {
    let n = 0, enCours = false;
    monde.cibles.push({
      id: 'puits', nom: 'Relever le puits', x: P[0], y: P[1] - .9, l: 2.6, h: 2.3, acces: [1.35, 2.3], actif: () => true,
      async toucher() {
        if (enCours) return; guider(null);
        if (Math.hypot(j.x - 1.35, j.y - 2.3) > .3) { if (!await j.aller(1.35, 2.3)) return guider({ x: P[0], y: P[1] - 1, z: .4 }); }
        if (enCours) return; enCours = true; j.regarder(P[0], P[1]); n++;
        j.geste('pencher'); j.phase = .12; await glisser(.5, () => {});
        Son.bois(); Rendu.vue.secousse = .25; poussiere(P[0], P[1] - 1, .2, 16, .9);
        const s = monde.scene, a = s.bati['puits-1'] ?? 0; s.montre['puits-1'] = true;
        await glisser(.75, (q) => { s.bati['puits-1'] = a + (n / 3 - a) * q; }, sort); etincelles(P[0], P[1] - 1, .4 + n * .5, 5, .6);
        j.geste('debout'); enCours = false;
        if (n >= 3) { monde.cibles = monde.cibles.filter((c) => c.id !== 'puits'); ok(); } else guider({ x: P[0], y: P[1] - 1, z: .3 + n * .5 });
      },
    });
  });
  batir('puits'); Son.jouer('puits', .8); Son.joie();
  const q = couleur(P[0], P[1], .1); glisser(2.6, (k) => { q.r = 5.5 * k; }, sort);
  for (let i = 0; i < 26; i++) grain({ x: P[0] + alea(-.5, .5), y: P[1] - .8, z: .9, vx: alea(-.7, .7), vz: alea(.8, 2.1), g: 3.4, duree: .9, r: .022, a: .8, c: [.62, .80, .95] });
  monde.mode = 'scene'; I.regarder(P[0], P[1]);
  await dire(I, 'De l’eau. J’avais oublié le bruit que ça fait.');
  monde.etat.etape = 'matin'; garder();
}
function batir(n) { const s = monde.scene; monde.etat.bati[n] = 1; s.bati[`${n}-1`] = 1; s.reposer(); garder(); }

/* ============ 2. le matin : on a vu le feu ============ */
async function matin() {
  const R = Rendu.etat, I = qui('isaure'), j = J();
  await Histoire.scene(async () => {
    $('#jeu').classList.add('film');
    j.regarder(20, 30); camera({ x: 2.5, zoom: .98, y: .08 }, 6);
    const jour = heure('matin', monde.calme ? 2.5 : 6.5);
    glisser(7, (q) => { R.couleurs[0].r = 8.3 + 82 * q; R.grisCiel = .55 * (1 - q); }, doux);
    await jour;
  }, async () => { await heure('matin'); R.couleurs[0].r = 90; R.grisCiel = 0; });
  let T, O;
  await Histoire.scene(async () => {
    [T, O] = await Promise.all([venir('tomaz', 22.5, .4), venir('odile', 23.6, -.4)]);
    T.aller(3.9, -.2, { allure: 'marcher' }); O.aller(2.4, -1.4, { allure: 'marcher' });
    if (I.cycle !== 'debout') I.geste('debout');
    camera({ x: 15.5, zoom: 1.05, y: 0 }, 2.4);
    await dire(I, 'Tiens. Du monde sur la route.', { muet: 1 });
    camera({ suivre: T, zoom: 1.12 }, 1.5);
    I.aller(1.2, .2);
    await dire(T, 'On a vu ton feu. Du col.', { muet: 1 });
    T.pressee = O.pressee = 1.35;
    await dire(O, 'J’ai une lettre pour ce village. Elle a cinq ans.', { muet: 1 });
    await Vie.jusque(() => Histoire.saute || !T.chemin.length);
    T.regarder(I.x, I.y); I.regarder(T.x, T.y); O.regarder(I.x, I.y);
    camera({ x: 2.6, zoom: 1.12 }, 1);
    await dire(I, 'Il y a de l’eau. Et bientôt de la soupe.');
    T.regarder(7, 8);
    await dire(T, 'Il n’y a pas de toit.');
    await dire(I, 'Il y a toi.');
  }, async () => {
    T = await venir('tomaz', 3.9, -.2); O = await venir('odile', 2.4, -1.4); T.stop(); O.stop(); T.pressee = O.pressee = 1; T.x = 3.9; T.y = -.2; O.x = 2.4; O.y = -1.4; I.stop(); I.x = 1.2; I.y = .2;
  });
  monde.etat.gens = ['isaure', 'tomaz', 'odile']; monde.etat.moment = 'matin'; monde.etat.etape = 'village'; garder();
}

Histoire.jouer = async () => {
  const E = monde.etat;
  for (;;) {
    const e = E.etape;
    if (e === 'debut') await ouverture();
    else if (e === 'feu') await ranimer();
    else if (e === 'puits') await puits();
    else if (e === 'matin') await matin();
    else { Histoire.libre(); Vie.tout(true); if (Histoire.suite) await Histoire.suite(); return; }
  }
};
