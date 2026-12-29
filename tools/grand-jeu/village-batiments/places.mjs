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
// Le soir, les vitres s'allument : k, de 0 (le jour) à 1 (la nuit), par exemple le k de Soir. À appeler quand k change, pour tout bâtiment qui a des vitres (auberge, lanternes de la tour), à n'importe quel niveau. Aucune lampe, aucun dessin de plus : la teinte des vitres monte seule.
const VITRE = [[0.70, 0.47, 0.27], [0.62, 0.42, 0.26], [0.34, 0.31, 0.31], [0.40, 0.37, 0.37]], FLAMME = [[1.84, 1.24, 0.22], [1.80, 1.18, 0.20], [1.66, 0.98, 0.14], [1.70, 1.02, 0.16]];
export function allumer(o, k) {
  let n = 0; o.traverse((x) => {
    const a = x.geometry?.attributes._t; if (!a) return; const L = (x.userData.vitres ??= Array.from({ length: a.count }, (_, i) => [i, VITRE.findIndex((c) => c.every((v, j) => Math.abs(a.getComponent(i, j) * 2 - v) < 0.025))]).filter((q) => q[1] >= 0));
    for (const [i, c] of L) for (let j = 0; j < 3; j++) a.setComponent(i, j, (VITRE[c][j] + (FLAMME[c][j] - VITRE[c][j]) * k) / 2); a.needsUpdate = true; n += L.length;
  });
  return n;
}
