// Le plan d'une attaque : qui vient, qui la tour bat et quand, quel bâtiment casse et quand, puis la fuite. Un calcul pur, fait une seule fois avant le premier cri : ce que l'on regarde et ce que montre « Passer » viennent du même plan.
// Avis de Théo, 29 décembre 2026 : rapide, des monstres seulement, et l'on voit qui casse quoi. Dix secondes pour trois monstres, quinze pour douze, vingt-cinq au plus pour trente-huit.
import { hasard } from "./hasard.mjs";
export const SORTIE = 1.0, TIR = 2.0, RIVE = [-1.0, 30], LISIERE = 20.6, PAREIL = 1.2, SAUTS = [12, 9, 7, 5.5, 4, 3];                         // PAREIL : avant une coupe, on les voit quand même sortir du brouillard
// les quatre monstres (monstres.mjs). taille : à côté du modèle ; vite : sa course, en mètres par seconde ; vif : ses coups, à côté du modèle ; coups : combien il en faut pour casser ; cogne : de l'arrivée au coup qui casse ; large : sa place
export const SORTES = {
  rodeur: { taille: 1.7, vite: 10.5, vif: 1.5, coups: 2, cogne: 1.04, large: 1.0 }, griffu: { taille: 1.4, vite: 6.6, vif: 1.6, coups: 2, cogne: 1.25, large: 1.0 },
  massif: { taille: 1.32, vite: 5.4, vif: 1.7, coups: 2, cogne: 1.7, large: 1.25 }, colosse: { taille: 1.12, vite: 4.0, vif: 1.5, coups: 1, cogne: 1.12, large: 1.9 },
};
const loin = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), droit = (a, b) => loin(a, b) * 1.14;
// l'ordre dans lequel on les voit casser : le tour du village, en commençant par le côté le plus proche du lac ; la caméra tourne sans sauter. La tour cède la dernière : tant qu'elle tient, elle se bat
export function ronde(choses, lieux, p = RIVE) { const a = (n) => (Math.atan2(lieux[n][0], lieux[n][1]) + 2 * Math.PI) % (2 * Math.PI), L = choses.filter((n) => n !== "tour").sort((x, y) => a(x) - a(y)); if (L.length > 1 && loin(lieux[L.at(-1)], p) < loin(lieux[L[0]], p)) L.reverse(); return choses.includes("tour") ? [...L, "tour"] : L; }
// ombres : combien viennent ; entrent : combien arrivent jusqu'aux maisons ; fuient : combien s'enfuient à la fin ; coups : [{ tour, ombre, chose }], qui casse quoi (vagues.mjs) ; lieux : { nom: [x, z] }, où l'on frappe ; route(a, b) : la longueur du chemin ; tentes : ce qu'ils visent quand rien ne cassera ; pieges : [{ n, k: combien il en arrête }] ; grand : le monstre 1 est un géant
export function plan({ ombres, entrent, fuient = 0, coups = [], lieux, route = droit, tentes = [], pieges = [], grand = false, n = 1 }) {
  const g = hasard(n * 71 + ombres), B = coups.length, casses = [], K = pieges.reduce((a, p) => a + p.k, 0), A = ombres - entrent - K, M = [], parmi = (v) => (v < 0.5 ? "rodeur" : v < 0.8 ? "griffu" : "massif");
  // ceux qui arrivent jusqu'aux maisons : chacun court droit au bâtiment qu'il cassera
  const E = Array.from({ length: entrent }, (_, i) => ({ sorte: grand && !i ? "colosse" : "rodeur", meurt: null, passe: true, part: SORTIE + 0.1 + g() * 0.5 }));
  // à chaque tour, tous frappent en même temps ; on les voit céder l'un après l'autre. Le géant est lent : son bâtiment passe quand il y arrive.
  // but : quand le dernier devrait céder ; tard : le plus tard permis. hate : quand un ou deux monstres ont tout un village à casser, ils se pressent, un peu. saut : si cela ne suffit pas, l'image coupe d'un bâtiment à l'autre, et l'on ne voit que les derniers mètres de leur course
  const but = 11 + 9.5 * Math.min(1, Math.max(0, (ombres - 12) / 20)), tard = ombres > 12 ? 22.5 : 13, essayer = (hate, saut = Infinity) => {
    casses.length = 0; for (const m of E) Object.assign(m, { casse: [], ou: RIVE, libre: 0, hate, saut }); const quand = (m, nom, s = SORTES[m.sorte]) => Math.max(m.part, m.libre) + Math.min(route(m.ou, lieux[nom]) / (s.vite * hate), saut / (s.vite * hate) + (m.ou === RIVE ? PAREIL : 0.1)) + s.cogne / hate;
    let pas = 0; for (let tour = 1, p = RIVE; casses.length < B; tour++) {
      const C = coups.filter((c) => c.tour === tour), qui = (nom) => E[C.find((c) => c.chose === nom).ombre - 1], R = ronde(C.map((c) => c.chose), lieux, p); if (!pas) pas = B > 1 ? Math.max(1.2, Math.min(3, (but - quand(qui(R[0]), R[0])) / (B - 1))) : 1;
      const lent = R.find((nom) => qui(nom).sorte === "colosse"); if (lent) R.splice(R.indexOf(lent), 1);
      while (R.length || (lent && !casses.some((c) => c.n === lent))) { const t0 = casses.length ? casses.at(-1).t + pas : 0, nom = lent && !casses.some((c) => c.n === lent) && (!R.length || quand(qui(lent), lent) <= t0 + 0.4) ? lent : R.shift(), m = qui(nom), t = Math.max(quand(m, nom), t0, TIR + 0.3); m.casse.push(casses.length); casses.push({ n: nom, t }); m.libre = t + 0.2 / hate; p = m.ou = lieux[nom]; }
    }
    return !B || casses[B - 1].t <= Math.max(tard, 4.6 + (B - 1) * 1.2);
  };
  // assez vite, d'abord ; puis les coupes, les plus courtes possible. Au pire, on casse un peu plus tard
  const VITE = [1, 1.12, 1.25, 1.4]; VITE.some((h) => essayer(h)) || SAUTS.some((s) => VITE.slice(1).some((h) => essayer(h, s)));
  // celui qui a le temps d'arriver est lourd ; celui qui est pressé court à quatre pattes. Le dernier à casser file vite dans la forêt
  for (const m of E) { delete m.ou; delete m.libre; if (m.saut === Infinity) delete m.saut; if (m.sorte === "colosse") continue; if (!m.casse.length) { m.sorte = parmi(g()); m.hate = 1; delete m.saut; continue; } const tient = (s) => { let t = m.part, ou = RIVE; for (const j of m.casse) { const c = casses[j]; if (t + route(ou, lieux[c.n]) / s.vite + s.cogne > c.t) return false; t = c.t + 0.2; ou = lieux[c.n]; } return true; }, L = ["massif", "griffu"].filter((q) => tient(SORTES[q])); if (L.length && !(fuient && m.casse.includes(B - 1))) { m.sorte = L[Math.floor(g() * L.length)]; m.hate = 1; delete m.saut; } }
  const fin = B ? casses[B - 1].t : 0, dernier = B ? fin - 0.5 : TIR + Math.max(0, A - 1) * (A > 12 ? 0.42 : A > 4 ? 0.62 : 1.5), apres = (j) => Array.from({ length: Math.max(0, B - j) }, (_, k) => j + k);
  // ceux que la tour arrête avant : les premiers tirs partent coup sur coup, les suivants pendant que les autres cassent. Ils courent vers le bâtiment que l'on regardera à ce moment-là
  const tirs = Array.from({ length: A }, (_, i) => TIR + (A > 1 ? (dernier - TIR) * (i / (A - 1)) ** (B ? 1.8 : 1) : 0));
  for (const t of tirs) { const j = casses.findIndex((c) => c.t >= t); M.push({ sorte: parmi(g()), meurt: t, casse: [], suite: apres(j < 0 ? B - 1 : j), part: B && t < casses[0].t + 3 ? SORTIE + g() * Math.min(1.0, Math.max(0, t - TIR)) : Math.max(SORTIE, t - (B ? 4.2 : 2.6) - g()) }); }
  // le géant que la tour arrête ferme la marche. Il faut trois traits pour le battre
  if (grand && !entrent && A) Object.assign(M[A - 1], { sorte: "colosse", part: Math.min(M[A - 1].part, SORTIE + 1) });
  // ceux qu'un piège arrête courent droit dessus, en tête. Un piège qui n'arrête personne ralentit quand même quelqu'un : on l'a payé, on le voit agir
  pieges.forEach((p, q) => { for (let i = 0; i < p.k; i++) M.push({ sorte: g() < 0.7 ? "rodeur" : "griffu", meurt: null, piege: q, casse: [], suite: [], part: SORTIE + q * 0.12 + g() * 0.25 }); if (!p.k && (E[0] || M[0])) (E.find((m) => m.detour === undefined) || M.find((m) => m.detour === undefined) || {}).detour = q; });
  // après son bâtiment : la tour bat celui qui doit tomber, juste après son dernier coup ; les autres frappent encore ailleurs, puis attendent les derniers à la lisière
  // chacun aide encore ses voisins tant qu'il lui reste de quoi courir à la lisière avant le dernier coup : c'est là, du côté du dernier bâtiment, qu'on les verra tous
  const der = B ? lieux[casses[B - 1].n] : RIVE, bord = [Math.sign(der[0] || 1) * LISIERE, der[1]], aTemps = (m, k) => casses[k].t + 0.25 + route(lieux[casses[k].n], bord) / (SORTES[m.sorte].vite * m.hate) < fin;
  E.forEach((m, i) => { const j = m.casse.at(-1) ?? -1; if (i >= fuient) m.apres = j < 0 ? B - 1 : j; m.suite = m.apres !== undefined ? (m.casse.length ? [...m.casse] : apres(Math.max(0, B - 1))) : [...m.casse, ...apres(j + 1 + (i % 3)).filter((k) => k < B - 1 && aTemps(m, k))]; M.push(m); });
  for (const m of M) { m.grand = m.sorte === "colosse"; if (!B) { m.suite = []; m.tente = tentes.length ? tentes[Math.floor(g() * Math.min(3, tentes.length))] : "place"; if (m.apres !== undefined) { m.meurt = dernier + 0.6 + g() * 0.6; delete m.apres; } } m.k = g(); }
  M.sort((a, b) => a.part - b.part); const reste = E.filter((m) => m.apres === B - 1).length;
  // la fin : une seconde et demie, pas plus. Ceux qui restent se retournent à la lisière, puis la forêt les avale
  return { M, casses, tirs, pieges: pieges.map((p) => ({ ...p })), fuient, bord, fuite: B ? fin + 0.45 : dernier + (entrent ? 1.4 : 0.5), duree: B ? fin + (fuient ? 1.9 : 1.2 + reste * 0.2) : dernier + 1.6 + (entrent ? 1 : 0) };
}
