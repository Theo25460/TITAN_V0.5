// Le plan d'une attaque : par petits groupes. Chacun sort d'un côté du village, la tour en bat, un piège en prend, celui qui passe casse un bâtiment ; puis le groupe suivant entre. Le géant vient seul, à la fin. Un calcul pur, fait une seule fois avant le premier cri : ce que l'on regarde et ce que montre « Passer » viennent du même plan.
// Avis de Théo, 30 décembre 2026 : trop de monstres en même temps. Jamais plus de cinq vivants à la fois ; trois monstres en huit secondes environ, trente-huit en quarante au plus.
import { hasard } from "./hasard.mjs";
// A_LA_FOIS : combien de vivants au plus ; RESTENT : le groupe suivant entre quand il n’en reste pas plus à attaquer ; GROUPE : la taille d'un groupe ; VIF : la course de celui qui passe ; SAUT : un seul monstre pour plusieurs bâtiments, l'image arrive avant lui et l'on ne voit que ses derniers mètres ; DETOUR : ce que ce passage coûte, compté en mètres de course (la chute que l'on regarde, l'image qui glisse, ses derniers mètres)
export const SORTIE = 1.0, A_LA_FOIS = 5, RESTENT = 1, GROUPE = 4, VIF = 1.15, SAUT = 7, DETOUR = 9.5, RIVE = [-1.0, 30], LISIERE = 20.6, BORD = 21.5;
// les quatre monstres (monstres.mjs). taille : à côté du modèle ; vite : sa course, en mètres par seconde ; vif : ses coups, à côté du modèle ; coups : combien il en faut pour casser ; cogne : de l'arrivée au coup qui casse ; large : sa place
export const SORTES = {
  rodeur: { taille: 1.7, vite: 10.5, vif: 1.5, coups: 2, cogne: 1.04, large: 1.0 }, griffu: { taille: 1.4, vite: 6.6, vif: 1.6, coups: 2, cogne: 1.25, large: 1.0 },
  massif: { taille: 1.32, vite: 5.4, vif: 1.7, coups: 2, cogne: 1.7, large: 1.25 }, colosse: { taille: 1.12, vite: 4.0, vif: 1.5, coups: 1, cogne: 1.12, large: 1.9 },
};
// de combien chacun peut bondir pour atteindre ce qu'il casse, en mètres : les gros gardent les pattes par terre
export const BOND = { rodeur: 2.1, griffu: 1.7, massif: 0, colosse: 0 };
const loin = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), droit = (a, b) => loin(a, b) * 1.14, parts = (n, k) => Array.from({ length: k }, (_, i) => Math.floor(((i + 1) * n) / k) - Math.floor((i * n) / k));
// l'ordre dans lequel on les voit casser : le tour du village, en commençant par le côté le plus proche du lac ; la caméra tourne sans sauter. La tour cède la dernière : tant qu'elle tient, elle se bat
export function ronde(choses, lieux, p = RIVE) { const a = (n) => (Math.atan2(lieux[n][0], lieux[n][1]) + 2 * Math.PI) % (2 * Math.PI), L = choses.filter((n) => n !== "tour").sort((x, y) => a(x) - a(y)); if (L.length > 1 && loin(lieux[L.at(-1)], p) < loin(lieux[L[0]], p)) L.reverse(); return choses.includes("tour") ? [...L, "tour"] : L; }
// d'où l'on peut sortir pour courir à un bâtiment : du brouillard du lac, ou d'entre les arbres, d'un côté ou de l'autre. Les meilleures d'abord : ni collé au mur, ni trop loin. libre(x, z) : la place où l'on peut marcher la plus proche ; cache(x, z) : un bâtiment empêcherait de les voir sortir
export function sorties(lieu, route = droit, libre = (x, z) => [x, z], cache = () => false) {
  const L = [...[-7, RIVE[0], 6].map((x) => ["lac", x, RIVE[1]]), ...[-1, 1].flatMap((s) => [-8, -4, 0, 4, 8].map((d) => [s < 0 ? "ouest" : "est", s * BORD, Math.max(-33, Math.min(27, lieu[1] + d))]))].filter(([, x, z]) => loin([x, z], lieu) < 27).map(([cote, x, z]) => { const ou = libre(x, z); return { cote, ou, l: route(ou, lieu), cache: cache(...ou) }; });
  if (!L.length) L.push({ cote: "lac", ou: libre(...RIVE), l: route(RIVE, lieu) }); const cout = (q) => (q.cache ? 9 : 0) + (q.l < 8.5 ? (8.5 - q.l) * 4 : Math.abs(q.l - 11)); return L.sort((a, b) => cout(a) - cout(b));
}
// grands : les mêmes places pour le géant, qui frappe de plus loin ; sortir : sorties(…) sur la vraie carte
// ombres : combien viennent ; entrent : combien arrivent jusqu'aux maisons ; fuient : combien s'enfuient à la fin ; coups : [{ tour, ombre, chose }], qui casse quoi (vagues.mjs) ; lieux : { nom: [x, z] }, où l'on frappe ; tentes : ce qu'ils visent quand rien ne cassera ; pieges : [{ n, k: combien il en arrête, ou }] ; grand : le monstre 1 est un géant
// trop long pour ce nombre de monstres (le géant seul face à sept bâtiments, par exemple) : les groupes montent à cinq et le géant se presse ; au-delà de 1,5 : seulement si c'est encore bien trop long, un géant seul face à dix bâtiments
export const vise = (ombres) => 7.4 + (ombres - 3) * 0.87;
export function plan(e) { const o = { ...e, issues: {}, issuesG: {} }; let P = null; for (const [groupe, presse] of [[GROUPE, 1], [A_LA_FOIS, 1.25], [A_LA_FOIS, 1.5], [A_LA_FOIS, 1.75], [A_LA_FOIS, 2]]) { if (presse > 1.5 && P.duree < Math.min(39.4, vise(o.ombres) + 4)) break; const Q = tracer(o, groupe, presse); if (!P || Q.duree < P.duree) P = Q; if (P.duree < Math.min(39.4, vise(o.ombres) + 0.7)) break; } return P; }
function tracer({ ombres, entrent, fuient = 0, coups = [], lieux, route = droit, sortir = (a) => sorties(a, route), issues, issuesG, tentes = [], pieges = [], grand = false, grands = lieux, n = 1 }, GROUPE, presse) {
  const g = hasard(n * 71 + ombres), B = coups.length, K = pieges.reduce((a, p) => a + p.k, 0), M = [], parmi = (v) => (v < 0.5 ? "rodeur" : v < 0.8 ? "griffu" : "massif"), geant = !grand ? null : entrent ? "passe" : "tombe", ici = (Q, I, nom) => I[nom] || (I[nom] = Q[nom] ? sortir(Q[nom]) : [{ cote: "lac", ou: RIVE, l: 28 }]), S = (nom) => ici(lieux, issues, nom);
  // ceux qui arrivent jusqu'aux maisons, et combien de bâtiments chacun casse. Le géant prend les derniers : la tour, s'il peut
  const E = Array.from({ length: entrent }, (_, i) => ({ i, nb: coups.filter((c) => c.ombre === i + 1).length })), petits = geant === "passe" ? E.slice(1) : E, R = ronde(coups.map((c) => c.chose), lieux), casses = R.map((nom) => ({ n: nom }));
  // ceux que la tour bat après leur coup viennent d'abord, ceux qui s'enfuiront à la fin
  const porte = petits.filter((e) => e.nb).sort((a, b) => (a.i < fuient) - (b.i < fuient)), aide = petits.filter((e) => !e.nb).sort((a, b) => (a.i < fuient) - (b.i < fuient)); let j = 0; for (const e of porte) { e.casse = Array.from({ length: e.nb }, () => j++); } const duGeant = R.map((_, i) => i).slice(j);
  // les groupes. Un bâtiment par groupe : une petite histoire à la fois. S'il y a plus de groupes que de bâtiments, les premiers sont tous arrêtés
  const A = ombres - entrent - K - (geant === "tombe" ? 1 : 0), reste = A + petits.length, G = reste ? Math.max(porte.length, Math.ceil(reste / GROUPE)) : 0, lots = parts(reste, G).map((taille, i) => ({ taille, porte: porte[i - (G - porte.length)] || null, aide: [] }));
  // ceux qui passent sans rien casser aident : un par groupe, en commençant par les derniers
  const place = (l) => l.taille - (l.porte ? 1 : 0) - l.aide.length; for (const e of [...aide].reverse()) { const L = lots.filter((l) => place(l) > 0), m = Math.min(...L.map((l) => l.aide.length + (l.porte ? 0 : 2))); L.filter((l) => l.aide.length + (l.porte ? 0 : 2) === m).at(-1).aide.unshift(e); }
  // les pièges : ceux qu'ils prennent viennent du lac, par groupes eux aussi ; un groupe pour le piège, un groupe ailleurs, tour à tour
  const pris = pieges.flatMap((p, q) => (p.k ? parts(p.k, Math.ceil(p.k / (p.k > 12 ? A_LA_FOIS : GROUPE))).map((taille) => ({ taille, piege: q })) : [])), suite = []; while (pris.length || lots.length) { if (pris.length) suite.push(pris.shift()); if (lots.length) suite.push(lots.shift()); }
  // un piège qui n'arrête personne fait quand même reculer le géant : on l'a payé, on le voit agir. Du plus loin au plus près des maisons
  const detours = pieges.map((p, q) => q).filter((q) => !pieges[q].k).sort((a, b) => pieges[b].ou[1] - pieges[a].ou[1]);
  if (grand) suite.push({ taille: 1, geant, seul: true }); else if (detours.length) { const l = suite.find((q) => q.piege === undefined); if (l) l.detours = detours; }
  // où va chacun, d'où il sort, et le moins de temps qu'il faut pour que l'on voie tout
  const COTES = ["lac", "est", "ouest"], voulu = tentes.length ? tentes : ["place"], servi = {}, vus = {}; const temps = (nom, s, l, h) => l / (SORTES[s].vite * h) + SORTES[s].cogne / h;
  suite.forEach((q, i) => {
    const mien = q.geant ? duGeant : q.porte?.casse || []; q.casses = mien; let but = mien.length ? R[mien[0]] : null; if (!but && q.aide?.length) but = suite.slice(i + 1).map((s) => (s.geant ? duGeant : s.porte?.casse || [])).find((c) => c.length)?.map((c) => R[c])[0] || null;
    // rien à casser : on change de côté à chaque groupe, et de bâtiment
    if (!but && q.piege === undefined) { const C = voulu.flatMap((v) => S(v).filter((s) => s.l > 6 && !s.cache).map((s) => ({ v, s, c: (servi[s.cote] ?? -9) * 100 + (vus[v] || 0) * 20 + Math.abs(s.l - 13) }))).sort((a, b) => a.c - b.c)[0] || { v: voulu[i % voulu.length], s: S(voulu[i % voulu.length])[0] }; but = C.v; q.sortie = C.s; vus[but] = (vus[but] || 0) + 1; }
    const O = q.geant ? grands : lieux, SO = (nom) => (q.geant ? ici(O, issuesG, nom) : S(nom)); q.but = but; if (q.piege !== undefined || q.detours || (q.geant && detours.length)) { q.sortie = { cote: "lac", ou: RIVE, l: but ? route(RIVE, O[but] || [0, 0]) : 0 }; if (q.geant) q.detours = detours; }
    // le même côté trois fois de suite : on prend une autre sortie, si elle n'est pas trop loin
    q.sortie ||= SO(but).find((s) => s.l < 17 && !s.cache && !(suite[i - 1]?.sortie.cote === s.cote && suite[i - 2]?.sortie.cote === s.cote)) || SO(but)[0]; servi[q.sortie.cote] = i; const a = q.taille - (q.porte ? 1 : 0) - (q.aide?.length || 0), gros = q.geant ? "colosse" : "rodeur", h = q.geant ? 1.3 * presse : VIF * Math.min(1.08, presse); q.a = q.piege !== undefined || q.geant ? 0 : a;
    const chemin = (q.detours?.length ? q.detours.reduce(([l, p], d) => [l + loin(p, pieges[d].ou), pieges[d].ou], [0, RIVE]) : [0, q.sortie.ou]), l = q.detours?.length ? chemin[0] + (O[but] ? Math.min(DETOUR, route(chemin[1], O[but])) : 8) : q.sortie.l;
    if (q.piege !== undefined) q.min = (loin(RIVE, pieges[q.piege].ou) * 1.05) / (8.4 * presse) + 0.75; else if (q.geant === "tombe") q.min = 3.0 + ((q.detours?.length || 0) * 1.1) / presse; else { q.premier = q.casses.length ? Math.max(temps(but, gros, l, h) + 0.1 + (q.detours?.length || 0) * 0.9, 0.85 + 0.36 * q.a + 0.3) : 0; q.min = Math.max(q.premier + 0.45, 0.95 + 0.36 * Math.max(0, q.a - 1) + 0.3, q.aide?.length && !q.casses.length ? temps(but, "rodeur", l, VIF) + 0.5 : 0) + q.casses.slice(1).reduce((s, c, k) => s + Math.min(DETOUR, route(O[R[q.casses[k]]], O[R[c]])) / (SORTES[gros].vite * h) + SORTES[gros].cogne / h + 0.55, 0); }
  });
  // le rythme : on vise huit secondes pour trois monstres, trente-huit pour trente-huit. S'il reste du temps, chacun prend le sien ; s'il en manque, on va au plus court
  const but = vise(ombres), fin = B && fuient ? 2.6 : 1.1, min = suite.reduce((a, q) => a + q.min, 0), geste = suite.filter((q) => q.geant).reduce((a, q) => a + q.min, 0), f = Math.max(1, Math.min(3, (but - SORTIE - fin - geste) / Math.max(0.1, min - geste))); let t = SORTIE;
  const groupes = suite.map((q, gr) => {
    const d = q.geant ? q.min : q.min * f, lent = d - q.min, casse = q.casses.length ? q.premier + lent * 0.5 : null, L = [], met = (m) => { const k = { gr, part: 0, tir: null, casse: [], suite: [], hate: 1, k: g(), ...m }; k.grand = k.sorte === "colosse"; L.push(M.push(k) - 1); return k; };
    // ceux que la tour arrête : l'un après l'autre, avant que le bâtiment cède. Chacun court déjà quand la lumière le touche
    const t0 = 0.85 + Math.min(1, lent * 0.25), t1 = Math.max(t0, casse !== null ? casse - 0.5 : d - 0.35); for (let i = 0; i < q.a; i++) { const tir = q.a > 1 ? t0 + ((t1 - t0) * i) / (q.a - 1) : casse !== null ? Math.min(t1, t0 + 0.3) : t1; met({ sorte: parmi(g()), tir, part: Math.max(0, tir - 1.25 - Math.min(1.1, lent * 0.4) - g() * 0.35), suite: q.casses.slice(0, 1), tente: q.but }); }
    // celui qui passe : lourd s'il a le temps d'arriver, sinon à quatre pattes
    if (q.porte) { const part = 0.12 + g() * 0.1, tient = ["massif", "griffu"].filter((s) => q.porte.nb === 1 && temps(q.but, s, q.sortie.l, 1) < casse - part - 0.05), s = tient.length ? tient[Math.floor(g() * tient.length)] : "rodeur"; met({ sorte: s, passe: true, part, casse: q.casses, suite: q.casses, hate: s === "rodeur" ? VIF * Math.min(1.08, presse) : 1, saut: SAUT, tente: q.but, ...(q.porte.i >= fuient ? { apres: q.casses.at(-1) } : {}) }); }
    for (const e of q.aide || []) met({ sorte: g() < 0.7 ? "rodeur" : "griffu", passe: true, part: 0.25 + g() * 0.25, suite: q.casses.slice(0, 1), tente: q.but, hate: VIF, frappes: q.casses.length ? 0 : 2, ...(e.i >= fuient ? { apres: q.casses[0] ?? -1 } : {}) });
    if (q.piege !== undefined) for (let i = 0; i < q.taille; i++) met({ sorte: g() < 0.7 ? "rodeur" : "griffu", piege: q.piege, part: g() * 0.3 });
    // le géant. La tour doit le toucher trois fois
    if (q.geant) met({ sorte: "colosse", hate: 1.3 * presse, casse: q.casses, suite: q.casses, saut: SAUT, tente: q.but, ...(q.geant === "tombe" ? { tir: q.min - 0.3 } : { passe: true, tient: [0.95, 1.6], frappes: q.casses.length ? 0 : 2, ...(fuient < 1 ? { apres: q.casses.at(-1) ?? -1 } : {}) }) }); if (q.detours) { const m = M[L[0]]; m.detours = [...q.detours]; m.loin = q.detours.length > 0; }
    const r = { t, d, casse, casses: q.casses, but: q.but, cote: q.sortie.cote, ou: q.sortie.ou, piege: q.piege, seul: !!q.seul, L }; t += d; return r;
  });
  // la lisière où les derniers survivants se retournent : la plus proche du dernier bâtiment
  const der = lieux[R.at(-1)] || RIVE, bord = [Math.sign(der[0] || 1) * LISIERE, der[1]];
  return { M, groupes, casses, presse, pieges: pieges.map((p) => ({ ...p })), fuient, bord, duree: t + fin };
}
