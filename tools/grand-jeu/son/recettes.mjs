/* Le grand jeu, le son : les douze recettes de la première palette. Tout est calculé ici ; aucun enregistrement n'entre dans ces sons.
   Une même note tient l'ensemble : la cloche sonne en ré, l'Effacé frotte un mi bémol contre ce ré, l'apaisement le ramène à ré majeur, la nappe de l'Aube
   et la pièce restent dans cet accord. */
import { HZ, ech, hasard, vide, bruit, passe, melange, poser, vague, rampe, filtre, modes, eclat, salle, boucle, bords } from "./synthese.mjs";

const TAU = Math.PI * 2;
/** Fréquence d'une note : midi(62) = ré au milieu du clavier. */
const midi = (n) => 440 * 2 ** ((n - 69) / 12);

function vent() {
  const s = 16, r = hasard(11), rafale = vague(s, r, 6), fente = vague(s, r, 7), n = bruit(s, r), m = bruit(s, r), grave = bruit(s, r);
  return melange(
    [boucle(n, (x) => passe(filtre(filtre(x, "bande", (t) => 260 + 780 * rafale(t) ** 1.5, 0.9), "bas", 2600), (v, t) => v * (0.25 + rafale(t) ** 1.6))), 1],
    // Les murs percés du village sifflent quand la rafale monte.
    [boucle(m, (x) => passe(filtre(filtre(x, "bande", (t) => 560 + 260 * fente(t), 16), "bande", (t) => 560 + 260 * fente(t), 9), (v, t) => v * rafale(t) ** 2)), 7],
    [boucle(m, (x) => passe(filtre(x, "bande", (t) => 1180 + 420 * rafale(t), 22), (v, t) => v * (rafale(t) * fente(t)) ** 1.5)), 2.4],
    [boucle(grave, (x) => filtre(x, "bas", 170)), 0.35],
  );
}

function feu() {
  const s = 12, r = hasard(23), vif = vague(s, r, 14), eclats = vide(s), n = bruit(s, r), chuinte = bruit(s, r);
  for (let i = 0; i < 125; i++) {
    const fort = r() ** 3.2, f = r.entre(1100, 5200);
    poser(eclats, eclat(0.03, f, 1.4, r.entre(0.004, 0.018), r), r() * s, 0.25 + 2.2 * fort, true);
  }
  // Quelques bûches qui claquent, avec un corps de bois.
  for (let i = 0; i < 9; i++) {
    const a = r() * s, f = r.entre(420, 880);
    poser(eclats, melange([modes(0.12, [[f, 1, 0.05], [f * 1.62, 0.6, 0.035], [f * 2.7, 0.35, 0.02]]), 0.9], [eclat(0.05, 2600, 0.8, 0.02, r), 1.6]), a, r.entre(0.5, 1), true);
  }
  return melange(
    [boucle(n, (x) => passe(filtre(filtre(x, "bas", (t) => 340 + 300 * vif(t)), "haut", 90), (v, t) => v * (0.55 + 0.6 * vif(t)))), 0.6],
    [boucle(chuinte, (x) => passe(filtre(x, "bande", 2900, 0.4), (v, t) => v * (0.4 + vif(t) ** 2))), 0.045],
    [boucle(eclats, (x) => salle(x, { t60: 0.25, taille: 0.35, part: 0.15 })), 0.95],
  );
}

/** Le bois et la corde qui forcent : des à-coups réguliers dans une matière creuse. */
function grincement(s, r, de, a) {
  const x = vide(s);
  let t = 0;
  while (t < s) { const p = t / s; x[ech(t)] = r.entre(0.6, 1) * Math.sin(Math.PI * p) ** 0.8; t += 1 / (de + (a - de) * p + r.entre(-6, 6)); }
  return melange([filtre(x, "bande", 640, 9), 3], [filtre(x, "bande", 1340, 12), 2.6], [filtre(x, "bande", 2450, 9), 1.2]);
}
const goutte = (f, monte = 0.5, t60 = 0.09) => { let p = 0; return passe(vide(0.16), (_, t) => { p += (TAU * f * (1 + monte * Math.min(1, t / 0.05))) / HZ; return Math.sin(p) * Math.min(1, t / 0.0015) * Math.exp((-6.9 * t) / t60); }); };

function puits() {
  const s = 6.4, r = hasard(37), x = vide(s);
  [[0.05, 95, 170], [0.85, 88, 185], [1.7, 100, 165]].forEach(([a, de, vers]) => {
    poser(x, grincement(0.62, r, de, vers), a, 2.6);
    poser(x, passe(filtre(bruit(0.7, r), "bande", 900, 0.8), (v, t) => v * Math.sin((Math.PI * t) / 0.7) ** 2), a, 0.2);
  });
  // Le seau touche l'eau, au fond.
  poser(x, eclat(0.9, 700, 0.6, 0.5, r), 2.75, 1.6);
  poser(x, eclat(0.6, 1900, 0.7, 0.28, r), 2.79, 0.9);
  poser(x, modes(0.4, [[190, 1, 0.18], [410, 0.7, 0.12]]), 2.74, 0.28);
  for (let i = 0; i < 26; i++) { const p = r() ** 1.6; poser(x, goutte(r.entre(420, 1300), r.entre(0.2, 0.7), r.entre(0.04, 0.1)), 2.85 + p * 1.1, 0.5 * (1 - p)); }
  [[4.35, 980], [4.95, 1240], [5.35, 870]].forEach(([a, f]) => poser(x, goutte(f, 0.35, 0.12), a, 0.42));
  // La pierre ronde du puits répond.
  return bords(salle(melange([x, 1], [filtre(x, "bande", 520, 5), 0.5]), { t60: 1.5, clarte: 0.42, taille: 0.6, part: 0.4 }), 0.01, 0.5);
}

function forge() {
  const s = 9.6, r = hasard(41), x = vide(s), souffle = vide(s);
  const enclume = (force, sourd) => melange(
    [modes(1.3, [[523, 0.5, 0.22], [1174, 0.8, 0.75], [1873, 0.85, 0.66], [2790, 0.8, 0.55], [3920, 0.65, 0.42], [5450, 0.45, 0.28]].map(([f, g, t]) => [f * r.entre(0.997, 1.003), g * (1 - 0.72 * sourd), t * (1 - 0.6 * sourd)])), 0.55],
    [modes(0.2, [[165, 0.6, 0.1], [310, 0.9, 0.09], [640, 0.8, 0.06]]), 1.1 * sourd],
    [eclat(0.05, 3200, 0.7, 0.02, r), 1.1],
  ).map((v) => v * force);
  // Un coup lourd sur le fer chaud, un rebond clair sur l'enclume : trois fois, puis le soufflet.
  [[0.3, 1, 0.7], [0.82, 0.42, 0], [1.5, 0.95, 0.7], [2.02, 0.38, 0], [2.7, 1, 0.65], [3.22, 0.45, 0], [3.52, 0.22, 0]].forEach(([a, f, sourd]) => poser(x, enclume(f, sourd), a, 1, true));
  [[4.5, 1.5], [6.7, 1.6]].forEach(([a, d]) => poser(souffle, passe(bruit(d + 0.7, r), (v, t) => v * rampe(t, 0, d * 0.7) * (1 - rampe(t, d * 0.8, d + 0.6))), a, 1, true));
  const braise = vague(s, r, 12);
  return melange(
    [boucle(x, (y) => salle(y, { t60: 0.7, clarte: 0.55, taille: 0.7, part: 0.22 })), 0.75],
    [boucle(souffle, (y) => filtre(filtre(y, "bande", 620, 0.8), "bas", 2400)), 0.55],
    [boucle(bruit(s, r), (y) => passe(filtre(y, "bande", 330, 0.7), (v, t) => v * (0.5 + 0.5 * braise(t)))), 0.12],
  );
}

function pluie() {
  const s = 12, r = hasard(53), x = vide(s), force = vague(s, r, 4);
  for (let i = 0; i < 3400; i++) poser(x, passe(vide(0.012), ((f, k) => (_, t) => Math.sin(TAU * f * t) * Math.exp(-k * t))(r.entre(1500, 6200), r.entre(500, 1400))), r() * s, 0.1 + 0.9 * r() ** 4, true);
  // Les gouttes plus lourdes, sur la tuile et le bois.
  for (let i = 0; i < 70; i++) { const f = r.entre(480, 1150); poser(x, modes(0.06, [[f, 1, 0.03], [f * 2.3, 0.5, 0.015]]), r() * s, r.entre(0.25, 0.9), true); }
  return melange(
    [boucle(bruit(s, r), (y) => passe(filtre(filtre(y, "haut", 700, 0.6), "bas", 6500, 0.6), (v, t) => v * (0.8 + 0.3 * force(t)))), 0.17],
    [boucle(bruit(s, r), (y) => filtre(y, "bande", 480, 0.6)), 0.12],
    [boucle(x, (y) => salle(y, { t60: 0.3, taille: 0.4, part: 0.18 })), 0.5],
  );
}

function mer() {
  const s = 20, r = hasard(67), eau = bruit(s, r), galets = bruit(s, r), large = vague(s, r, 5);
  const lames = [[2.6, 1], [8.9, 0.72], [15.6, 0.9]];
  // Chaque lame monte, se brise, puis se retire en traînant les galets.
  const parLame = (f) => (t) => lames.reduce((v, [a, g]) => { const d = (((t - a) % s) + s) % s; return v + g * f(d > s - 3 ? d - s : d); }, 0);
  const corps = parLame((d) => (d < 0 ? rampe(d, -3, 0) ** 2.2 : Math.exp(-d / 1.5))), ecume = parLame((d) => rampe(d, -0.6, 0.5) * Math.exp(-Math.max(0, d) / 2.4));
  return melange(
    [boucle(eau, (x) => passe(filtre(x, "bas", (t) => 380 + 1900 * Math.min(1, corps(t)) ** 1.4, 0.6), (v, t) => v * (0.16 + corps(t)))), 0.75],
    [boucle(galets, (x) => passe(filtre(x, "bande", (t) => 1700 + 2300 * Math.min(1, ecume(t)), 0.55), (v, t) => v * ecume(t))), 0.5],
    [boucle(galets, (x) => passe(filtre(x, "bande", 420, 0.6), (v, t) => v * (0.5 + 0.5 * large(t)))), 0.18],
  );
}

/** Une petite cloche de village, un peu usée : la tierce mineure des vraies cloches, et deux voix presque égales qui battent. */
const cloche = (n, s, eteint = 1) => {
  const f = midi(n);
  return modes(s, [[0.5, 0.5, 5.2], [1, 0.85, 4.2], [1.004, 0.4, 4], [1.19, 0.75, 3.2], [1.506, 0.35, 2.4], [2, 1, 2.6], [2.006, 0.5, 2.4], [2.51, 0.42, 1.4], [3.01, 0.4, 1.2], [4.16, 0.32, 0.8], [5.43, 0.24, 0.5], [6.8, 0.16, 0.3]]
    .map(([k, g, t]) => [f * k, g, t * eteint]), 0.0012);
};
function alerte() {
  const s = 7.2, r = hasard(71), x = vide(s);
  [[0, 0.9], [0.56, 1], [1.12, 0.92], [1.68, 1], [2.24, 0.95], [2.8, 0.8]].forEach(([a, g]) => { poser(x, cloche(74, s - a, 0.85), a, g); poser(x, eclat(0.04, 2900, 0.9, 0.015, r), a, g * 1.6); });
  const loin = vide(s);
  poser(loin, filtre(x, "bas", 1300), 0.42, 0.16); // la vallée renvoie le coup
  return bords(salle(melange([x, 1], [loin, 1]), { t60: 2, clarte: 0.4, taille: 1.4, part: 0.18 }), 0.001, 1.6);
}

function approche() {
  const s = 9, r = hasard(83), x = vide(s), vers = (t) => rampe(t, 0, 7.4), tremble = vague(s, r, 22);
  // Des pas étouffés, de plus en plus proches, sans hâte.
  [0.7, 2.05, 3.35, 4.6, 5.8, 6.9].forEach((a, i) => {
    const pres = 0.25 + 0.15 * i;
    poser(x, passe(modes(0.5, [[92, 1, 0.3], [184, 0.9, 0.24], [287, 0.8, 0.18], [455, 0.55, 0.13], [730, 0.3, 0.08]]), (v) => Math.tanh(v * 1.6)), a, pres);
    poser(x, eclat(0.35, 900, 0.5, 0.2, r), a + 0.03, pres * 0.5);
  });
  // Une voix sans bouche : ré et mi bémol qui se frottent.
  const voix = vide(s), notes = [[62, 1], [63, 0.8], [74, 0.35], [75, 0.3]];
  for (const [n, g] of notes) { let p = r() * TAU; const f = midi(n); for (let i = 0; i < voix.length; i++) { p += (TAU * f * (1 + 0.006 * (tremble(i / HZ) - 0.5))) / HZ; for (let h = 1; h <= 7; h++) voix[i] += (g * Math.sin(p * h)) / h ** 1.1; } }
  const chant = passe(melange([filtre(voix, "bande", (t) => 480 + 260 * vers(t), 3.5), 1], [filtre(voix, "bande", 1150, 5), 0.6]), (v, t) => v * vers(t) ** 1.7 * (0.55 + 0.45 * tremble(t)));
  // L'air est aspiré vers lui, puis tout s'efface d'un coup : c'est sa signature.
  const air = passe(filtre(bruit(s, r), "bande", (t) => 1900 - 1300 * vers(t), 1.6), (v, t) => v * vers(t) ** 2.2);
  const tout = salle(melange([x, 0.9], [chant, 0.32], [air, 0.5]), { t60: 1.8, clarte: 0.32, taille: 1.3, part: 0.32 });
  return bords(passe(filtre(tout, "bas", (t) => 5200 - 4950 * rampe(t, 7.5, 8.5)), (v, t) => v * (1 - rampe(t, 7.7, 8.8))), 0.05, 0.2);
}

function impact() {
  const s = 2.3, r = hasard(97), x = vide(s);
  let p = 0;
  const choc = passe(vide(0.6), (_, t) => { p += (TAU * (62 + 130 * Math.exp(-t * 26))) / HZ; return Math.tanh(3.2 * Math.sin(p) * Math.exp(-t * 9)) * 0.8; });
  poser(x, choc, 0, 0.62);
  // Le bois du rempart craque, la pierre répond.
  poser(x, modes(0.5, [[214, 1, 0.26], [338, 0.95, 0.22], [527, 0.9, 0.17], [815, 0.85, 0.14], [1260, 0.7, 0.1], [1930, 0.5, 0.06]]), 0.004, 1);
  poser(x, eclat(0.35, 850, 0.45, 0.16, r), 0, 3.2);
  poser(x, eclat(0.12, 2600, 0.6, 0.05, r), 0.002, 1.5);
  poser(x, grincement(0.35, r, 130, 70), 0.16, 0.45);
  for (let i = 0; i < 30; i++) { const q = r() ** 1.5, f = r.entre(600, 2600); poser(x, modes(0.07, [[f, 1, 0.035], [f * 1.7, 0.6, 0.02]]), 0.22 + 1.5 * q, 0.42 * (1 - q) * r.entre(0.4, 1)); }
  return bords(salle(x, { t60: 0.9, clarte: 0.38, taille: 0.9, part: 0.2 }), 0.0008, 0.5);
}

/** Une corde douce, entre la harpe et la boîte à musique. */
const corde = (n, s = 2.6, brillant = 1) => modes(s, [[1, 1, 2.2], [2, 0.42 * brillant, 1.5], [3, 0.2 * brillant, 0.9], [4.02, 0.12 * brillant, 0.5], [6.1, 0.05 * brillant, 0.25]].map(([k, g, t]) => [midi(n) * k, g, Math.min(t, s)]), 0.004);
/** Une note tenue de la nappe : trois voix à peine désaccordées, des harmoniques douces. */
function tenue(n, s, r, clair = 1, monte = 0.35) {
  const y = vide(s), f = midi(n);
  for (const [d, poids] of [[-0.0022, 0.22], [0, 1], [0.0027, 0.26]]) for (let h = 1; h <= 8; h++) {
    const g = (poids * clair ** (h - 1)) / h ** 1.35, ph = r() * TAU, w = (TAU * f * (1 + d) * h) / HZ;
    if (f * h > 6000) break;
    for (let i = 0; i < y.length; i++) y[i] += g * Math.sin(ph + w * i);
  }
  return passe(y, (v, t) => v * rampe(t, 0, s * monte) * (1 - rampe(t, s * 0.62, s)) * 0.6);
}

function apaisement() {
  const s = 8.5, r = hasard(101), x = vide(s);
  // Le mi bémol de l'Effacé glisse et se pose sur le ré.
  let p = 0;
  const glisse = passe(vide(3.4), (_, t) => { p += (TAU * midi(75 - rampe(t, 0.5, 1.9))) / HZ; return (Math.sin(p) + 0.4 * Math.sin(2 * p) + 0.15 * Math.sin(3 * p)) * rampe(t, 0, 0.5) * (1 - rampe(t, 1.9, 3.4)); });
  poser(x, glisse, 0, 0.3);
  [[62, 1.3], [69, 1.5], [74, 1.8], [78, 2.1]].forEach(([n, a]) => poser(x, tenue(n, 6.2, r, 0.85, 0.3), a, 0.42));
  // Les couleurs reviennent, une à une.
  [[74, 1.9], [78, 2.3], [81, 2.7], [86, 3.15], [88, 3.75], [90, 4.5]].forEach(([n, a], i) => poser(x, corde(n, 2.6, 0.7), a, 0.4 - 0.03 * i));
  poser(x, passe(filtre(bruit(4, r), "bande", (t) => 700 + 1500 * rampe(t, 0, 3), 1.2), (v, t) => v * Math.sin((Math.PI * t) / 4) ** 2), 0.8, 0.09);
  return bords(salle(x, { t60: 2.6, clarte: 0.55, taille: 1.4, part: 0.34 }), 0.02, 1.2);
}

function piece() {
  const s = 1.1, x = vide(s), r = hasard(107), tinte = (n, g) => modes(0.9, [[1, 1, 0.55], [1.003, 0.5, 0.5], [1.51, 0.45, 0.4], [2.31, 0.3, 0.25], [3.1, 0.14, 0.15]].map(([k, a, t]) => [midi(n) * k, a * g, t]), 0.0012);
  poser(x, tinte(93, 0.7), 0);
  poser(x, tinte(98, 1), 0.075);
  poser(x, eclat(0.02, 4200, 1, 0.01, r), 0, 0.5);
  return bords(salle(x, { t60: 0.4, clarte: 0.6, taille: 0.4, part: 0.15 }), 0.001, 0.25);
}

function aube() {
  const s = 24, r = hasard(113), x = vide(s), cordes = vide(s);
  // Quatre accords de six secondes : ré, sol, si mineur, la suspendu. Le dernier appelle le premier.
  [[50, 57, 62, 66, 76], [50, 59, 62, 67, 74], [47, 54, 62, 66, 73], [45, 57, 62, 64, 71]].forEach((accord, i) => accord.forEach((n, j) => poser(x, tenue(n, 9.2, r, 0.8), i * 6 - 1.4 + s, j ? 0.32 : 0.36, true)));
  [[78, 0.6], [81, 2.1], [76, 3.6], [79, 6.6], [83, 8.1], [81, 9.6], [78, 12.6], [74, 14.1], [76, 15.6], [81, 18.6], [76, 20.1], [74, 21.6]].forEach(([n, a], i) => poser(cordes, corde(n, 2.8, 0.8), a, i % 3 ? 0.26 : 0.32, true));
  const respire = vague(s, r, 3);
  return boucle(melange([x, 1], [cordes, 1]), (y) => salle(filtre(y, "bas", (t) => 2600 + 1800 * respire(t), 0.6), { t60: 2.8, clarte: 0.5, taille: 1.5, part: 0.34 }));
}

/* genre : « ambiance » et « musique » tournent en boucle, « geste » et « alerte » se jouent une fois. vise et sur : le niveau demandé à regler(). */
const ambiance = { genre: "ambiance", vise: -26, sur: "moyen", debit: 48 }, geste = { genre: "geste", vise: -20, sur: "fort", debit: 64 }, evenement = { genre: "alerte", vise: -17, sur: "fort", debit: 64 };
export const PALETTE = [
  { id: "vent", nom: "Le vent sur le village en ruine", ...ambiance, faire: vent },
  { id: "feu", nom: "Le feu", ...ambiance, faire: feu },
  { id: "puits", nom: "Le puits", ...geste, faire: puits },
  { id: "forge", nom: "La forge", ...ambiance, faire: forge },
  { id: "pluie", nom: "La pluie", ...ambiance, faire: pluie },
  { id: "mer", nom: "La mer", ...ambiance, faire: mer },
  { id: "cloche", nom: "La cloche d’alerte", ...evenement, faire: alerte },
  { id: "efface", nom: "L’approche d’un Effacé", ...evenement, faire: approche },
  { id: "impact", nom: "L’impact sur un rempart", ...evenement, faire: impact },
  { id: "apaisement", nom: "L’apaisement", ...evenement, vise: -19, faire: apaisement },
  { id: "piece", nom: "Une pièce gagnée", ...geste, vise: -22, faire: piece },
  { id: "aube", nom: "La nappe de l’Aube", ...ambiance, genre: "musique", debit: 56, faire: aube },
];
