/* Ce que tout le monde partage : l'état du village, le temps, la caméra, les bulles, les étincelles. */
'use strict';
const $ = (s) => document.querySelector(s);
const alea = (a, b) => a + Math.random() * (b - a), un = (L) => L[Math.floor(Math.random() * L.length)], borne = (v, a, b) => Math.max(a, Math.min(b, v));
const doux = (q) => q * q * (3 - 2 * q), sort = (q) => 1 - (1 - q) ** 3;
const PARTAGE = 'titan-grand-jeu';

/* le soleil de chaque moment : hauteur, direction (0 devant nous, 90 à droite), force des ombres, nuit */
const ASTRES = { matin: [18, 112, .34, 0], jour: [50, 212, .36, 0], soir: [25, 252, .34, .28], nuit: [36, 236, .26, 1] };

const BRUME = { nuit: .42, matin: .15, jour: .06, soir: .22 };

const monde = {
  scene: null, gens: [], joueur: null, grains: [], cibles: [], t: 0, calme: false, mode: 'scene', pause: false, dernier: null,
  plan: 1.5, feu: 0, souffle: 0, moment: 'nuit', etat: null, cam: { x: 0, zoom: 1, y: 0, suivre: null, decale: 0 }, tweens: [], attentes: new Set(),
};

/* ---------- le temps : tout ce qui attend peut être sauté d'un geste ---------- */
function anim(duree, f, courbe = doux) {
  if (Histoire.saute) { f(1); return Promise.resolve(); }
  return new Promise((ok) => monde.tweens.push({ t: 0, duree, f, courbe, ok, scene: true }));
}
function glisser(duree, f, courbe = doux) { return new Promise((ok) => monde.tweens.push({ t: 0, duree, f, courbe, ok })); }    // continue même si l'on saute la scène
function attendre(s) {
  if (Histoire.saute) return Promise.resolve();
  return new Promise((ok) => monde.tweens.push({ t: 0, duree: s, f: () => {}, courbe: (q) => q, ok, scene: true }));
}
function avancerTemps(dt) {
  for (const w of monde.tweens.slice()) {
    w.t += dt;
    const q = Histoire.saute && w.scene ? 1 : Math.min(1, w.t / w.duree);
    w.f(w.courbe(q));
    if (q >= 1) { monde.tweens.splice(monde.tweens.indexOf(w), 1); w.ok(); }
  }
}

/* ---------- l'heure ---------- */
function lumiere(m) { const [h, a, o, n] = ASTRES[m], L = monde.scene.lumieres[m], r = Math.PI / 180; return { ciel: L.ciel, soleil: L.soleil, brume: L.brume, dir: [Math.sin(a * r) * Math.cos(h * r), Math.cos(a * r) * Math.cos(h * r), Math.sin(h * r)], ombre: o, nuit: n }; }
function melerLumiere(a, b, q) {
  const A = lumiere(a), B = lumiere(b), m = (u, v) => u.map((x, i) => x + (v[i] - x) * q), R = {};
  for (const k of ['ciel', 'soleil', 'brume', 'dir']) R[k] = m(A[k], B[k]);
  const n = Math.hypot(...R.dir) || 1; R.dir = R.dir.map((x) => x / n);
  R.ombre = A.ombre + (B.ombre - A.ombre) * q; Rendu.etat.brume = (BRUME[a] ?? .3) + ((BRUME[b] ?? .3) - (BRUME[a] ?? .3)) * q;
  Rendu.etat.lum = R; Rendu.etat.expo = 1 + .3 * (A.nuit + (B.nuit - A.nuit) * q); Rendu.etat.nuit = A.nuit + (B.nuit - A.nuit) * q;
}
async function heure(m, duree = 0) {
  const E = Rendu.etat;
  await monde.scene.charger(m, monde.scene.utiles && monde.scene.utiles());
  const vieux = E.a;
  if (vieux !== m) {
    E.b = m;
    if (duree > 0) await glisser(duree, (q) => { E.mix = q; melerLumiere(vieux, m, q); });
    E.a = E.b = m; E.mix = 0; monde.scene.oublier(vieux);
  }
  E.a = E.b = m; monde.moment = m; melerLumiere(m, m, 0);
  if (monde.scene.nom === 'village') Son.ambiance('aube', m === 'matin' || m === 'jour' ? .30 : 0); Son.ambiance('vent', m === 'nuit' ? .5 : .16);
}

/* ---------- la caméra ---------- */
function camera(o, duree = 1.6) {
  const c = monde.cam;
  if (o.suivre !== undefined) c.suivre = o.suivre;
  const x0 = c.x, z0 = c.zoom, y0 = c.y, x1 = o.x ?? (o.suivre ? null : x0), z1 = o.zoom ?? z0, y1 = o.y ?? y0;
  if (o.x !== undefined) c.suivre = null;
  if (monde.calme) duree = Math.min(duree, .9);
  c.jeton = (c.jeton || 0) + 1; const j = c.jeton;
  return anim(duree, (q) => { if (j !== c.jeton) return; if (x1 !== null) c.x = x0 + (x1 - x0) * q; c.zoom = z0 + (z1 - z0) * q; c.y = y0 + (y1 - y0) * q; });
}
function tenirCamera(dt) {
  const c = monde.cam;
  if (c.suivre) { const p = c.suivre, av = p.chemin.length ? Math.sign(p.chemin[0][0] - p.x) * Math.min(1.1, Math.abs(p.chemin[p.chemin.length - 1][0] - p.x) * .35) : 0; c.decale += (av - c.decale) * Math.min(1, dt * 1.6); const but = p.x + c.decale; c.x += (but - c.x) * Math.min(1, dt * 3.4); }
  const v = Rendu.vue; v.x = c.x; v.zoom = c.zoom; v.y = c.y; v.secousse = Math.max(0, v.secousse - dt * 1.3);
}

/* ---------- la voix ---------- */
let parole = null;
function placer(el, x, y, w, h, marge = 12) { const W = innerWidth, g = borne(x - w / 2, marge, W - w - marge), haut = borne(y - h, 58, innerHeight - h - ($('#jeu').classList.contains('film') ? innerHeight * .09 + 10 : 16)); el.style.transform = `translate(${g.toFixed(1)}px,${haut.toFixed(1)}px)`; return g; }
function dire(p, texte, o = {}) {
  if (Histoire.saute) return Promise.resolve();
  finirParole();
  const b = $('#bulle');
  b.firstElementChild.textContent = texte.replace(/-/g, '\u2060-\u2060'); b.hidden = false; b.classList.remove('neuf'); void b.offsetWidth; b.classList.add('neuf');
  serrer(b);
  const w = b.offsetWidth, h = b.offsetHeight;
  if (p) { Son.parole(p.grave); if (!o.muet && !p.chemin.length && (p.cycle === 'debout' || p.cycle === 'parler') && p.at && p.at.cycles.parler) p.geste('parler'); }
  return new Promise((ok) => { parole = { p, w, h, reste: o.reste ?? 1.5 + texte.length * .058, attend: o.attend, ok, age: 0, ou: o.ou }; suivreParole(0); });
}
/* la bulle épouse le texte, même quand il tient sur deux lignes */
function serrer(b) { b.style.width = ''; const r = document.createRange(), t = b.firstElementChild || b; r.selectNodeContents(t); const s = getComputedStyle(b); b.style.width = Math.ceil(r.getBoundingClientRect().width + parseFloat(s.paddingLeft) + parseFloat(s.paddingRight) + 1) + 'px'; }
function finirParole() { if (!parole) return false; const q = parole; parole = null; $('#bulle').hidden = true; if (q.p && q.p.cycle === 'parler') q.p.geste('debout'); q.ok(); return true; }
function suivreParole(dt) {
  if (!parole) return;
  const q = parole; let x, y;
  if (q.p) { const b = q.p.boite(); if (b) { x = (b[0] + b[2]) / 2; y = b[1] - 16; } } else if (q.ou) { [x, y] = Rendu.versEcran(...q.ou); }
  if (x === undefined) { x = innerWidth / 2; y = innerHeight * .42; }
  const g = placer($('#bulle'), x, y, q.w, q.h, 14);
  $('#bulle').style.setProperty('--bec', borne(x - g, 26, q.w - 26) + 'px');
  q.age += dt; if (!q.attend && q.age > q.reste) finirParole();
}
/* un mot dit en passant : il n'arrête pas le jeu */
function murmurer(p, texte, duree = 3.4) {
  if (p.mot) p.mot.el.remove();
  const el = document.createElement('p'); el.textContent = texte; el.style.opacity = 0; $('#murmures').append(el);
  serrer(el); p.mot = { el, t: 0, duree, w: el.offsetWidth, h: el.offsetHeight };
}
function suivreMurmures(dt) { for (const p of monde.gens) if (p.mot) { const m = p.mot, b = p.boite(); m.t += dt; if (m.t > m.duree || !b || !p.visible) { m.el.remove(); p.mot = null; continue; } placer(m.el, (b[0] + b[2]) / 2, b[1] - 8, m.w, m.h, 8); m.el.style.opacity = m.t > m.duree - .4 || (parole && parole.p === p) || (b[2] < 0 || b[0] > innerWidth) ? 0 : 1; } }

/* ---------- les choses touchables ---------- */
/* une cible : { id, nom, x, y, h (hauteur), l (largeur), acces:[x,y], actif(), toucher() } */
function boiteCible(c) { const [x, y, k] = Rendu.versEcran(c.x, c.y, c.z || 0), w = Math.max((c.l || 1.2) * k, 52), h = Math.max((c.h || 1.6) * k, 52); return [x - w / 2, y - h, x + w / 2, y + 10]; }
function guider(quoi, tenir) { const g = $('#guide'); g.hidden = !quoi; g.classList.toggle('tenir', !!tenir); monde.guide = quoi || null; suivreGuide(); }
/* cinq secondes sans se rapprocher du but : le chemin se remontre. Il s'efface dès qu'on avance de nouveau. */
let relance = null;
function relancer(dt) {
  const b = monde.but, j = monde.joueur, taire = () => { if (relance && relance === monde.guide) guider(null); relance = null; };
  if (!b || monde.mode !== 'libre' || monde.songe || (monde.guide && monde.guide !== relance)) { taire(); monde.butT = 0; monde.butD = 1e9; return; }
  const f = b.fin || b, d = Math.hypot(f.x - j.x, f.y - j.y); monde.butT = (monde.butT || 0) + dt;
  if (d < (monde.butD ?? 1e9) - 1.2) { monde.butD = d; monde.butT = 0; taire(); }
  if (!relance && monde.butT > 5) { monde.butD = d; relance = { get x() { return b.x; }, get y() { return b.y; }, z: b.z }; guider(relance); }
}
function suivreGuide() { const q = monde.guide; if (!q) return; const [x, y] = Rendu.versEcran(q.x, q.y, q.z ?? monde.scene.hauteur(q.x, q.y)); $('#guide').style.translate = `${x}px ${y}px`; }
function etiquette(o) { const e = $('#etiquette'); monde.prix = o || null; e.hidden = !o; if (!o) return; e.lastElementChild.textContent = o.prix; e.setAttribute('aria-label', `${o.nom} : ${o.prix} pièces`); e.classList.toggle('cher', monde.etat.pieces < o.prix); suivreEtiquette(); }
function suivreEtiquette() { const o = monde.prix; if (!o) return; const e = $('#etiquette'), [x, y] = Rendu.versEcran(o.x, o.y, o.z); placer(e, x, y, e.offsetWidth, e.offsetHeight); }
$('#etiquette').addEventListener('click', () => { const o = monde.prix; if (!o) return; if (monde.etat.pieces < o.prix) { const e = $('#etiquette'); e.classList.remove('non'); void e.offsetWidth; e.classList.add('non'); Son.bois(); o.manque && o.manque(); return; } o.payer(); });

/* ---------- les pièces : on les voit voler ---------- */
function bourse(v) { const b = $('#bourse'); b.hidden = false; b.querySelector('b').textContent = v; b.classList.remove('plus'); void b.offsetWidth; b.classList.add('plus'); }
async function verser(n, de, vers) {                           // de, vers : [x, y] à l'écran
  const E = monde.etat, dep = E.pieces, k = Math.min(16, Math.max(3, Math.round(Math.abs(n) / 10)));
  E.pieces += n; garder();
  const b = $('#bourse'); b.hidden = false;
  const r = b.querySelector('.piece').getBoundingClientRect(), poche = [r.left + 9, r.top + 9];
  const A = de || poche, B = vers || poche, P = [];
  for (let i = 0; i < k; i++) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.classList.add('sou'); s.innerHTML = '<use href="#ic-piece"/>'; $('#monde2d').append(s); s.style.opacity = 0;
    const u = alea(-46, 46), v = alea(-70, -20);
    P.push(new Promise((f) => setTimeout(f, i * 46)).then(() => glisser(.62, (q) => { s.style.opacity = 1; const a = 1 - q; s.style.transform = `translate(${A[0] * a * a + 2 * a * q * ((A[0] + B[0]) / 2 + u) + B[0] * q * q}px,${A[1] * a * a + 2 * a * q * (Math.min(A[1], B[1]) + v) + B[1] * q * q}px) scale(${1 - .3 * q})`; }, (q) => q * q * (3 - 2 * q))).then(() => { s.remove(); if (i % 3 === 0) Son.jouer('piece', .35); bourse(Math.round(dep + n * (i + 1) / k)); }));
  }
  await Promise.all(P); bourse(E.pieces);
}

/* ---------- étincelles, poussière, lucioles ---------- */
function grain(o) { if (monde.grains.length < 640) monde.grains.push({ vie: 0, nait: .12, duree: 1, vx: 0, vy: 0, vz: 0, g: 0, frein: 0, r: .02, a: 1, c: [1, 1, 1], ...o }); }
function etincelles(x, y, z, n, f = 1) { for (let i = 0; i < n; i++) grain({ x: x + alea(-.16, .16), y: y - .05, z: z + alea(0, .3), vx: alea(-.35, .35) * f, vz: alea(.7, 2.0) * f, g: .15, frein: .5, duree: alea(.8, 2.3), r: alea(.008, .018), a: 1.2, c: [1, alea(.38, .62), .12], plus: 1, danse: 1 }); }
function poussiere(x, y, z, n, l = 1, c = [.55, .48, .38]) { for (let i = 0; i < n; i++) grain({ x: x + alea(-l, l), y: y + alea(-.3, .1), z: z + alea(0, .3), vx: alea(-.7, .7), vz: alea(.1, .8), frein: 1.6, duree: alea(.8, 2), r: alea(.08, .24), gonfle: .8, a: alea(.10, .26), c }); }
function vivreGrains(dt) {
  const G = monde.grains, t = monde.t;
  for (let i = G.length - 1; i >= 0; i--) {
    const g = G[i]; g.vie += dt;
    if (g.vie >= g.duree) { G[i] = G[G.length - 1]; G.pop(); continue; }
    const k = Math.max(0, 1 - g.frein * dt); g.vx *= k; g.vy *= k; g.vz = g.vz * k - g.g * dt;
    if (g.danse) { g.vx += Math.sin(t * 5 + g.y * 9 + g.duree * 40) * dt * 1.1 * g.danse; }
    g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
    if (g.luciole) g.a = Math.max(0, Math.sin(t * 1.6 + g.luciole)) * .8;
  }
}
monde.pas = (p) => { Son.pas(Math.abs(p.y) < 1.2); if (Rendu.etat.nuit < .5 && p.cycle === 'courir') poussiere(p.x, p.y, p.z, 2, .12, [.42, .36, .27]); };
monde.coup = (p) => { const [x] = Rendu.versEcran(p.x, p.y, 1); if (x > -40 && x < innerWidth + 40) Son.marteau(); const s = p.cap < 0 || p.cap > 180 ? -1 : 1; for (let i = 0; i < 4; i++) grain({ x: p.x + .45 * s, y: p.y - .1, z: p.z + .95, vx: alea(-1, 1), vz: alea(.4, 1.5), g: 4, duree: .5, r: .014, a: .8, c: [.75, .58, .36] }); };

/* ---------- mémoire ---------- */
const NEUF = () => ({ v: 1, etape: 'debut', pieces: 0, actifs: 0, bati: { puits: 0, auberge: 0, tour: 0 }, feu: 0, moment: 'nuit', gens: ['isaure'], casse: null, choix: {}, vu: {} });
function garder() { try { localStorage.setItem(PARTAGE, JSON.stringify(monde.etat)); } catch { /* navigation privée : on joue sans mémoire */ } }
function relire() { try { const e = JSON.parse(localStorage.getItem(PARTAGE)); if (e && e.v === 1) return { ...NEUF(), ...e }; } catch { /* rien à relire */ } return NEUF(); }
const reglages = (() => { let r = {}; try { r = JSON.parse(localStorage.getItem(PARTAGE + '-r')) || {}; } catch { /* rien */ } return { son: false, texte: false, calme: matchMedia('(prefers-reduced-motion: reduce)').matches, ...r }; })();
function garderReglages() { try { localStorage.setItem(PARTAGE + '-r', JSON.stringify(reglages)); } catch { /* rien */ } }
