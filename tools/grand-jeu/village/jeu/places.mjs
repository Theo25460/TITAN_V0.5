// Ce que les modules des bâtiments partagent. Aucune dépendance.
export const P = Math.PI;
// Le repère d'un bâtiment posé en (x, z) et tourné de t : ici() donne un point du monde, lieu() des pieds et un cap.
export const repere = (S) => { const c = Math.cos(S.t || 0), s = Math.sin(S.t || 0), ici = (x, z) => ({ x: S.x + x * c + z * s, z: S.z - x * s + z * c }); return { ici, lieu: (x, z, cap, plus) => ({ ...ici(x, z), cap: cap + (S.t || 0), ...plus }) }; };
// Les étapes : la pose (uPose) où chaque journée s'arrête. n : combien ; neuf : le bâtiment part de rien (niveau 1). Sinon ce qui était déjà là est en place dès .10.
export const etapes = (n, neuf) => Array.from({ length: n + 1 }, (_, k) => (neuf ? +(k / n).toFixed(4) : +(0.1 + (0.9 * k) / n).toFixed(4)));
export const TON = { FER: [0.50, 0.52, 0.56], ACIER: [0.70, 0.72, 0.77], SOMBRE: [0.42, 0.42, 0.46], BOIS: [1.0, 0.80, 0.60], VIEUX: [0.80, 0.66, 0.52], NEUF: [1.18, 0.98, 0.74], CUIR: [0.50, 0.36, 0.26], ROUGE: [1.75, 0.70, 0.20], EAU: [0.36, 0.46, 0.50], OSIER: [0.95, 0.72, 0.44], TERRE: [0.86, 0.52, 0.36], LIN: [0.96, 0.92, 0.84] };
// Des formes courtes au-dessus du Moule f de jeu/choses.mjs. met(nom, où, dessin, plus) : une pièce de plus, dessinée autour des pieds de celui qui s'en sert (devant : +z).
export function atelier(f, t0 = 0) {
  const L = [], uni = (te) => ({ mat: "uni", bout: te });
  return {
    L, uni,
    met(nom, q, dessin, plus = {}) { const i = f.piece(); dessin(); L.push({ nom, i, x: q.x, z: q.z, ry: q.cap ?? t0, h: 0, ...plus }); },
    bloc: (x, y, z, l, h, p, te) => f.barre([x - l / 2, y, z], [x + l / 2, y, z], p, h, te, uni(te)),
    tige: (a, b, r, te, r2 = r, n = 7) => f.rondin(a, b, r, te, { r2, n, mat: "uni", bout: te, bord: te }),
    pot: (x, y, z, r, h, te, dedans = te, n = 12) => f.tour([[0.01, 0], [r * 0.75, 0], [r, h * 0.45], [r * 0.9, h], [r * 0.78, h], [r * 0.7, h * 0.8], [0.01, h * 0.78]], [te, te, te, te, te, dedans, dedans], { n, c: [x, y, z] }),
    // une table : plateau de trois planches, quatre pieds
    table: (x, z, l, p, h, te, pied) => { for (const k of [-1, 0, 1]) f.barre([x - l / 2, h - 0.022, z + (k * p) / 3], [x + l / 2, h - 0.022, z + (k * p) / 3], p / 3 - 0.006, 0.044, te); for (const a of [-1, 1]) for (const b of [-1, 1]) f.barre([x + a * (l / 2 - 0.08), -0.05, z + b * (p / 2 - 0.06)], [x + a * (l / 2 - 0.08), h - 0.044, z + b * (p / 2 - 0.06)], 0.07, 0.07, pied || te); },
  };
}
// Le soir, les vitres et les lanternes s'allument, et leur lueur gagne le bois et la pierre autour d'elles. k, de 0 (le jour) à 1 (la nuit), par exemple le k de Soir.
// À appeler quand k change, sur le bâtiment chargé et placé, à n'importe quel niveau. Aucune lampe, aucun dessin de plus : seules les teintes des sommets montent.
const VITRE = [[0.70, 0.47, 0.27], [0.62, 0.42, 0.26], [0.34, 0.31, 0.31], [0.40, 0.37, 0.37]], FLAMME = [[1.90, 1.06, 0.20], [1.72, 0.84, 0.15], [1.42, 0.62, 0.10], [1.84, 0.98, 0.18]], PORTEE = 2.1, LUEUR = [1.9, 0.9, 0.1];
export function allumer(o, k) {
  let n = 0; o.updateWorldMatrix?.(true, true); o.traverse((x) => {
    const a = x.geometry?.attributes._t; if (!a) return; const N = (x.userData.nuit ??= preparer(x, a)); N.k = k; n += N.vitres.length;
    for (const [i, c] of N.vitres) for (let j = 0; j < 3; j++) a.setComponent(i, j, (VITRE[c][j] + (FLAMME[c][j] - VITRE[c][j]) * k) / 2);
    for (const [i, f] of N.autour) for (let j = 0; j < 3; j++) a.setComponent(i, j, Math.max(N.jour[i * 3 + j], Math.min(0.72, N.jour[i * 3 + j] * (1 + LUEUR[j] * f * k))));
    if (N.vitres.length) a.needsUpdate = true;
  });
  return n;
}
const haut = (d) => (d > 0 ? d * 2.2 : d);                                         // la lueur tombe plus qu'elle ne monte : elle ne passe pas par-dessus un toit
function preparer(x, a) {
  // une vitre : la toile (5) ou la matière unie (6), et l'une des quatre teintes de verre ; un bardeau de la même couleur n'en est pas une
  const e = x.matrixWorld.elements, p = x.geometry.attributes.position, m = x.geometry.attributes._m, n = a.count, jour = new Float32Array(n * 3), P = new Float32Array(n * 3), vitres = [], autour = [];
  for (let i = 0; i < n; i++) { const u = p.getX(i), v = p.getY(i), w = p.getZ(i); for (let j = 0; j < 3; j++) { jour[i * 3 + j] = a.getComponent(i, j); P[i * 3 + j] = e[j] * u + e[4 + j] * v + e[8 + j] * w + e[12 + j]; } const c = m && Math.round(m.getX(i) * 16) < 5 ? -1 : VITRE.findIndex((q) => q.every((t, j) => Math.abs(jour[i * 3 + j] * 2 - t) < 0.025)); if (c >= 0) vitres.push([i, c]); }
  const la = new Set(vitres.map((q) => q[0]));
  for (let i = 0; i < n; i++) { if (la.has(i)) continue; let d = PORTEE * PORTEE; for (const [v] of vitres) { const q = (P[i * 3] - P[v * 3]) ** 2 + haut(P[i * 3 + 1] - P[v * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[v * 3 + 2]) ** 2; if (q < d) d = q; } const f = (1 - Math.sqrt(d) / PORTEE) ** 2; if (f > 0.004) autour.push([i, f]); }
  return { vitres, autour, jour, k: 0 };
}
// Quand une teinte du bâtiment change (les volets), la nuit repart de la nouvelle.
export const reteindre = (x, i, t) => { const N = x.userData.nuit; if (N) for (let j = 0; j < 3; j++) N.jour[i * 3 + j] = t[j] / 2; };

// Les dégâts. etat : 0 sain, 1 abîmé, 2 ravagé. refait, de 0 à 1 : ce que les habitants ont déjà remis, dans l'ordre où le bâtiment se construit.
// À appeler sur le bâtiment chargé, et sur son fichier nom-N-degats.glb. Rien n'est ajouté au dessin : les triangles partis sont ôtés de la liste, l'ombre suit toute seule.
export const classe = (m) => { const v = Math.round(m * 255), k = Math.floor((v + 1) / 16); return Math.max(0, v - Math.round((k * 255) / 16)); };
// La même information en attribut, pour un matériau qui préfère cacher lui-même : une valeur de 0 à 5 par sommet.
export const classes = (g) => { const a = g.attributes._m, r = new Uint8Array(a.count); for (let i = 0; i < r.length; i++) r[i] = classe(a.getX(i)); return r; };
// 6 : jamais (degats.mjs : ce qui ne sert pas quand c'est la griffe qui choisit le trou)
const VU = [[1, 1, 1, 0, 0, 0], [1, 0, 1, 1, 1, 0], [1, 0, 0, 0, 1, 1]];                // par état, les classes 0 à 5 que l'on voit
// onde : l'effondrement en cours ; un triangle dont le tour (w) n'est pas venu se voit encore comme au premier coup
export function degats(o, etat, refait = 0, onde = null) {
  o.traverse((x) => {
    const g = x.geometry, a = g?.attributes._m; if (!a || !g.index) return;
    const D = (x.userData.degats ??= (() => { const I = g.index.array, n = I.length / 3, c = new Uint8Array(n), r = new Float32Array(n); let un = false; for (let i = 0; i < n; i++) { const k = I[i * 3]; c[i] = classe(a.getX(k)); r[i] = a.getY(k); un ||= c[i] > 0; } return { sain: g.index, c, r, un }; })()); if (!D.un) return;
    if (!etat) { if (g.index !== D.sain) g.setIndex(D.sain); return; }
    // refaire : les pièces parties reviennent dans leur ordre de pose, et ce qui traînait s'en va en même temps
    const I = D.sain.array, L = new I.constructor(I.length), V = VU[etat], P = D.c.length; let n = 0, rang = null;
    if (refait > 0) { rang = [...D.r.keys()].filter((i) => D.c[i] && D.c[i] < 6).sort((p, q) => D.r[p] - D.r[q]); const f = new Uint8Array(P); rang.forEach((i, k) => { if (k / rang.length < refait) f[i] = 1; }); rang = f; }
    for (let i = 0; i < P; i++) { const k = D.c[i], v = rang?.[i] ? VU[0][k] : onde !== null && D.w && D.w[i] > onde ? VU[1][k] : V[k]; if (v) { L[n++] = I[i * 3]; L[n++] = I[i * 3 + 1]; L[n++] = I[i * 3 + 2]; } }
    const q = D.sain.clone(); q.array = L.slice(0, n); q.count = n; g.setIndex(q);
  });
}
