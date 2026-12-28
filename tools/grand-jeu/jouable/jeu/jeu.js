/* Le point d'entrée : prépare le village, écoute le doigt, dessine. */
'use strict';
const VILLAGE = {
  bornes: [-21, -7.6, 21, 19], lim: 21, vides: {},
  objets: {
    sol: { y: 99, vent: .5 }, 'ombre-auberge-1': { y: 98 }, 'ombre-tour-1': { y: 98 }, 'ombre-puits-1': { y: 98 },
    chene: { y: 12.2, vent: 1 }, tilleul: { y: 12.4, vent: 1 }, mur: { y: 5.4 }, camp: { y: 3.4 }, bancs: { y: 2.62 }, foyer: { y: 1.72 }, 'puits-0': { y: 3.2 }, 'puits-1': { y: 3.2, z0: -.2, z1: 3.1 },
    'auberge-0': { y: 5.6 }, 'auberge-1': { y: 5.6, z0: -.2, z1: 7.6 }, 'auberge-chantier': { y: 4.9, z0: 0, z1: 5 }, 'tour-0': { y: 6 }, 'tour-1': { y: 6, z0: -.2, z1: 9 }, 'tour-chantier': { y: 5.3, z0: 0, z1: 7 },
    'barque-p': { y: 17.6 }, 'cloche-bois': { y: 8.55 }, cloche: { y: 8.5 }, panneau: { y: 2.55 }, charrette: { y: 1.1 }, avant: { y: -9.2, vent: 1.4 },
  },
  obstacles() {
    const E = monde.etat, L = [
      { x: -10.2, y: 7.6, a: 22, u0: -3.9, u1: 3.9, v0: -3, v1: 2.9 }, { x: 0, y: 0, u0: -8.5, u1: -4.6, v0: 2.95, v1: 5.6 }, { x: -3.4, y: 1.7, r: .72 }, { x: -4.88, y: 2.55, a: 36, u0: -.85, u1: .85, v0: -.12, v1: .3 }, { x: -1.82, y: 2.6, a: -29, u0: -.8, u1: .8, v0: -.12, v1: .3 },
      { x: 2.6, y: 3.6, r: 1.25 }, { x: 7.4, y: 8.8, a: -6, u0: -3.6, u1: 8.7, v0: -3.5, v1: 3.4 }, { x: 16.6, y: 8, a: -14, u0: -2.4, u1: 2.4, v0: -2.5, v1: 2.4 }, { x: 13.0, y: 1.5, a: 16, u0: -1.4, u1: 2.4, v0: -1.2, v1: 1 }, { x: 19.6, y: 2.6, r: .4 }, { x: -16.95, y: 8.6, r: .55 },
      { x: 12.6, y: 12.6, r: .7 }, { x: -3.6, y: 12.4, r: .7 }, { x: 1.6, y: 17.2, r: 3.4 }];
    if (E.bati.auberge) L.push({ x: 7.4, y: 8.8, a: -6, u0: -3.4, u1: -1.2, v0: -4.7, v1: -3.4 });
    return L;
  },
  /* quelles couches se voient, selon l'état du village */
  reposer() {
    const b = monde.etat.bati, m = this.montre;
    for (const n in this.couches) m[n] = true;
    for (const n of ['puits', 'auberge', 'tour']) {
      const fini = !!b[n]; m[`${n}-0`] = !fini; m[`${n}-1`] = fini || (n === 'puits' && (this.bati['puits-1'] ?? 0) > 0); m[`ombre-${n}-1`] = fini; this.alpha[`ombre-${n}-1`] = 1; this.bati[`${n}-1`] = fini ? 1 : this.bati[`${n}-1`] ?? 0; this.songe[`${n}-1`] = 0; this.alpha[`${n}-0`] = 1;
      if (this.couches[`${n}-chantier`]) m[`${n}-chantier`] = false;
    }
    if (m['barque-p'] !== undefined) m['barque-p'] = !!monde.etat.choix.barque;
    this.grille();
  },
  utiles() { return Object.keys(this.couches).filter((n) => { if (n === 'barque-p') return !!monde.etat.choix.barque; const b = monde.etat.bati, k = n.match(/^(?:ombre-)?(puits|auberge|tour)-(0|1|chantier)$/); return !k || (k[2] === '0' ? !b[k[1]] : k[2] === '1' ? b[k[1]] || k[1] === 'puits' : false); }); },
};

/* ---------- le dessin d'une image ---------- */
function dessiner() {
  const s = monde.scene, R = Rendu.etat, F = monde.feu, t = monde.t;
  const vac = monde.calme ? .95 : .86 + .10 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + .07 * Math.sin(t * 17.7 + Math.sin(t * 3.1));
  R.foyer = { x: FOYER[0], y: FOYER[1], f: s.foyer === false ? 0 : F * vac * (.25 + .75 * R.nuit) * .62 };
  Rendu.commencer(s, t);
  const lueur = F * vac * (.18 + .82 * R.nuit), soirs = Math.min(1, R.nuit * 1.6);
  const L = [];
  for (const n in s.couches) if (s.montre[n] !== false && (s.alpha[n] ?? 1) > .003) L.push({ y: s.couches[n].y, c: s.couches[n], n });
  for (const p of monde.gens) if (p.visible) L.push({ y: p.y, p });
  L.sort((a, b) => b.y - a.y);
  /* ce qui cache le héros le laisse deviner : on le redessine par-dessus, en transparence, avant les herbes du premier plan */
  const h = monde.joueur, deviner = () => { if (h.visible && h.alpha > .5 ) h.dessiner(.34); };
  let ombres = false, devine = false;
  for (const p of monde.gens) if (p.visible && p.lointain) p.dessiner();
  for (const e of L) {
    /* les ombres se posent sur le sol, sous tout ce qui s'y dresse */
    if (!ombres && !(e.n && /^(sol|ombre-)/.test(e.n))) { ombres = true; for (const p of monde.gens) if (!p.lointain) p.ombrer(); }
    if (e.n === 'avant' && !devine) { devine = true; deviner(); }
    if (e.c) { const n = e.n; Rendu.couche(e.c, { feu: /^(auberge|tour)-1$/.test(n) ? Math.max(soirs * .95, 0) : lueur, alpha: s.alpha[n] ?? 1, bati: s.bati[n] ?? 1, songe: s.songe[n] || 0, clair: s.clair[n] || 0, trou: s.trous && s.trous[n] }); } else if (!e.p.lointain) {
      e.p.dessiner();
    }
    if (e.n === 'foyer' && F > .02) { const v = monde.souffle; Rendu.feu([FOYER[0], FOYER[1] - .1, .0], 1.36 * (.42 + .58 * F), .26 + 1.04 * F + v * .2, F); Rendu.feu([FOYER[0], FOYER[1] - .12, -1.6], 4.6, 4.6, F * vac * .30 * (.25 + .75 * R.nuit), 1); }
  }
  Rendu.poussieres(monde.grains);
  if (monde.grains.some((g) => g.passe)) monde.grains = monde.grains.filter((g) => !g.passe);
  Rendu.voile();
}

/* ---------- la boucle ---------- */
let avantT = 0, lents = 0, images = 0, debutMesure = 0;
const Mesure = { ips: 0 };
function tour(ts) {
  requestAnimationFrame(tour);
  const brut = (ts - avantT) / 1000; avantT = ts;
  if (monde.pause || !monde.scene || document.hidden || window.essai) return;
  const dt = Math.min(.05, brut);
  avance(dt);
  dessiner();
  images++;
  if (ts - debutMesure > 1000) { Mesure.ips = images * 1000 / (ts - debutMesure); images = 0; debutMesure = ts; if (!monde.fige) { if (Mesure.ips < 44 && ts > 5000) lents++; else lents = Math.max(0, lents - 1); if (lents >= 3 && Rendu.qualite > .55) { Rendu.qualite = Math.max(.55, Rendu.qualite * .82); lents = 0; } } }
}
function avance(dt) {
  monde.t += dt;
  if (monde.surImage) monde.grains = monde.grains.filter((g) => !g.passe);
  avancerTemps(dt);
  if (monde.surImage) monde.surImage(dt);
  for (const p of monde.gens) p.avancer(dt);
  for (const e of [...monde.attentes]) if (e.f()) { monde.attentes.delete(e); e.ok(); }
  const F = monde.feu;
  if (F > .3 && monde.scene.foyer !== false && Math.random() < dt * (monde.calme ? 1 : 5) * F) etincelles(FOYER[0], FOYER[1], .35, 1, .75);
  if (F > .05 && monde.scene.foyer !== false && !monde.calme && Math.random() < dt * 5) grain({ x: FOYER[0] + alea(-.1, .1), y: FOYER[1] + .05, z: 1.0, vx: alea(.04, .16), vz: alea(.45, .8), duree: alea(2.5, 4.5), nait: .8, r: .12, gonfle: 1.0, a: .05 + .03 * (1 - Rendu.etat.nuit), c: Rendu.etat.nuit > .5 ? [.20, .17, .16] : [.66, .66, .66] });
  if (monde.scene.nom === 'village' && monde.etat.bati.auberge && monde.scene.bati['auberge-1'] === 1 && Math.random() < dt * (monde.calme ? 1.5 : 4)) grain({ x: 4.62 + alea(-.12, .12), y: 9.6, z: 7.5, vx: alea(.10, .34), vz: alea(.5, .85), duree: alea(4, 6.5), nait: 1, r: .20, gonfle: 1.1, a: .13, c: Rendu.etat.nuit > .5 ? [.22, .24, .30] : [.80, .80, .80] });
  if (Rendu.etat.nuit > .6 && monde.scene.nom === 'village' && monde.etat.bati.puits && !monde.vers && Rendu.etat.effroi < .05 && Math.random() < dt * 1.2) grain({ x: monde.cam.x + alea(-6, 6), y: alea(-6, 9), z: alea(.3, 1.4), vx: alea(-.15, .15), vz: alea(-.03, .05), duree: 7, nait: 1, r: .022, a: .7, c: [.78, 1, .42], plus: 1, luciole: alea(1, 9), danse: .12 });
  if (Rendu.etat.gris > .5 && Rendu.etat.nuit > .5 && !monde.calme && Math.random() < dt * 5) grain({ x: monde.cam.x + alea(-6, 6), y: alea(-6, 6), z: alea(0, 5), vx: alea(-.3, .05), vz: alea(-.05, .14), duree: 6, nait: 1.5, r: alea(.010, .024), a: .28, c: [.62, .66, .70], danse: .1 });
  vivreGrains(dt); tenirCamera(dt); suivreParole(dt); suivreMurmures(dt); relancer(dt); suivreGuide(); suivreEtiquette(); suivreEnseignes(); suivreCap();
  for (const n in monde.scene.clair) monde.scene.clair[n] = Math.max(0, monde.scene.clair[n] - dt * 1.8);
}

/* ce qu'il faut atteindre est hors de l'image */
function suivreCap() { const c = $('#cap'), q = monde.mode === 'libre' && monde.guide; if (!q) { c.hidden = true; return; } const [x] = Rendu.versEcran(q.x, q.y, 0), g = x < 8, d = x > innerWidth - 8; c.hidden = !(g || d); c.className = g ? 'g' : 'd'; }

/* ---------- le doigt ---------- */
/* tout toucher se voit tout de suite, là où le doigt se pose */
function marquer(px, py) { const e = $('#trace'); e.hidden = false; e.style.translate = `${px}px ${py}px`; e.classList.remove('va'); void e.offsetWidth; e.classList.add('va'); }
function touche(px, py) {
  if (parole && parole.age > .22) { finirParole(); if (monde.mode === 'scene') return; }
  if (monde.mode !== 'libre') return;
  const dans = (b, m = 0) => b && px > b[0] - m && px < b[2] + m && py > b[1] - m && py < b[3] + m;
  let choix = null;
  for (const p of monde.gens) if (p !== monde.joueur && p.visible && !p.lointain && VIE[p.id] && dans(p.boite(), 6) && (!choix || p.y < choix.y)) choix = p;
  let cible = null;
  for (const c of monde.cibles) if (c.actif() && dans(boiteCible(c)) && (!cible || c.y < cible.y)) cible = c;
  if (choix && (!cible || choix.y <= cible.y + .8)) { fermerSonge(); if (monde.versAbri) { if (!choix.abri && choix.id !== 'isaure') monde.versAbri(choix); return; } return Vie.toucher(choix); }
  if (cible) { Son.toucher(); if (cible.couche) monde.scene.clair[cible.couche] = 1; if (monde.songe !== cible) fermerSonge(); return cible.toucher(); }
  fermerSonge();
  let q = Rendu.versSol(px, py);
  const fond = monde.scene.nom === 'vallee' ? 5.5 : 11;
  if (!q || (q[1] > fond && !(monde.scene.nom === 'village' && q[0] < -13))) { const j = monde.joueur, [jx, , k] = Rendu.versEcran(j.x, j.y, 0); q = [j.x + (px - jx) / k, j.y]; }   // le lac, la montagne, le ciel : on va de ce côté, sans quitter le chemin
  monde.jeton = {};
  const x = borne(q[0], -20.8, 20.8), y = borne(q[1], -7.4, 18.8);
  Son.toucher();
  if (monde.guide && !$('#guide').classList.contains('tenir') && monde.premierPas === undefined) monde.premierPas = 1;
  monde.joueur.aller(x, y);
}
function fermerSonge() { if (monde.songe) { const s = monde.songe; monde.songe = null; s.fermer && s.fermer(); } }
const ecran = $('#ecran');
let appui = null;
ecran.addEventListener('pointerdown', (e) => { marquer(e.clientX, e.clientY); appui = { x: e.clientX, y: e.clientY }; try { ecran.setPointerCapture(e.pointerId); } catch { /* sans gravité */ } if (monde.mode === 'geste' && monde.geste) { if (parole) finirParole(); monde.geste.debut(e.clientX, e.clientY); } else touche(e.clientX, e.clientY); });
ecran.addEventListener('pointermove', (e) => { if (appui && monde.mode === 'geste' && monde.geste && monde.geste.bouge) monde.geste.bouge(e.clientX - appui.x, e.clientY - appui.y); });
for (const n of ['pointerup', 'pointercancel']) ecran.addEventListener(n, () => { appui = null; if (monde.geste && monde.geste.fin) monde.geste.fin(); });
addEventListener('keydown', (e) => { if (e.repeat) return; if ((e.key === ' ' || e.key === 'Enter') && document.activeElement === document.body) { if (monde.mode === 'geste' && monde.geste) monde.geste.debut(); else if (parole) finirParole(); } if (e.key === 'Escape') pauser(!monde.pause); if (monde.mode === 'libre') { const d = { ArrowLeft: [-2.5, 0], ArrowRight: [2.5, 0], ArrowUp: [0, 2], ArrowDown: [0, -2] }[e.key]; if (d) monde.joueur.aller(monde.joueur.x + d[0], monde.joueur.y + d[1]); } });
addEventListener('keyup', (e) => { if ((e.key === ' ' || e.key === 'Enter') && monde.geste && monde.geste.fin) monde.geste.fin(); });
document.addEventListener('contextmenu', (e) => e.preventDefault());

/* au clavier et au lecteur d'écran : les mêmes choses touchables, en boutons */
function listeLieux() {
  const n = $('#lieux'), L = monde.mode === 'libre' ? [...monde.cibles.filter((c) => c.actif()).map((c) => [c.nom, () => c.toucher()]), ...monde.gens.filter((p) => p !== monde.joueur && p.visible && VIE[p.id]).map((p) => [`Parler à ${VIE[p.id].nom}`, () => Vie.toucher(p)])] : [];
  const cle = L.map((q) => q[0]).join('|'); if (n.dataset.cle === cle) return; n.dataset.cle = cle;
  n.replaceChildren(...L.map(([t, f]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', f); return b; }));
}
setInterval(() => monde.scene && listeLieux(), 700);

/* ---------- pause et réglages ---------- */
function pauser(v) { if (!$('#titre').classList.contains('parti')) return; monde.pause = v; $('#pause').hidden = !v; if (v) { Son.silence(); $('#reprendre').focus(); } else Son.reprise(); }
function appliquer() { $('#jeu').classList.toggle('grand', reglages.texte); $('#jeu').classList.toggle('calme', reglages.calme); monde.calme = reglages.calme; if (monde.scene) monde.scene.calme = reglages.calme; $('#o-son').checked = reglages.son; $('#o-texte').checked = reglages.texte; $('#o-calme').checked = reglages.calme; }
$('#reglages').addEventListener('click', () => pauser(true)); $('#reprendre').addEventListener('click', () => pauser(false));
$('#passer').addEventListener('click', () => Histoire.passer());
for (const [i, k] of [['#o-son', 'son'], ['#o-texte', 'texte'], ['#o-calme', 'calme']]) $(i).addEventListener('change', (e) => { reglages[k] = e.target.checked; garderReglages(); appliquer(); if (k === 'son') Son.basculer(reglages.son); });
$('#recommencer').addEventListener('click', () => { try { localStorage.removeItem(PARTAGE); } catch { /* rien */ } location.reload(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) Son.silence(); else { avantT = performance.now(); if (!monde.pause) Son.reprise(); } });
addEventListener('resize', () => Rendu.tailler());

/* ---------- le début ---------- */
async function demarrer() {
  const p = $('#charge i'), avancer_ = (q) => { p.style.transform = `scaleX(${q})`; };
  monde.etat = relire(); appliquer(); Rendu.tailler();
  const E = monde.etat;
  const s = monde.scene = Object.assign(new Scene('village', VILLAGE), { calme: reglages.calme });
  const affiche = s; monde.scene = null;
  await affiche.preparer(); avancer_(.12);
  monde.scene = affiche; affiche.reposer(); const m = E.moment; Rendu.etat.a = Rendu.etat.b = m; melerLumiere(m, m, 0); monde.moment = m; monde.scene = null;
  let fait = 0; const N = affiche.utiles(), total = N.length + E.gens.length + 3, pas = () => avancer_(.12 + .86 * ++fait / total);
  const j = monde.joueur = new Personne('joueur', 'joueur', -1.75, 1.15, { cap: -90 });
  monde.gens = [j];
  await Promise.all([...N.map((n) => affiche.charger(m, [n]).then(pas)), j.charger().then(pas), Rendu.chargerFeu().then(pas), ...E.gens.map((id, i) => { const q = new Personne(id, id, id === 'isaure' ? -4.7 : 2 + i * 1.5, id === 'isaure' ? 2.3 : -1 + i * .4, { grave: VIE[id].grave, dephase: i }); monde.gens.push(q); return q.charger().then(pas); })]);
  monde.scene = affiche;
  /* l'état retrouvé */
  monde.feu = E.feu ? 1 : .12;
  const R = Rendu.etat; R.couleurs = [{ x: FOYER[0], y: FOYER[1], r: 30, f: 1 }]; R.gris = 1; R.brume = .55;
  if (E.etape === 'feu') { R.couleurs[0].r = 1.1; R.grisCiel = .55; } else if (E.etape === 'puits' || E.etape === 'matin') { R.couleurs[0].r = 8.3; R.grisCiel = .55; if (E.bati.puits) couleur(2.6, 3.6, 5.5); } else if (E.etape !== 'debut') R.couleurs[0].r = 90;
  if (E.pieces || E.actifs) bourse(E.pieces);
  monde.cam.x = -3.4; monde.cam.zoom = monde.plan; monde.cam.y = .02; monde.qui('isaure').geste(E.etape === 'debut' ? 'debout' : 'assis'); if (E.etape === 'debut') { monde.joueur.visible = false; const I = monde.qui('isaure'); I.x = -4.7; I.y = 3; I.cap = 150; }
  requestAnimationFrame(tour);
  $('#charge').hidden = true; $('#invite').hidden = false;
  window.jeuPret = true;
  $('#titre').addEventListener('pointerdown', entrer, { once: true });
  addEventListener('keydown', entrer, { once: true });
}
let entre = false;
async function entrer() {
  if (entre) return; entre = true;
  if (reglages.son) Son.basculer(true);
  Son.ambiance('vent', .5); Son.ambiance('feu', monde.feu * .55);
  $('#titre').classList.add('parti'); $('#reglages').hidden = false; setTimeout(() => { $('#titre').hidden = true; }, 1100);
  await Histoire.jouer();
}
demarrer().catch((e) => { const p = $('#panne'); p.hidden = false; p.textContent = 'Le village n’a pas pu s’ouvrir. Recharge la page.'; console.error(e); });
