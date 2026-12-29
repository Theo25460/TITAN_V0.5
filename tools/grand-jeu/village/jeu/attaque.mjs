// Le plan d'une attaque : qui vient, qui la tour bat et quand, quel bâtiment casse et quand, puis la fuite. Un calcul pur, fait une seule fois avant le premier cri : ce que l'on regarde et ce que montre « Passer » viennent du même plan.
// Avis de Théo, 29 décembre 2026 : rapide, des monstres seulement, et l'on voit qui casse quoi. Dix secondes pour trois monstres, quinze pour douze, vingt-cinq au plus pour trente-huit.
import { hasard } from "./hasard.mjs";
export const SORTIE = 1.0, TIR = 2.0, FRAPPE = 1.05, COURSE = 10, RIVE = [-1.0, 30];
const loin = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// l'ordre dans lequel on les voit casser : du lac vers le sud, toujours le plus proche ensuite. L'attaque traverse le village comme une seule course, la caméra n'a pas à sauter
export function route(choses, lieux, p = RIVE) { const L = [...choses], R = []; while (L.length) { L.sort((a, b) => loin(lieux[a], p) - loin(lieux[b], p)); const n = L.shift(); R.push(n); p = lieux[n]; } return R; }
// ombres : combien viennent ; entrent : combien arrivent jusqu'aux maisons ; fuient : combien s'enfuient à la fin ; coups : [{ tour, ombre, chose }], qui casse quoi (vagues.mjs) ; lieux : { nom: [x, z] } ; tentes : ce qu'ils visent quand rien ne cassera ; pieges : [{ n, k: combien il en arrête }] ; grand : le monstre 1 est un géant
export function plan({ ombres, entrent, fuient = 0, coups = [], lieux, tentes = [], pieges = [], grand = false, n = 1 }) {
  const g = hasard(n * 71 + ombres), B = coups.length, casses = [], but = ombres > 20 ? 21 : 11.6, pas = B > 1 ? Math.max(1.5, Math.min(3, (but - 5) / (B - 1))) : 0, K = pieges.reduce((a, p) => a + p.k, 0), A = ombres - entrent - K, M = [];
  // ceux qui arrivent jusqu'aux maisons : chacun court droit au bâtiment qu'il cassera
  const E = Array.from({ length: entrent }, (_, i) => ({ meurt: null, passe: true, grand: grand && !i, part: SORTIE + (grand && !i ? 1.1 : 0.1 + g() * 0.5), casse: [], ou: RIVE }));
  // à chaque tour, tous frappent en même temps ; on les voit céder l'un après l'autre
  for (let tour = 1, p = RIVE; casses.length < B; tour++) { const C = coups.filter((c) => c.tour === tour); for (const nom of route(C.map((c) => c.chose), lieux, p)) { const m = E[C.find((c) => c.chose === nom).ombre - 1], j = casses.length, de = m.casse.length ? casses[m.casse.at(-1)].t + 0.25 : m.part; casses.push({ n: nom, t: Math.max(de + (loin(m.ou, lieux[nom]) * 1.12) / COURSE + FRAPPE, j ? casses[j - 1].t + pas : 0) }); m.casse.push(j); p = m.ou = lieux[nom]; } }
  const fin = B ? casses[B - 1].t : 0, dernier = B ? fin - 0.5 : TIR + Math.max(0, A - 1) * (A > 12 ? 0.42 : A > 4 ? 0.62 : 1.5), apres = (j) => Array.from({ length: Math.max(0, B - j) }, (_, k) => j + k);
  // ceux que la tour arrête avant : les premiers tirs partent coup sur coup, les suivants pendant que les autres cassent. Ils courent vers le bâtiment que l'on regardera à ce moment-là
  const tirs = Array.from({ length: A }, (_, i) => TIR + (A > 1 ? (dernier - TIR) * (i / (A - 1)) ** (B ? 1.8 : 1) : 0));
  for (const t of tirs) { const j = casses.findIndex((c) => c.t >= t); M.push({ meurt: t, casse: [], suite: apres(j < 0 ? B - 1 : j), part: B && t < casses[0].t + 3 ? SORTIE + g() * Math.min(1.0, Math.max(0, t - TIR)) : Math.max(SORTIE, t - (B ? 4.2 : 2.6) - g()) }); }
  // le géant que la tour arrête ferme la marche. Il faut trois traits pour le battre
  if (grand && !entrent && A) Object.assign(M[A - 1], { grand: true, part: Math.min(M[A - 1].part, SORTIE + 2.5) });
  // ceux qu'un piège arrête courent droit dessus, en tête. Un piège qui n'arrête personne ralentit quand même quelqu'un : on l'a payé, on le voit agir
  pieges.forEach((p, q) => { for (let i = 0; i < p.k; i++) M.push({ meurt: null, piege: q, casse: [], suite: [], part: SORTIE + q * 0.12 + g() * 0.25 }); if (!p.k && (E[0] || M[0])) (E.find((m) => m.detour === undefined) || M.find((m) => m.detour === undefined) || {}).detour = q; });
  // après son bâtiment : la tour bat celui qui doit tomber, juste après son dernier coup ; les autres rejoignent la suite, puis s'enfuient ensemble
  E.forEach((m, i) => { const j = m.casse.at(-1) ?? B - 1; if (i >= fuient) m.apres = j; m.suite = m.apres === undefined ? [...m.casse, ...apres(j + 1 + (i % 3)), ...(B ? [B - 1] : [])].filter((q, k, L) => L.indexOf(q) === k) : m.casse.length ? [...m.casse] : apres(Math.max(0, B - 1)); delete m.ou; M.push(m); });
  for (const m of M) { if (!B) { m.suite = []; m.tente = tentes.length ? tentes[Math.floor(g() * Math.min(3, tentes.length))] : "place"; if (m.apres !== undefined) { m.meurt = dernier + 0.6 + g() * 0.6; delete m.apres; } } m.k = g(); }
  M.sort((a, b) => a.part - b.part); const reste = E.filter((m) => m.apres === B - 1).length; return { M, casses, tirs, pieges: pieges.map((p) => ({ ...p })), fuite: B ? fin + 0.3 : dernier + (entrent ? 1.4 : 0.5), duree: B ? fin + (fuient ? 2.8 : 1.2 + reste * 0.2) : dernier + 1.6 + (entrent ? 1 : 0) };
}
