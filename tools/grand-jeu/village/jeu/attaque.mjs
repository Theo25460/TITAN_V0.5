// Le plan d'une attaque : qui vient, qui la tour bat et quand, quel bâtiment casse et quand, puis la fuite. Un calcul pur, fait une seule fois avant le premier cri : ce que l'on regarde et ce que montre « Passer » viennent du même plan.
// Avis de Théo, 29 décembre 2026 : rapide, des monstres seulement, et l'on voit qui casse quoi. Dix secondes pour trois monstres, quinze pour douze, vingt-cinq au plus pour trente-huit.
import { hasard } from "./hasard.mjs";
export const SORTIE = 1.0, TIR = 2.0, FRAPPE = 1.05, COURSE = 10, RIVE = [-1.0, 30];
const loin = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// l'ordre dans lequel on les voit casser : du lac vers le sud, toujours le plus proche ensuite. L'attaque traverse le village comme une seule course, la caméra n'a pas à sauter
export function route(choses, lieux) { const L = [...choses], R = []; let p = RIVE; while (L.length) { L.sort((a, b) => loin(lieux[a], p) - loin(lieux[b], p)); const n = L.shift(); R.push(n); p = lieux[n]; } return R; }
// ombres : combien viennent ; passent : combien la tour n'arrête pas à temps ; choses : ce qui sera cassé ; lieux : { nom: [x, z] } ; tentes : ce qu'ils visent quand rien ne cassera ; pieges : [{ n, k: combien il en bat }] ; grand : le dernier est un géant
export function plan({ ombres, passent, choses, lieux, tentes = [], pieges = [], grand = false, n = 1 }) {
  const g = hasard(n * 71 + ombres), R = route(choses, lieux), B = R.length, E = Math.max(1, Math.min(passent, B > 3 ? 3 : B > 1 ? 2 : 1)), casses = [], but = ombres > 20 ? 21.5 : 11.8, pas = B > 1 ? Math.max(1.5, Math.min(3, (but - 5.4) / (B - 1))) : 0;
  // les premiers tirs partent coup sur coup, les suivants pendant que l'on casse
  // les équipes se relaient : pendant que l'une frappe, l'autre court déjà au bâtiment suivant
  R.forEach((nom, j) => { const e = j % E, av = casses[j - E], part = av ? av.t + 0.25 : SORTIE + 0.5, arrive = part + (loin(av ? lieux[av.n] : RIVE, lieux[nom]) * 1.12) / COURSE; casses.push({ n: nom, e, t: Math.max(arrive + FRAPPE, j ? casses[j - 1].t + pas : 0) }); });
  const fin = B ? casses[B - 1].t : 0, K = pieges.reduce((a, p) => a + p.k, 0), A = ombres - passent - K, dernier = B ? fin - 0.5 : TIR + Math.max(0, A - 1) * (A > 12 ? 0.42 : A > 4 ? 0.62 : 1.5), tirs = Array.from({ length: A }, (_, i) => TIR + (A > 1 ? (dernier - TIR) * (i / (A - 1)) ** (B ? 1.8 : 1) : 0)), M = [];
  for (let i = 0; i < A; i++) { const t = tirs[i], j = casses.findIndex((c) => c.t >= t), e = B ? (j < 0 ? B - 1 : j) % E : 0; M.push({ meurt: t, e, part: B && t < casses[0].t + 3 ? SORTIE + g() * Math.min(1.0, Math.max(0, t - TIR)) : Math.max(SORTIE, t - (B ? 4.2 : 2.6) - g()) }); }
  // ceux qu'un piège bat courent droit dessus, en tête
  pieges.forEach((p, q) => { for (let i = 0; i < p.k; i++) M.push({ meurt: null, piege: q, e: 0, part: SORTIE + q * 0.12 + g() * 0.25 }); });
  for (let i = 0; i < passent; i++) M.push({ meurt: null, passe: true, e: i % E, part: SORTIE + 0.15 + g() * 0.5 });
  // le géant ferme la marche. La tour doit le toucher trois fois
  if (grand) { const G = M.find((m) => m === M.at(-1) && m.passe) || M[A - 1]; if (G) G.grand = true; if (G) G.part = Math.min(G.part, SORTIE + 2.5); }
  // ce que chacun vise, dans l'ordre : les bâtiments de son équipe, puis le dernier, avec les autres
  for (const m of M) { const L = casses.map((c, j) => j).filter((j) => j % E === m.e); m.suite = B ? [...new Set([...L, B - 1])] : []; if (!B) m.tente = tentes.length ? tentes[Math.floor(g() * Math.min(3, tentes.length))] : "place"; m.k = g(); }
  M.sort((a, b) => a.part - b.part); return { M, casses, tirs, pieges: pieges.map((p) => ({ ...p })), equipes: E, fuite: B ? fin + 0.3 : dernier + 0.5, duree: B ? fin + 2.8 : dernier + 1.6 };
}
