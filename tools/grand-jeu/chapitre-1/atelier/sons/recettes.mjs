/* Chapitre 1, le son : les recettes. Tout est calculé ici ; aucun enregistrement, aucune voix, aucun service n'entre dans ces sons.
   Les notes restent celles de la palette : ré pour le village, mi bémol grave pour ce qui efface, le reste dans l'accord de ré majeur. */
import { HZ, ech, hasard, vide, bruit, passe, melange, poser, vague, rampe, filtre, modes, eclat, bords } from "./synthese.mjs";
import { midi, bosse, lieu, dansLieu, bulle, nuee, frotte, grains, poutre, chute, pincee, lame } from "./matieres.mjs";

const TAU = Math.PI * 2;
/** Un traitement dont l'état se raccorde : deux tours, le second gardé. */
const tour = (x, f) => { const d = new Float32Array(x.length * 2); d.set(x); d.set(x, x.length); return f(d).slice(x.length); };
const force = (x, g) => passe(x, typeof g === "function" ? (v, t) => v * g(t) : (v) => v * g);
/** Un choc très bref arrondi en douceur : il garde son mordant sans crête inutile. */
const mordre = (x, k = 2) => { const m = x.reduce((a, v) => Math.max(a, Math.abs(v)), 1e-9); return passe(x, (v) => (m * Math.tanh((k * v) / m)) / Math.tanh(k)); };
/** Des instants répartis sur un tour, irréguliers, dont le dernier rejoint exactement le premier. */
function rythme(s, pas, desordre, r) { const n = Math.round(s / pas), e = Array.from({ length: n }, () => 1 + desordre * r.bruit()), t = e.reduce((a, b) => a + b, 0); let a = r() * pas; return e.map((v) => { const d = a; a += (v * s) / t; return d % s; }); }
/** Un bruit modelé : filtre en bande dont la coupure bouge, puis force. */
const air = (s, r, f, q, g) => force(filtre(bruit(s, r), "bande", f, q), g);

// Quatre lieux : le lac de nuit et ses montagnes, la même chose loin dans la brume, la rive sans écho, une cour de pierre.
const LAC = lieu(501, { t60: 2.1, clair: 0.3, retard: 0.03, monte: 0.08, echos: [[0.62, 0.8, 900, 0.05], [1.05, 0.55, 620, 0.09], [1.62, 0.3, 420, 0.14]] });
const BRUME = lieu(502, { t60: 2.9, clair: 0.22, retard: 0.05, monte: 0.16, echos: [[0.85, 0.6, 520, 0.12], [1.5, 0.4, 380, 0.18]] });
const RIVE = lieu(504, { t60: 1.3, clair: 0.4, retard: 0.02, monte: 0.05 });
const COUR = lieu(503, { t60: 0.55, clair: 0.5, retard: 0.006, monte: 0.012 });

/* ---- Fonds ---- */

function grillons() {
  const s = 12, r = hasard(211), y = vide(s);
  /** Une impulsion : l'aile frotte, la note descend un peu, la fin est plus nette que le début. */
  const impulsion = (dans, a, f, d, g) => { let p = 0; const n = ech(d); for (let i = 0; i < n; i++) { const u = i / n; p += (TAU * f * (1.012 - 0.03 * u)) / HZ; dans[(ech(a) + i) % dans.length] += g * Math.sin(Math.PI * u ** 1.4) ** 1.2 * (Math.sin(p) + 0.05 * Math.sin(2 * p)); } };
  // [note, coups par cri, écart entre coups, écart entre cris, force, part du lieu, voile, silence]
  for (const [f, coups, ecart, pas, g, loin, voile, seuil] of [
    [4310, 3, 0.036, 0.47, 0.5, 0.25, 7000, 0.3], [4690, 4, 0.031, 0.39, 0.2, 0.5, 5600, 0.42], [4120, 3, 0.04, 0.55, 0.1, 0.8, 4800, 0.25], [4480, 3, 0.034, 0.43, 0.075, 0.9, 4600, 0.2],
  ]) {
    const x = vide(s), la = vague(s, r, 3);
    for (const a of rythme(s, pas, 0.07, r)) { const p = rampe(la(a), seuil, seuil + 0.12); if (p < 0.05) continue; for (let c = 0; c < coups; c++) impulsion(x, a + c * ecart * r.entre(0.97, 1.03), f * r.entre(0.997, 1.003), 0.021, g * p * (0.6 + 0.4 * (c / (coups - 1))) * r.entre(0.85, 1)); }
    const z = dansLieu(tour(x, (d) => filtre(d, "bas", voile)), RIVE, { sec: 1 - loin * 0.6, part: loin * 0.9, tourne: true });
    for (let i = 0; i < y.length; i++) y[i] += z[i];
  }
  // Deux grillons d'Italie, plus bas et plus doux, dans les herbes du bord : de longues notes qui roulent.
  for (const [f, pas, g] of [[2790, 2, 0.07], [2655, 2.4, 0.045]]) {
    const x = vide(s);
    for (const a of rythme(s, pas, 0.16, r)) { const d = r.entre(0.55, 0.95), n = Math.round(d * 54); for (let c = 0; c < n; c++) impulsion(x, a + c / 54, f, 0.0165, g * Math.sin(Math.PI * ((c + 0.6) / (n + 0.2))) ** 0.5 * r.entre(0.88, 1)); }
    const z = dansLieu(x, RIVE, { sec: 0.7, part: 0.4, tourne: true });
    for (let i = 0; i < y.length; i++) y[i] += z[i];
  }
  // La prairie entière, très loin : une nappe à peine posée.
  const nappe = vague(s, r, 5);
  return melange([y, 1], [tour(bruit(s, r), (d) => force(filtre(filtre(d, "bande", 4350, 9), "bande", 4350, 5), (t) => 0.5 + 0.5 * nappe(t))), 0.05], [tour(bruit(s, r), (d) => filtre(d, "bande", 420, 0.5)), 0.012]);
}

/** Un coassement : la gorge bat, chaque battement fait sonner le sac de la grenouille. */
function coasse(r, { duree, de, vers, sac, gonfle = 0.35, rauque = 0.1 }) {
  return force(frotte(duree + 0.06, r, (t) => de + (vers - de) * (t / duree), (t) => (t < duree ? Math.sin(Math.PI * Math.min(1, t / duree) ** gonfle) ** 0.7 + 0.05 : 0), sac, { desordre: rauque, souffle: 0.2 }), (t) => 1 - rampe(t, duree, duree + 0.05));
}
function grenouilles() {
  const s = 14, r = hasard(223), pres = vide(s), loin = vide(s), seuls = vide(s);
  const rieuse = (dans, a, n, g) => { for (let i = 0; i < n; i++) poser(dans, coasse(r, { duree: 0.085 + 0.02 * r(), de: 88, vers: 104, sac: [[830 + 14 * i, 7, 1], [1720 + 25 * i, 8, 0.75], [2580, 7, 0.32]] }), a + i * 0.148 + r.entre(-0.008, 0.008), g * (0.55 + 0.45 * Math.sin((Math.PI * (i + 0.7)) / n)), true); };
  const verte = (dans, a, g) => poser(dans, coasse(r, { duree: r.entre(0.36, 0.46), de: 34, vers: 52, sac: [[610, 6, 1], [1290, 7, 0.7], [2150, 6, 0.3]], gonfle: 0.6 }), a, g, true);
  const grave = (dans, a, g) => poser(dans, coasse(r, { duree: r.entre(0.55, 0.72), de: 98, vers: 84, sac: [[262, 5, 1], [505, 6, 0.8], [1010, 6, 0.28]], gonfle: 0.7, rauque: 0.05 }), a, g, true);
  // L'alyte, le petit crapaud des lacs de montagne : une note de flûte, seule. Ici un ré et un fa dièse, dans l'accord du village.
  const alyte = (dans, a, n, g) => { let p = 0; const f = midi(n); poser(dans, passe(vide(0.2), (_, t) => { p += (TAU * f * (1 + 0.012 * rampe(t, 0, 0.05))) / HZ; return (Math.sin(p) + 0.07 * Math.sin(2 * p)) * Math.min(1, t / 0.014) * Math.exp(-Math.max(0, t - 0.06) * 34); }), a, g, true); };
  rieuse(pres, 0.5, 6, 0.8); verte(pres, 1.75, 0.8); verte(pres, 2.35, 0.55); grave(loin, 3.05, 1); rieuse(loin, 3.9, 4, 0.55);
  alyte(seuls, 5.35, 86, 0.075); alyte(seuls, 6.55, 90, 0.042); // les autres se taisent : on entend le petit crapaud
  verte(pres, 7.75, 0.85); rieuse(pres, 8.35, 5, 0.75); grave(loin, 9.3, 0.9); verte(loin, 9.95, 0.6);
  alyte(seuls, 11.3, 86, 0.07); alyte(seuls, 12.1, 90, 0.04); grave(loin, 12.75, 0.45);
  return melange([dansLieu(pres, RIVE, { sec: 0.85, part: 0.3, tourne: true }), 1], [dansLieu(tour(loin, (d) => filtre(d, "bas", 2600)), RIVE, { sec: 0.55, part: 0.6, tourne: true }), 1.05], [dansLieu(seuls, RIVE, { sec: 0.8, part: 0.22, tourne: true }), 0.65]);
}

function clapot() {
  const s = 14, r = hasard(227), eau = vide(s), bois = vide(s), fines = vide(s);
  const vagues = [[0.4, 0.8], [2.1, 0.5], [3.3, 1], [5.2, 0.62], [6.5, 0.42], [7.9, 0.95], [9.9, 0.55], [11.1, 0.8], [12.7, 0.45]];
  for (const [a, g] of vagues) {
    const d = 1.1 + 0.5 * g;
    // La petite vague glisse sur les galets, puis se retire entre eux.
    poser(eau, air(d, r, (t) => 330 + 620 * bosse(t, 0, 0.45, d) * g, 1.1, (t) => bosse(t, 0, 0.46, d * 0.85) ** 1.6), a, 0.6 * g, true);
    poser(eau, air(d + 0.4, r, (t) => 1900 + 700 * t, 0.9, (t) => bosse(t, 0.15, 0.7, d + 0.35) ** 2), a, 0.075 * g, true);
    nuee(fines, r, { de: a + 0.15, a: a + d + 0.5, combien: Math.round(210 * g), rayon: [0.8, 6.5], loi: 1.05, densite: (t) => bosse(t - a, 0.05, 0.55, d + 0.45), force: () => 0.3 * g, tourne: true });
    grains(fines, r, { de: a + 0.3, a: a + d, combien: Math.round(16 * g), hauteur: [1500, 3600], q: 5, eteint: [0.006, 0.016], force: () => 0.22 * g, tourne: true });
    // Sous le ponton, l'eau enferme de l'air contre les planches : glop.
    for (let i = 0, n = 2 + Math.round(2.6 * g * r()); i < n; i++) bulle(bois, a + 0.5 + i * r.entre(0.14, 0.32), r.entre(6.5, 13), 0.6 * g * r.entre(0.5, 1), r.entre(0.05, 0.13), true);
  }
  // Entre les vagues, l'eau ne s'arrête jamais tout à fait.
  nuee(fines, r, { de: 0, a: s, combien: 170, rayon: [0.9, 6.5], loi: 1, force: () => 0.12, tourne: true });
  for (const [a, f, g] of [[4.4, 176, 0.25], [10.7, 158, 0.3]]) poser(bois, poutre(0.35, f, 0.16, 0.5), a, g, true);
  const creux = tour(bois, (d) => melange([d, 0.8], [filtre(d, "bande", 205, 5), 1], [filtre(d, "bande", 330, 6), 0.8]));
  const fond = vague(s, r, 6), large = tour(bruit(s, r), (d) => force(filtre(filtre(d, "bas", 420), "haut", 120), (t) => 0.6 + 0.4 * fond(t)));
  return melange([dansLieu(melange([eau, 0.9], [fines, 1]), COUR, { sec: 0.9, part: 0.13, tourne: true }), 1], [dansLieu(creux, COUR, { sec: 0.8, part: 0.3, tourne: true }), 0.62], [large, 0.1]);
}

function gris() {
  const s = 10, r = hasard(229), mib = 77.8, y = vide(s), serre = vague(s, r, 4), archet = tour(bruit(s, r), (d) => filtre(d, "bas", 24)), haut = archet.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  // Un mi bémol très grave, frotté comme une corde énorme. Toutes les hauteurs font un nombre entier de tours en dix secondes. Le ré voisin le fait battre.
  for (const [f, g] of [[mib / 2, 0.5], [mib, 1], [mib + 0.4, 0.7], [73.4, 0.34], [mib * 2, 0.42], [mib * 2 - 0.7, 0.36]]) for (let h = 1; h <= 9; h++) {
    if (f * h > 760) break;
    const w = (TAU * Math.round(f * h * s)) / s, p = r() * TAU, a = g / h ** 0.85;
    for (let i = 0; i < y.length; i++) y[i] += a * Math.sin(p + (w * i) / HZ);
  }
  // L'archet appuie, puis glisse : la force et la clarté bougent ensemble.
  const corde = tour(passe(y, (v, t, i) => v * (0.45 + 0.55 * serre(t)) * (1 + (0.95 * archet[i]) / haut)), (d) => filtre(d, "bas", (t) => 190 + 620 * serre(t) ** 1.5, 0.8));
  // Le grain de l'archet : du bruit serré autour des mêmes notes.
  const grain = tour(bruit(s, r), (d) => melange([filtre(filtre(d, "bande", mib * 2, 16), "bande", mib * 2, 9), 3.4], [filtre(filtre(d, "bande", mib * 4, 22), "bande", mib * 4, 10), 3], [filtre(filtre(d, "bande", mib * 6, 26), "bande", mib * 6, 10), 2]));
  // Le souffle froid : deux longues respirations par tour, sans rien d'aigu.
  const souffle = (t) => 0.5 - 0.5 * Math.cos((TAU * 2 * t) / s), froid = tour(bruit(s, r), (d) => force(filtre(filtre(d, "bande", (t) => 380 + 420 * souffle(t), 1.5), "bas", 1300), (t) => 0.16 + 0.84 * souffle(t) ** 1.6));
  const creux = tour(bruit(s, r), (d) => filtre(filtre(d, "bas", 95), "haut", 32));
  return dansLieu(melange([corde, 0.2], [grain, 0.6], [froid, 1.15], [creux, 0.5]), BRUME, { sec: 0.8, part: 0.22, tourne: true });
}

/* ---- Le héron géant ---- */

function pasGeantSec() {
  const s = 4, r = hasard(233), y = vide(s), eau = vide(s), T = 2.62;
  // 1. La vase tient la patte, puis cède : une cavité s'ouvre, sa note monte.
  const cede = (t) => bosse(t, 0.02, 0.62, 1.15);
  poser(y, frotte(1.2, r, (t) => 19 + 34 * rampe(t, 0, 1), (t) => cede(t), [[118, 3, 1], [212, 4, 0.8], [365, 4, 0.55], [690, 3, 0.25]], { desordre: 0.3, souffle: 0.6 }), 0, 0.85);
  poser(y, air(1.3, r, (t) => 150 + 620 * rampe(t, 0.1, 1.05), 2.2, (t) => cede(t) ** 1.4), 0, 0.5);
  for (let i = 0; i < 13; i++) { const u = i / 12; bulle(y, 0.16 + 0.88 * u + r.entre(-0.03, 0.03), 26 - 15 * u, 0.5 * (0.4 + Math.sin(Math.PI * u)), r.entre(0.05, 0.15)); }
  // 2. L'eau quitte la patte : un rideau, puis des filets, puis des gouttes qui tombent de haut.
  const rideau = (t) => rampe(t, 0.45, 0.9) * Math.exp(-Math.max(0, t - 0.95) * 2.9);
  poser(eau, air(3, r, (t) => 3400 - 900 * rampe(t, 0.8, 2.4), 0.5, (t) => rideau(t) ** 1.3), 0, 0.17);
  nuee(eau, r, { de: 0.45, a: 2.7, combien: 780, rayon: [0.55, 4.2], loi: 1.5, densite: rideau, force: () => 0.34 });
  nuee(eau, r, { de: 0.6, a: 2.5, combien: 60, rayon: [3, 9], loi: 1, densite: rideau, force: () => 0.3, monte: [0.05, 0.15] });
  for (const [a, mm, g] of [[1.52, 3.4, 0.5], [1.79, 2.6, 0.42], [1.93, 4.4, 0.6], [2.17, 3, 0.45], [2.31, 5.2, 0.6], [2.47, 2.4, 0.35]]) { bulle(eau, a, mm, g, 0.15); bulle(eau, a + 0.012, mm * 0.62, g * 0.5, 0.12); poser(eau, eclat(0.03, 3600, 0.8, 0.012, r), a - 0.006, g * 0.5); }
  // Tout se tait presque. La patte passe au-dessus de l'eau, l'air bouge.
  poser(y, air(0.75, r, (t) => 130 + 190 * bosse(t, 0, 0.45, 0.72), 1.2, (t) => bosse(t, 0, 0.5, 0.68) ** 1.6), T - 0.62, 0.5);
  // 3. Elle se repose. Le sol le dit avant l'eau : un poids énorme, puis la gerbe, puis les vagues.
  const masse = (d, f, k) => air(d, r, (t) => f * (0.55 + 0.45 * Math.exp(-t * 6)), 0.9, (t) => Math.min(1, t / 0.006) * Math.exp(-t * k));
  poser(y, chute(0.9, 112, 41, 17, 0.6, 1.9), T, 0.72); poser(y, masse(1.35, 84, 4.6), T, 6.5);
  poser(y, chute(0.5, 104, 48, 20, 0.35, 1.4), T + 0.19, 0.26); poser(y, masse(0.9, 105, 7), T + 0.19, 2.6); // les doigts s'étalent
  poser(y, air(1.2, r, (t) => 420 + 260 * t, 0.9, (t) => bosse(t, 0.1, 0.5, 1.05) ** 1.4), T + 0.18, 0.55); // la vague s'en va
  poser(y, modes(0.9, [[64, 0.9, 0.8], [97, 1, 0.6], [148, 1, 0.42], [231, 0.95, 0.3], [352, 0.75, 0.22], [540, 0.5, 0.15]], 0.003), T + 0.006, 0.68);
  poser(y, air(1.35, r, (t) => 760 * Math.exp(-t * 2.6) + 170, 0.55, (t) => rampe(t, 0, 0.1) * Math.exp(-t * 3.4)), T, 2.7);
  poser(eau, air(1.35, r, (t) => 2900 - 900 * t, 0.5, (t) => rampe(t, 0.03, 0.24) * Math.exp(-t * 3.6)), T, 0.72);
  nuee(eau, r, { de: T + 0.05, a: 3.95, combien: 520, rayon: [0.7, 7], loi: 1.25, densite: (t) => bosse(t - T, 0.03, 0.24, 1.3), force: () => 0.4 });
  for (let i = 0; i < 9; i++) bulle(y, T + 0.09 + 0.55 * r() ** 1.3, r.entre(12, 27), 0.55, r.entre(0.04, 0.13));
  poser(y, passe(grainsDe(r, 0.5, 60, [500, 2100]), (v, t) => v * Math.exp(-t * 6)), T + 0.05, 0.5); // les galets s'enfoncent
  return { y, eau };
}
const grainsDe = (r, s, combien, hauteur, plus = {}) => { const y = vide(s); grains(y, r, { de: 0, a: s * 0.9, combien, hauteur, ...plus }); return y; };
function pasGeant() {
  const { y, eau } = pasGeantSec();
  return bords(dansLieu(melange([y, 1], [eau, 0.8]), LAC, { sec: 1, part: 0.24 }), 0.01, 0.35);
}
function pasGeantLoin() {
  const { y, eau } = pasGeantSec(), voile = (x, f) => filtre(filtre(x, "bas", f), "bas", f * 1.3);
  // De loin, on devine l'eau qui coule, mais c'est le poids qu'on entend.
  return bords(dansLieu(force(melange([filtre(voile(y, 620), "haut", 78), 0.9], [filtre(voile(y, 700), "bande", 460, 0.7), 1.5], [voile(eau, 1500), 0.85]), (t) => 0.42 + 0.58 * rampe(t, 2.4, 2.6)), BRUME, { sec: 0.5, part: 0.6 }), 0.05, 0.6);
}

function bec() {
  const s = 2.5, r = hasard(239), x = vide(s);
  /** Deux longues pièces creuses qui se ferment : le bout touche, puis la longueur, puis un petit rebond. */
  const claque = (g, h) => {
    const y = vide(0.4), creux = (k) => modes(0.38, [[148, 0.5, 0.1], [262, 0.9, 0.095], [418, 1, 0.08], [668, 0.95, 0.06], [1042, 0.8, 0.042], [1610, 0.55, 0.026], [2480, 0.3, 0.015]].map(([f, a, t]) => [f * h * k * r.entre(0.985, 1.015), a, t]), 0.0009);
    poser(y, creux(1.09), 0, 0.5); poser(y, creux(1), 0.0085, 1); poser(y, creux(0.985), 0.047, 0.2);
    poser(y, eclat(0.03, 2300, 0.7, 0.008, r), 0, 0.6); poser(y, eclat(0.04, 1150, 0.8, 0.016, r), 0.0085, 0.8);
    return force(y, g);
  };
  // Lent, puis un dernier coup plus lourd. Le silence entre deux coups laisse revenir la montagne.
  [[0.02, 0.72, 1.05], [0.36, 0.8, 1.02], [1, 1, 0.94]].forEach(([a, g, h]) => poser(x, claque(g, h), a));
  const pan = lieu(541, { t60: 1.3, traine: 0.45, clair: 0.32, retard: 0.02, monte: 0.03, echos: [[0.47, 1.1, 1700, 0.012], [0.79, 0.68, 1050, 0.028], [1.27, 0.4, 750, 0.045]] });
  return bords(dansLieu(mordre(x, 2.2), pan, { sec: 1, part: 0.24 }), 0.0006, 0.5);
}

function aile() {
  const s = 2.5, r = hasard(241), descend = (t) => bosse(t, 0.12, 0.72, 1.25), remonte = (t) => bosse(t, 1.25, 1.62, 2.15), plume = vague(s, r, 38);
  // L'aile pousse : l'air se comprime, passe entre les plumes, puis retombe derrière elle.
  const masse = air(s, r, (t) => 95 + 330 * descend(t) ** 1.5, 0.75, (t) => descend(t) ** 1.8 + 0.34 * remonte(t));
  const plumes = air(s, r, (t) => 620 + 1050 * descend(t) + 300 * remonte(t), 0.8, (t) => (descend(t) ** 2.6 + 0.6 * remonte(t) ** 1.4) * (0.45 + 0.55 * plume(t)));
  // Les grandes plumes vibrent quand la pression lâche.
  const vibre = frotte(s, r, (t) => 24 + 20 * descend(t), (t) => bosse(t, 0.5, 0.86, 1.25) + 0.3 * bosse(t, 1.3, 1.6, 1.95), [[175, 3, 1], [390, 3, 0.7], [860, 3, 0.4]], { desordre: 0.22, souffle: 0.8 });
  let p = 0;
  const pression = passe(vide(s), (_, t) => { p += (TAU * (34 + 26 * descend(t))) / HZ; return Math.sin(p) * bosse(t, 0.4, 0.78, 1.3) ** 1.5; });
  const remous = air(s, r, (t) => 260 - 90 * t, 0.7, (t) => bosse(t, 0.8, 1.15, 2.3) ** 1.3 * (0.6 + 0.4 * plume((t * 0.4) % s)));
  return bords(dansLieu(melange([masse, 2], [plumes, 0.5], [vibre, 0.7], [pression, 0.2], [remous, 0.75]), LAC, { sec: 1, part: 0.13 }), 0.04, 0.4);
}

function cri() {
  const s = 3, r = hasard(251), x = vide(s);
  /** Une gorge très longue et sèche : un battement qui s'enroue, une octave cassée en dessous, trois résonances qui se ferment, et un reste de chant. */
  const gorge = (duree, haut, bas, g) => {
    const y = vide(duree + 0.1), tremble = filtre(bruit(duree + 0.1, r), "bas", 55), rale = filtre(bruit(duree + 0.1, r), "bas", 3000);
    const ton = (t) => { const u = Math.min(1, t / duree); return bas + (haut - bas) * (1 - rampe(u, 0.12, 0.95)) - (haut - bas) * 0.5 * (1 - rampe(u, 0, 0.1)); };
    let p = 0, tours = 0, force1 = 1, ecart = 1, q = 0;
    for (let i = 0; i < y.length; i++) {
      const t = i / HZ, u = Math.min(1, t / duree);
      p += (ton(t) * ecart * (1 + 1.5 * tremble[i])) / HZ; if (p >= 1) { p -= 1; tours++; force1 = r.entre(0.45, 1); ecart = 1 + 0.085 * r.bruit(); }
      q += (TAU * (41 - 17 * u)) / HZ; // la gorge roule : fort à l'attaque, puis quand la voix se casse
      const casse = tours % 2 ? 1 - 0.7 * rampe(u, 0.22, 0.6) : 1, roule = 1 - (0.75 * (1 - rampe(u, 0.02, 0.24)) + 0.5 * bosse(u, 0.35, 0.62, 1)) * (0.5 + 0.5 * Math.sin(q)), batt = Math.exp(-p * 9) * (1 - Math.exp(-p * 90));
      y[i] = (batt * casse * force1 * 1.5 + rale[i] * 3 * (0.12 + 0.88 * Math.exp(-p * 5)) * (0.5 + 0.5 * rampe(u, 0.3, 1))) * roule * rampe(t, 0, 0.04) * (1 - rampe(u, 0.5, 1)) ** 1.1;
    }
    const f = (t) => rampe(t / duree, 0.05, 1), sec = filtre(y, "haut", 120);
    const z = melange([filtre(sec, "bande", (t) => 700 - 200 * f(t), 4), 1], [filtre(sec, "bande", (t) => 1320 - 340 * f(t), 6), 1], [filtre(sec, "bande", (t) => 2280 - 400 * f(t), 6), 0.6], [filtre(sec, "bande", (t) => 4 * ton(t), 22), 0.8], [filtre(sec, "bas", 320), 0.22]);
    return passe(z, (v) => Math.tanh(v * 2) * g);
  };
  // Un long appel qui descend du fa dièse au ré, puis un second, plus court, qui tombe jusqu'au si : personne n'a répondu.
  poser(x, gorge(0.95, midi(54), midi(50), 1), 0.05); poser(x, gorge(0.55, midi(52), midi(47), 0.42), 1.42);
  const pan = lieu(557, { t60: 2.6, clair: 0.36, retard: 0.03, monte: 0.07, echos: [[0.74, 0.6, 1300, 0.04], [1.21, 0.4, 850, 0.08]] });
  return bords(dansLieu(filtre(x, "bas", 3000), pan, { sec: 0.8, part: 0.34 }), 0.02, 0.7);
}

/* ---- Le feu ---- */

function souffleBraise() {
  const s = 1.6, r = hasard(257), y = vide(s), b = (t) => rampe(t, 0.02, 0.26) * (1 - rampe(t, 0.55, 0.98)), tourbillon = vague(s, r, 26);
  // Les lèvres : un filet d'air, une bouche presque fermée derrière.
  const bouche = melange([air(s, r, (t) => 760 + 260 * b(t), 2.2, b), 0.9], [air(s, r, 1750, 1.3, (t) => b(t) ** 1.5), 0.42], [air(s, r, 3300, 0.9, (t) => b(t) ** 2), 0.13], [air(s, r, 230, 0.7, (t) => b(t) ** 1.6 * (0.3 + 0.7 * tourbillon(t))), 0.5]);
  // Les braises répondent un peu après : elles rougissent, elles grésillent.
  const rougit = (t) => rampe(t, 0.22, 0.7) * Math.exp(-Math.max(0, t - 0.78) * 3.4);
  grains(y, r, { de: 0.2, a: 1.5, combien: 120, hauteur: [1500, 5200], densite: rougit, force: () => 1.1, rare: 2.6 });
  grains(y, r, { de: 0.4, a: 1.45, combien: 7, hauteur: [700, 1300], q: 3, eteint: [0.01, 0.022], densite: rougit, force: () => 0.9, rare: 1 });
  poser(y, air(s, r, (t) => 260 + 180 * rougit(t), 0.7, (t) => rougit(t) ** 1.3 * (0.6 + 0.4 * tourbillon(t))), 0, 0.42);
  return bords(dansLieu(melange([bouche, 0.5], [y, 1]), COUR, { sec: 1, part: 0.08 }), 0.01, 0.2);
}
function embrase() {
  const s = 2.2, r = hasard(263), y = vide(s), flamme = vague(s, r, 26);
  const prend = (t) => rampe(t, 0.03, 0.17) * Math.exp(-Math.max(0, t - 0.17) * 4.6), tient = (t) => rampe(t, 0.1, 0.5) * (1 - 0.45 * rampe(t, 0.7, 2.1));
  poser(y, chute(0.4, 92, 50, 14, 0.3, 1.2), 0.075, 0.42); poser(y, air(0.8, r, (t) => 85 + 60 * Math.exp(-t * 8), 0.9, (t) => rampe(t, 0, 0.05) * Math.exp(-t * 7)), 0.06, 3.6);
  poser(y, air(s, r, (t) => 190 + 720 * prend(t), 0.6, (t) => prend(t) ** 1.2), 0, 2.1);
  poser(y, air(s, r, (t) => 900 + 1500 * prend(t), 0.6, (t) => prend(t) ** 1.7), 0, 0.42);
  // Puis la flamme bat, au même souffle que le feu de la palette.
  poser(y, air(s, r, (t) => 300 + 260 * flamme(t), 0.65, (t) => tient(t) * (0.2 + 0.8 * flamme(t) ** 1.3)), 0, 0.62);
  grains(y, r, { de: 0.05, a: 2.1, combien: 190, hauteur: [1100, 5200], densite: (t) => Math.max(prend(t), 0.4 * tient(t)), force: () => 1.7, rare: 3 });
  for (let i = 0; i < 7; i++) { const f = r.entre(420, 880); poser(y, melange([modes(0.12, [[f, 1, 0.05], [f * 1.62, 0.6, 0.035], [f * 2.7, 0.35, 0.02]]), 0.9], [eclat(0.05, 2600, 0.8, 0.02, r), 1.5]), 0.16 + 1.7 * r() ** 1.2, r.entre(0.3, 0.75)); }
  return bords(dansLieu(mordre(y, 1.6), COUR, { sec: 1, part: 0.12 }), 0.01, 0.45);
}
function lanterne() {
  const s = 0.8, r = hasard(269), y = vide(s), prend = (t) => rampe(t, 0.12, 0.2) * Math.exp(-Math.max(0, t - 0.2) * 8);
  poser(y, force(frotte(0.14, r, (t) => 240 + 500 * t, (t) => Math.sin((Math.PI * t) / 0.14), [[2300, 2, 1], [4100, 2, 0.7]], { desordre: 0.5, souffle: 1 }), 0.5), 0.005);
  poser(y, air(s, r, (t) => 480 + 1500 * prend(t), 0.8, prend), 0, 1.1);
  poser(y, air(s, r, 420, 1, (t) => rampe(t, 0.2, 0.34) * (1 - rampe(t, 0.5, 0.78)) * (0.7 + 0.3 * Math.sin(TAU * 11 * t))), 0, 0.42);
  grains(y, r, { de: 0.12, a: 0.6, combien: 16, hauteur: [2400, 5200], densite: prend, force: () => 0.5 });
  poser(y, modes(0.24, [[1480, 0.5, 0.13], [2510, 1, 0.16], [3890, 0.6, 0.1], [5200, 0.3, 0.06]]), 0.53, 0.1); // le verre se referme
  poser(y, modes(0.1, [[420, 1, 0.05], [760, 0.6, 0.03]]), 0.528, 0.12);
  return bords(dansLieu(y, COUR, { sec: 1, part: 0.07 }), 0.002, 0.12);
}

/** Un cœur, entendu de l'intérieur : deux coups sourds. Le grave ne sort pas d'un téléphone : on ajoute de la peau, de 250 à 800 Hz. */
function coeur() {
  const s = 0.6, r = hasard(283), y = vide(s);
  for (const [a, g, k] of [[0.02, 1, 1], [0.27, 0.66, 1.13]]) {
    poser(y, modes(0.36, [[58, 0.5, 0.15], [92, 0.6, 0.12], [150, 0.7, 0.10], [236, 0.9, 0.085], [372, 1, 0.07], [560, 0.7, 0.05], [820, 0.35, 0.032]].map(([f, q, t]) => [f * k, q, t]), 0.006), a, g);
    poser(y, air(0.14, r, 520 * k, 1.1, (t) => bosse(t, 0, 0.02, 0.13)), a, g * 0.6);
  }
  return bords(mordre(y, 1.8), 0.004, 0.12);
}
/** Une flamme qu'on étouffe : elle s'écrase, siffle une fois, et il n'en reste qu'un grain de cendre. */
function eteint() {
  const s = 0.9, r = hasard(287), y = vide(s);
  poser(y, air(s, r, (t) => 1900 * Math.exp(-t * 5) + 260, 0.9, (t) => bosse(t, 0, 0.05, 0.42)), 0, 1);
  poser(y, chute(0.7, 420, 96, 5, 0.22), 0.01, 0.42);
  grains(y, r, { de: 0.2, a: 0.8, combien: 14, hauteur: [900, 2600], densite: (t) => 1 - rampe(t, 0.3, 0.8), force: () => 0.4 });
  return bords(dansLieu(y, BRUME, { sec: 1, part: 0.22 }), 0.003, 0.3);
}

/* ---- Le puits ---- */

function manivelle() {
  const s = 1.5, r = hasard(271), y = vide(s);
  // Un tour : le bois force deux fois, le fer se plaint une fois, la chaîne monte maillon par maillon.
  for (const [a, d, de, vers, g] of [[0.05, 0.56, 62, 108, 1], [0.8, 0.5, 70, 96, 0.72]]) poser(y, frotte(d, r, (t) => de + (vers - de) * Math.sin((Math.PI * t) / d), (t) => Math.sin((Math.PI * t) / d) ** 0.8, [[330, 7, 1], [642, 9, 0.9], [1180, 9, 0.5], [2050, 7, 0.2]], { desordre: 0.09 }), a, 0.62 * g, true);
  let p = 0;
  const fer = passe(vide(0.34), (_, t) => { const u = t / 0.34; p += (TAU * (742 + 120 * Math.sin(Math.PI * u) + 9 * Math.sin(TAU * 31 * t))) / HZ; return (Math.sin(p) + 0.5 * Math.sin(2 * p) + 0.3 * Math.sin(3 * p)) * Math.sin(Math.PI * u) ** 1.6 * (0.7 + 0.3 * Math.sin(TAU * 43 * t)); });
  poser(y, fer, 0.42, 0.085, true);
  for (let i = 0; i < 6; i++) { const f = r.entre(0.94, 1.06), a = i * 0.25 + 0.03 + r.entre(-0.018, 0.018); for (const [d, g] of [[0, 1], [r.entre(0.018, 0.035), 0.45]]) poser(y, melange([modes(0.13, [[1240 * f, 0.6, 0.05], [2130 * f, 1, 0.075], [3370 * f, 0.7, 0.05], [4820 * f, 0.4, 0.03]]), 0.2], [eclat(0.02, 2600, 0.9, 0.007, r), 0.35]), a + d, g * r.entre(0.6, 1), true); }
  poser(y, poutre(0.3, 128, 0.15, 0.5), 0.71, 0.5, true); poser(y, poutre(0.2, 152, 0.1, 0.4), 1.38, 0.22, true);
  return dansLieu(y, COUR, { sec: 1, part: 0.16, tourne: true });
}
function seau() {
  const s = 2.5, r = hasard(277), y = vide(s), eau = vide(s), verse = (t) => rampe(t, 0.3, 0.52) * Math.exp(-Math.max(0, t - 0.62) * 2.5) * (0.6 + 0.4 * Math.sin(TAU * 1.7 * t));
  // Le seau cogne la margelle : bois cerclé de fer, plein, donc sourd.
  for (const [a, g] of [[0.12, 1], [0.27, 0.45]]) { poser(y, melange([poutre(0.4, 142, 0.17, 0.5), 0.9], [modes(0.3, [[236, 1, 0.13], [388, 0.7, 0.1]]), 0.8], [modes(0.3, [[1130, 0.4, 0.13], [1890, 0.5, 0.1], [3020, 0.3, 0.06]]), 0.18], [eclat(0.05, 1300, 0.7, 0.018, r), 0.9]), a, g * 0.72); }
  poser(y, frotte(0.3, r, (t) => 80 + 60 * t, (t) => Math.sin((Math.PI * t) / 0.3), [[520, 7, 1], [1080, 8, 0.6]]), 0, 0.22);
  // L'eau balance, passe par-dessus le bord et claque sur la pierre.
  for (let i = 0; i < 16; i++) bulle(eau, 0.24 + 0.9 * r() ** 1.2, r.entre(6, 17), 0.5, r.entre(0.04, 0.14));
  poser(eau, air(s, r, (t) => 640 + 900 * verse(t), 0.6, (t) => verse(t) ** 1.2), 0, 0.85);
  poser(eau, air(s, r, 3300, 0.55, (t) => verse(t - 0.05) ** 1.5), 0, 0.3);
  nuee(eau, r, { de: 0.3, a: 2.1, combien: 480, rayon: [0.6, 5.5], loi: 1.3, densite: verse, force: () => 0.4 });
  for (const [a, mm] of [[1.45, 3.6], [1.7, 2.7], [1.98, 4.1], [2.14, 3.1]]) { bulle(eau, a, mm, 0.32, 0.15); poser(eau, eclat(0.02, 3300, 0.9, 0.009, r), a - 0.005, 0.2); }
  return bords(dansLieu(melange([y, 1], [eau, 0.8]), COUR, { sec: 1, part: 0.2 }), 0.004, 0.35);
}
function corde() {
  const s = 0.9, r = hasard(281), y = vide(s), tire = (t) => bosse(t, 0.02, 0.42, 0.84);
  poser(y, frotte(s, r, (t) => 74 + 150 * rampe(t, 0.05, 0.5) - 80 * rampe(t, 0.52, 0.85), (t) => tire(t) ** 0.8, [[470, 9, 1], [905, 11, 1], [1620, 11, 0.7], [2700, 8, 0.3]], { desordre: 0.07, souffle: 0.12 }), 0, 1);
  poser(y, air(s, r, (t) => 1500 + 900 * tire(t), 1, (t) => tire(t) ** 1.5), 0, 0.09); // le chanvre glisse dans la main
  poser(y, modes(0.12, [[260, 1, 0.05], [430, 0.8, 0.04]]), 0.05, 0.14); grains(y, r, { de: 0.1, a: 0.8, combien: 26, hauteur: [1400, 3800], densite: tire, force: () => 0.4 });
  return bords(dansLieu(y, COUR, { sec: 1, part: 0.1 }), 0.006, 0.12);
}
function clocheEssai() {
  const s = 1.5, r = hasard(283), y = vide(s), f = midi(74);
  // La même cloche que l'alerte, la même note, mais la rouille l'étouffe : le coup reste, le chant meurt aussitôt.
  poser(y, modes(0.9, [[0.5, 0.75, 0.2], [0.985, 1, 0.24], [1.004, 0.6, 0.2], [1.19, 0.8, 0.15], [1.506, 0.45, 0.1], [2, 0.7, 0.09], [2.51, 0.4, 0.06], [3.01, 0.35, 0.05], [4.16, 0.25, 0.035]].map(([k, g, t]) => [f * k, g, t]), 0.0008), 0.02, 0.8);
  poser(y, modes(0.25, [[172, 1, 0.09], [318, 0.9, 0.07], [446, 0.6, 0.05]], 0.0006), 0.02, 0.9);
  poser(y, eclat(0.05, 1700, 0.7, 0.014, r), 0.02, 1.5);
  // Le battant grésille contre le métal, des écailles de rouille tombent. Un reste de ré, tout petit : elle n'est pas morte.
  poser(y, frotte(0.2, r, (t) => 92 - 180 * t, (t) => Math.exp(-t * 16), [[880, 5, 1], [2100, 5, 0.7]], { desordre: 0.3, souffle: 0.8 }), 0.03, 0.34);
  grains(y, r, { de: 0.14, a: 1, combien: 15, hauteur: [1900, 4600], q: 4, eteint: [0.004, 0.014], densite: (t) => Math.exp(-(t - 0.14) * 3), force: () => 0.24 });
  poser(y, modes(1.3, [[f / 2, 0.8, 1.1], [f, 1, 1]], 0.05), 0.05, 0.05);
  return bords(dansLieu(mordre(y, 2.6), COUR, { sec: 1, part: 0.16 }), 0.001, 0.4);
}

/* ---- Les pas et les mains ---- */

function pasTerre(graine, lourd, sec, s = 0.34) {
  const r = hasard(graine), y = vide(s), pointe = 0.105 + 0.03 * r();
  poser(y, chute(0.12, 150 * lourd, 78 * lourd, 45, 0.085, 1), 0.004, 0.6); poser(y, eclat(0.09, 330 * lourd, 0.8, 0.045, r), 0.004, 1.7);
  poser(y, chute(0.1, 120, 88, 40, 0.06, 0.8), pointe, 0.26); poser(y, eclat(0.08, 420, 0.8, 0.04, r), pointe, 0.75);
  // La terre sèche et les petits cailloux s'écrasent sous le talon, puis roulent sous la pointe.
  grains(y, r, { de: 0, a: s - 0.06, combien: Math.round(70 * sec), hauteur: [900, 4300], eteint: [0.002, 0.009], densite: (t) => Math.exp(-t * 26) + 0.75 * Math.exp(-(((t - pointe - 0.02) / 0.035) ** 2)), force: () => 0.62 * sec });
  poser(y, air(s, r, 1900, 0.7, (t) => Math.exp(-(((t - pointe - 0.02) / 0.04) ** 2))), 0, 0.17 * sec);
  return bords(dansLieu(mordre(y, 2), COUR, { sec: 1, part: 0.05 }), 0.001, 0.07);
}
function pasBois(graine, f, grince, s = 0.38) {
  const r = hasard(graine), y = vide(s), pointe = 0.1 + 0.035 * r();
  const planche = (g, k) => melange([poutre(0.3, f * k, 0.14, 0.6), 0.42], [modes(0.3, [[f * 2.17, 0.7, 0.11], [f * 3.4, 1, 0.095], [f * 4.9, 0.9, 0.075], [f * 7.1, 0.7, 0.05], [f * 10.3, 0.4, 0.03]]), 0.62], [eclat(0.05, 760, 0.8, 0.022, r), 1.9]).map((v) => v * g);
  poser(y, planche(0.8, 1), 0.004); poser(y, planche(0.36, 1.12), pointe); poser(y, chute(0.12, 130, 84, 40, 0.09, 1), 0.004, 0.26);
  poser(y, eclat(0.02, 2400, 0.8, 0.006, r), 0.004, 0.55); grains(y, r, { de: pointe, a: pointe + 0.1, combien: 9, hauteur: [1500, 3400], force: () => 0.22 });
  if (grince) poser(y, frotte(0.2, r, (t) => 120 + 260 * t, (t) => Math.sin((Math.PI * t) / 0.2), [[760, 9, 1], [1490, 9, 0.6]]), 0.08, grince);
  // Sous le ponton, il y a de l'air, puis de l'eau.
  return bords(dansLieu(mordre(melange([y, 1], [filtre(y, "bande", 215, 4), 0.4]), 2.6), COUR, { sec: 1, part: 0.13 }), 0.001, 0.09);
}
function pasEau(graine, creux, s = 0.4) {
  const r = hasard(graine), y = vide(s);
  poser(y, chute(0.12, 140, 80, 35, 0.09, 1), 0.004, 0.35); poser(y, eclat(0.12, 540 * creux, 0.7, 0.06, r), 0.003, 3);
  poser(y, air(s, r, (t) => 3100 - 2600 * t, 0.55, (t) => rampe(t, 0.004, 0.028) * Math.exp(-t * 19)), 0, 0.95);
  for (let i = 0; i < 6; i++) bulle(y, 0.02 + 0.15 * r(), r.entre(4, 9.5) / creux, 0.36, r.entre(0.05, 0.16));
  nuee(y, r, { de: 0.015, a: s - 0.05, combien: 130, rayon: [0.6, 4], loi: 1.4, densite: (t) => Math.exp(-t * 9), force: (t) => 0.34 * Math.exp(-t * 2.5) });
  poser(y, air(s, r, (t) => 420 + 1500 * t, 2, (t) => bosse(t, 0.17, 0.27, 0.36)), 0, 0.26); // le pied ressort
  return bords(dansLieu(y, COUR, { sec: 1, part: 0.08 }), 0.001, 0.09);
}
function planche() {
  const s = 0.8, r = hasard(331), y = vide(s);
  // Un bout touche, l'autre suit, la planche se cale.
  for (const [a, g, k] of [[0.01, 0.42, 1.18], [0.115, 1, 1], [0.205, 0.3, 1.03], [0.262, 0.13, 1.05]]) poser(y, melange([poutre(0.5, 118 * k, 0.22, 0.9), 0.5], [modes(0.4, [[182 * k, 0.6, 0.18], [297 * k, 0.8, 0.15], [462 * k, 1, 0.125], [705 * k, 0.8, 0.09], [1060 * k, 0.5, 0.06]]), 0.6], [eclat(0.06, 950, 0.6, 0.024, r), 2.6], [eclat(0.02, 2700, 0.8, 0.006, r), 0.7]), a, g);
  poser(y, chute(0.2, 120, 66, 30, 0.17, 1.2), 0.115, 0.36); poser(y, air(0.12, r, 1500, 0.8, (t) => Math.sin((Math.PI * t) / 0.12)), 0.3, 0.12);
  grains(y, r, { de: 0.12, a: 0.5, combien: 22, hauteur: [1300, 3800], densite: (t) => Math.exp(-(t - 0.12) * 9), force: () => 0.3 });
  return bords(dansLieu(mordre(y, 2.6), COUR, { sec: 1, part: 0.16 }), 0.001, 0.2);
}
function ramasse() {
  const s = 0.5, r = hasard(337), y = vide(s), froisse = vague(s, r, 21), geste = (t) => bosse(t, 0, 0.13, 0.42);
  poser(y, air(s, r, (t) => 1300 + 1300 * froisse(t), 0.8, (t) => geste(t) * (0.2 + 0.8 * froisse(t) ** 1.5)), 0, 0.75); poser(y, air(s, r, 430, 0.8, (t) => geste(t) * froisse(t)), 0, 0.6);
  grains(y, r, { de: 0.02, a: 0.4, combien: 40, hauteur: [1500, 4200], densite: geste, force: () => 0.3 });
  for (const [a, f, g] of [[0.15, 410, 0.7], [0.215, 545, 0.42]]) poser(y, melange([poutre(0.14, f, 0.055, 0.4), 0.7], [eclat(0.02, 1900, 0.8, 0.007, r), 0.7]), a, g);
  return bords(dansLieu(y, COUR, { sec: 1, part: 0.07 }), 0.004, 0.1);
}

/* ---- L'aube ---- */

function oiseaux() {
  const s = 16, r = hasard(347), merle = vide(s), gorge = vide(s), mesange = vide(s);
  /** Une note sifflée : une courbe de hauteurs, un souffle, presque pas d'harmonique. notes : [instant, hauteur en Hz]. */
  const siffle = (dans, a, d, notes, g, { roule = 0, vite = 28, dur = 0.012 } = {}) => {
    const y = vide(d + 0.02), n = filtre(bruit(d + 0.02, r), "bas", 60); let p = 0;
    for (let i = 0; i < y.length; i++) {
      const t = i / HZ, u = Math.min(1, t / d); let k = 0; while (k < notes.length - 2 && u > notes[k + 1][0]) k++;
      const [u0, f0] = notes[k], [u1, f1] = notes[k + 1], f = f0 * (f1 / f0) ** rampe(u, u0, u1);
      p += (TAU * f * (1 + roule * Math.sin(TAU * vite * t) + 0.03 * n[i])) / HZ;
      y[i] = (Math.sin(p) + 0.045 * Math.sin(2 * p) + 0.02 * Math.sin(3 * p)) * Math.min(1, t / dur) * (1 - rampe(u, 0.6, 1)) * (1 + 2 * n[i]);
    }
    poser(dans, y, a, g, true);
  };
  // Le merle, sur un toit : des phrases lentes, flûtées, une fin plus petite et plus aiguë. Ses notes tournent autour de ré, fa dièse et la.
  const phrases = [[0.4, [[0.26, [[0, 1860], [0.5, 1760], [1, 1770]]], [0.2, [[0, 2220], [0.6, 2330], [1, 2300]]], [0.34, [[0, 1980], [0.4, 1770], [1, 1480]]]]],
    [6.1, [[0.18, [[0, 1500], [1, 1770]]], [0.16, [[0, 1760], [1, 1980]]], [0.36, [[0, 2360], [0.3, 2350], [1, 1980]]]]],
    [11.3, [[0.3, [[0, 2340], [0.5, 1770], [1, 1760]]], [0.3, [[0, 1480], [0.5, 1500], [1, 1760]]], [0.2, [[0, 1980], [1, 2230]]]]]];
  for (const [a, notes] of phrases) {
    let t = a; for (const [d, c] of notes) { siffle(merle, t, d, c, 0.5 * r.entre(0.85, 1), { roule: r() < 0.35 ? 0.02 : 0, dur: 0.02 }); t += d + r.entre(0.03, 0.08); }
    for (let i = 0; i < 4; i++) { const f = r.entre(3000, 4400); siffle(merle, t + 0.05 + i * 0.075, 0.06, [[0, f], [0.5, f * 1.15], [1, f * 0.85]], 0.1); }
  }
  // Le rouge-gorge, dans les ruines : un fil fin qui ruisselle, plus loin.
  for (const a of [3.2, 9.1, 14.1]) { let t = a; for (let i = 0; i < 11; i++) { const f = i < 2 ? r.entre(4300, 5000) : r.entre(2700, 4700), d = i < 2 ? 0.2 : r.entre(0.045, 0.13); siffle(gorge, t, d, [[0, f], [0.5, f * r.entre(0.86, 1.14)], [1, f * r.entre(0.8, 1.05)]], 0.2 * r.entre(0.6, 1) * (1 - i / 16), { roule: r() < 0.4 ? 0.035 : 0, vite: 34 }); t += d + r.entre(0.008, 0.045); } }
  // La mésange, de l'autre côté : deux notes qui se balancent.
  for (const [a, n, g] of [[4.9, 3, 0.17], [12.95, 4, 0.13]]) for (let i = 0; i < n; i++) { siffle(mesange, a + i * 0.34, 0.12, [[0, 4080], [1, 4010]], g); siffle(mesange, a + 0.155 + i * 0.34, 0.14, [[0, 3170], [1, 3110]], g * 0.8); }
  const lieux = (x, voile, sec, part) => dansLieu(tour(x, (d) => filtre(d, "bas", voile)), RIVE, { sec, part, tourne: true });
  return melange([lieux(merle, 6500, 0.75, 0.4), 0.8], [lieux(gorge, 6000, 0.6, 0.42), 1], [lieux(mesange, 5200, 0.55, 0.4), 1], [tour(bruit(s, r), (d) => filtre(d, "bande", 520, 0.4)), 0.006]);
}

/* ---- La musique ---- */

function motifLaine() {
  const s = 8, r = hasard(349), y = vide(s), pose = (x, a, g) => poser(y, x, a, g * r.entre(0.94, 1.02));
  // Deux coups doux sur du bois, comme un cœur derrière un mur. Puis une corde répond.
  pose(lame(50, 1.8, r, 0.9), 0.1, 0.32); pose(lame(50, 1.8, r, 0.8), 0.46, 0.2);
  pose(pincee(69, 4, r), 1.25, 0.6); pose(pincee(74, 4, r), 1.93, 0.62);
  pose(lame(50, 1.8, r, 0.9), 2.62, 0.26); pose(lame(50, 1.8, r, 0.8), 2.98, 0.15);
  pose(pincee(76, 4, r), 3.12, 0.6); pose(pincee(78, 4.2, r, { t60: 3.8 }), 3.86, 0.7); pose(pincee(62, 4.2, r, { doux: 900 }), 3.88, 0.42);
  // La phrase redescend d'un pas et s'arrête là, sur le mi, au-dessus du la : elle n'est pas finie.
  pose(pincee(71, 3, r), 4.94, 0.42); pose(pincee(76, 3, r, { t60: 4.6, doux: 1200 }), 5.42, 0.6); pose(pincee(57, 3, r, { doux: 800, t60: 4 }), 5.44, 0.44); pose(lame(57, 1.8, r), 5.44, 0.16);
  const bois = lieu(563, { t60: 1.9, clair: 0.42, retard: 0.012, monte: 0.03 });
  return bords(dansLieu(filtre(y, "bas", 5200), bois, { sec: 0.85, part: 0.2 }), 0.004, 1.4);
}
function motifNuit() {
  const s = 24, r = hasard(353), y = vide(s), coups = vide(s);
  /** Une corde très grave, frottée lentement : quatre voix qui ne sont jamais tout à fait ensemble. */
  const tenue = (n, d, a, g) => {
    const f = midi(n), x = vide(d);
    for (const [ecart, q] of [[-0.0019, 0.55], [0.0004, 1], [0.0023, 0.5], [-0.0007, 0.4]]) for (let h = 1; h <= 10; h++) { if (f * h > 1100) break; const p = r() * TAU, w = (TAU * f * (1 + ecart) * h) / HZ, k = q / h ** 0.6 / (1 + (f * h / 820) ** 4); for (let i = 0; i < x.length; i++) x[i] += k * Math.sin(p + w * i); }
    poser(y, force(x, (t) => rampe(t, 0, d * 0.4) * (1 - rampe(t, d * 0.58, d))), a + s, g, true);
  };
  // Trois longues respirations : ré, puis si et sol, puis la avec le ré suspendu, qui rappelle le début.
  for (const [a, accord] of [[-2, [[38, 1], [45, 0.62], [50, 0.42], [57, 0.2]]], [6, [[35, 1], [42, 0.55], [50, 0.44], [54, 0.18]]], [10.5, [[43, 0.6], [50, 0.3], [59, 0.13]]], [14.5, [[33, 0.9], [45, 0.62], [52, 0.36], [62, 0.13]]]]) for (const [n, g] of accord) tenue(n, 12, a, g * 0.34);
  // Quelques coups sur du bois, très espacés, et le souffle de la nuit.
  for (const [a, n, g] of [[1.2, 50, 0.24], [7.4, 47, 0.2], [12.6, 54, 0.12], [15.8, 45, 0.22], [20.9, 52, 0.13]]) poser(coups, lame(n, 2.4, r, 1.6), a, g, true);
  const respire = vague(s, r, 4), nuit = tour(bruit(s, r), (d) => force(filtre(filtre(d, "bande", (t) => 240 + 160 * respire(t), 1), "bas", 700), (t) => 0.3 + 0.7 * respire(t)));
  const salleNuit = lieu(569, { t60: 2.8, clair: 0.3, retard: 0.02, monte: 0.08 });
  return dansLieu(tour(melange([y, 1], [coups, 0.9], [nuit, 0.1]), (d) => filtre(d, "bas", 1500)), salleNuit, { sec: 0.8, part: 0.24, tourne: true });
}

/* boucle : le son tourne. vise et sur : le niveau demandé (LUFS). debit : kb/s. gain : la force conseillée dans le jeu, 1 = le niveau du fichier.
   Six fonds à 1 en même temps couvrent tout le reste : à ces forces, la nuit complète reste vers -27 LUFS et chaque geste passe au-dessus. */
const pas = { genre: "geste", vise: -22, sur: "fort", debit: 80, gain: 1, plafond: -5 };
const fond = { genre: "ambiance", boucle: true, vise: -26, sur: "moyen", debit: 48, gain: 1 }, geste = { genre: "geste", vise: -20, sur: "fort", debit: 80, gain: 1 };
export const RECETTES = [
  { id: "grillons", ...fond, gain: 0.22, faire: grillons },
  { id: "grenouilles", ...fond, gain: 0.3, faire: grenouilles },
  { id: "clapot", ...fond, gain: 0.35, faire: clapot },
  { id: "gris", ...fond, debit: 32, faire: gris },
  { id: "oiseaux", ...fond, gain: 0.5, faire: oiseaux },
  { id: "manivelle", ...geste, boucle: true, gain: 0.8, vise: -22, debit: 64, faire: manivelle },
  { id: "pas_geant", ...geste, genre: "alerte", vise: -17, faire: pasGeant },
  { id: "pas_geant_loin", ...geste, vise: -22, debit: 48, faire: pasGeantLoin },
  { id: "bec", ...geste, genre: "alerte", vise: -21, faire: bec },
  { id: "aile", ...geste, genre: "alerte", vise: -18, faire: aile },
  { id: "cri", ...geste, genre: "alerte", vise: -19, faire: cri },
  { id: "souffle", ...geste, vise: -22, faire: souffleBraise },
  { id: "embrase", ...geste, vise: -18, faire: embrase },
  { id: "lanterne", ...geste, vise: -22, faire: lanterne },
  { id: "coeur", ...geste, genre: "alerte", vise: -20, debit: 40, faire: coeur },
  { id: "eteint", ...geste, genre: "alerte", vise: -20, debit: 40, faire: eteint },
  { id: "seau", ...geste, faire: seau },
  { id: "corde", ...geste, vise: -22, faire: corde },
  { id: "cloche_essai", ...geste, vise: -21, faire: clocheEssai },
  { id: "pas_terre_1", ...pas, faire: () => pasTerre(301, 1, 1) },
  { id: "pas_terre_2", ...pas, faire: () => pasTerre(302, 0.9, 1.35, 0.32) },
  { id: "pas_terre_3", ...pas, faire: () => pasTerre(303, 1.1, 0.75, 0.36) },
  { id: "pas_bois_1", ...pas, faire: () => pasBois(311, 104, 0) },
  { id: "pas_bois_2", ...pas, faire: () => pasBois(312, 122, 0.16) },
  { id: "pas_bois_3", ...pas, faire: () => pasBois(313, 93, 0, 0.36) },
  { id: "pas_eau_1", ...pas, faire: () => pasEau(321, 1) },
  { id: "pas_eau_2", ...pas, faire: () => pasEau(322, 1.25, 0.38) },
  { id: "planche", ...geste, faire: planche },
  { id: "ramasse", ...geste, vise: -22, faire: ramasse },
  { id: "motif_laine", ...geste, genre: "musique", debit: 64, faire: motifLaine },
  { id: "motif_nuit", ...fond, genre: "musique", debit: 32, gain: 0.5, faire: motifNuit },
];
/** Repris tels quels de la première palette (branche claude/grand-jeu-son), validés par le propriétaire. */
export const ANCIENS = {
  vent: { fichier: "vent.mp3", duree: 17.25, boucle: true, debut: 0.25, fin: 16.25, gain: 0.35, genre: "ambiance" },
  feu: { fichier: "feu.mp3", duree: 13.25, boucle: true, debut: 0.25, fin: 12.25, gain: 0.5, genre: "ambiance" },
  puits: { fichier: "puits.mp3", duree: 6.4, boucle: false, debut: null, fin: null, gain: 1, genre: "geste" },
  cloche: { fichier: "cloche.mp3", duree: 7.2, boucle: false, debut: null, fin: null, gain: 1, genre: "alerte" },
  efface: { fichier: "efface.mp3", duree: 9, boucle: false, debut: null, fin: null, gain: 1, genre: "alerte" },
  apaisement: { fichier: "apaisement.mp3", duree: 8.5, boucle: false, debut: null, fin: null, gain: 1, genre: "alerte" },
  piece: { fichier: "piece.mp3", duree: 1.1, boucle: false, debut: null, fin: null, gain: 1, genre: "geste" },
  aube: { fichier: "aube.mp3", duree: 25.25, boucle: true, debut: 0.25, fin: 24.25, gain: 0.8, genre: "musique" },
};
