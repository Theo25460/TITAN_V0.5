// Repris tel quel de claude/finition-visuelle (commit 66a9daf87), tools/grand-jeu/village-habitants/outils.mjs. Le corriger là-bas, puis le recopier ici.
// Les outils de ces habitants, écrits comme ceux de village/jeu/outils.mjs (même classe Forme, même sens : y suit le manche, vers le haut du poing). Formes tracées par le code.
// manche : l'outil suit un nœud (place et orientation). charge : il se tient entre prise_R et prise_L, face à soi. pend : il pend à un nœud, toujours d'aplomb.
// PORTE dit ce que chacun tient, et à quel nœud, pendant les gestes « outil » et « outil_marche ».
const deux = (...q) => ({ outil: q, outil_marche: q });
export const PORTE = {
  isaure: deux(["baton_haut", "manche_R"]), joren: deux(["seau_plein", "prise_R"], ["seau_plein", "prise_L"]), marthe: { outil: [["beche_posee", "manche_R"]], outil_marche: [["beche_epaule", "manche_R"]] }, lison: deux(["corbeille"]),
  tomaz: deux(["poutre_epaule", "epaule_R"]), odile: deux(["baton_route", "manche_R"], ["panier_pommes", "prise_L"]), sacha: deux(["lanterne", "prise_R"]), gil: { outil: [["rame", "manche_R"]], outil_marche: [["rame_epaule", "manche_R"]] }, anselme: deux(["canne_appui", "manche_R"], ["cahier", "poitrine"]),
};
const CLAIR = [0.50, 0.41, 0.31], BOIS = [0.38, 0.30, 0.22], FER = [0.31, 0.32, 0.35], OSIER = [0.52, 0.40, 0.25], CROUTE = [0.50, 0.32, 0.20], DOREE = [0.57, 0.39, 0.25], MIE = [0.74, 0.64, 0.50];
export const modeles = (T) => {
  const M = (sx, sy, sz, ry, x, y, z) => new T.Matrix4().makeRotationY(ry).scale(new T.Vector3(sx, sy, sz)).setPosition(x, y, z);
  // une bêche : s = 1, le fer en haut (sur l'épaule) ; s = -1, le fer en bas (posée) ; a : où la main tient, depuis la poignée
  const beche = (o, s, a) => { const y = (v) => s * (v - a); return o.tige([0, y(0), 0], [0, y(1.05), 0], 0.017, CLAIR).tige([-0.06, y(0), 0], [0.06, y(0), 0], 0.016, CLAIR).tige([0, y(0.93), 0], [0, y(1.07), 0], 0.022, FER, 0.022).bloc(0, y(1.13), 0, 0.200, 0.17, 0.010, FER).pousse(new T.SphereGeometry(1, 16, 8), FER, M(0.100, 0.115, 0.006, 0, 0, y(1.21), 0)).bloc(0, y(1.045), 0, 0.212, 0.014, 0.026, FER); };
  const rame = (o, d) => o.tige([0, -1.12 + d, 0], [0, 0.62 + d, 0], 0.020, CLAIR, 0.018).bloc(0, 0.90 + d, 0, 0.150, 0.56, 0.022, [0.56, 0.47, 0.36]).pousse(new T.CylinderGeometry(0.075, 0.075, 0.022, 14), [0.56, 0.47, 0.36], new T.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 1.18 + d, 0)).tige([0, 0.62 + d, 0], [0, 1.08 + d, 0], 0.016, CLAIR, 0.008).bloc(0, 1.08 + d, 0, 0.153, 0.09, 0.025, [0.26, 0.31, 0.34]);
  const poutre = (o) => {
    let g = 7; const h = () => (g = (g * 16807) % 2147483647) / 2147483647, L = 2.10, z0 = -1.15, N = 14, D = 0.065;
    // le tour de la poutre : quatre faces de six fils, une arête rabattue entre deux
    const tour = [], ton = []; for (let f = 0; f < 4; f++) { const a = (f * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); for (let k = 0; k <= 6; k++) { const u = -0.052 + (0.104 * k) / 6; tour.push([c * u + s * D, s * u - c * D]); if (k < 6) ton.push(0.80 + 0.34 * h()); } ton.push(1.20); }
    const n = tour.length, creux = Array.from({ length: (N + 1) * 4 }, () => (h() - 0.5) * 0.009), use = Array.from({ length: (N + 1) * 4 }, () => 1 - 0.10 * h() * h());
    const pt = (i, k) => { const f = Math.floor(k / 7), q = (k % 7) / 6, [x, y] = tour[k], b = q === 0 || q === 1 ? use[i * 4 + f] : 1, a = (f * Math.PI) / 2, d = creux[i * 4 + f] * Math.sin(Math.PI * q); return new T.Vector3(x * b + Math.sin(a) * d, y * b - Math.cos(a) * d + 0.065, z0 + (L * i) / N); };
    const plan = (P, c) => { const e = new T.BufferGeometry(), I = []; for (let i = 1; i < P.length - 1; i++) I.push(0, i, i + 1); e.setAttribute("position", new T.Float32BufferAttribute(P.flatMap((v) => v.toArray()), 3)); e.setIndex(I); e.computeVertexNormals(); o.pousse(e, c, new T.Matrix4()); };
    for (let k = 0; k < n; k++) { let t = ton[k]; for (let i = 0; i < N; i++) { if (k % 7 !== 6 && h() < 0.22) t = 0.74 + 0.42 * h(); const m = (k + 1) % n; plan([pt(i, k), pt(i, m), pt(i + 1, m), pt(i + 1, k)], [0.44 * t, 0.325 * t, 0.225 * t]); } }
    for (const [i, s] of [[0, -1], [N, 1]]) for (let r = 0; r < 4; r++) { const e = 1 - r * 0.25, P = Array.from({ length: n }, (_, k) => { const v = pt(i, k); return new T.Vector3(0.012 * r + v.x * e, 0.065 + (v.y - 0.065) * e, v.z + s * 0.002 * r); }); plan(s > 0 ? P : P.reverse(), r % 2 ? [0.46, 0.34, 0.22] : [0.62, 0.50, 0.35]); }
    return o;
  };
  // une miche : une boule de croûte, un dos plus doré, trois entailles claires
  const miche = (o, x, y, z, a, k) => { o.pousse(new T.SphereGeometry(1, 14, 9), CROUTE, M(0.150 * k, 0.078 * k, 0.092 * k, a, x, y, z)).pousse(new T.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, 1.05), DOREE, M(0.151 * k, 0.081 * k, 0.093 * k, a, x, y, z)); const c = Math.cos(a), s = Math.sin(a); for (const d of [-0.070, 0, 0.070]) { const u = d * k, h = y + 0.081 * k * Math.sqrt(1 - (d / 0.150) ** 2) - 0.004; o.pousse(new T.SphereGeometry(1, 8, 5), MIE, M(0.013 * k, 0.010, 0.052 * k, a + 0.55, x + c * u, h, z - s * u)); } return o; };
  return {
    baton_haut: { manche: 1, f: (o) => o.tige([0, -1.02, 0], [0.012, -0.30, 0], 0.016, BOIS, 0.019).tige([0.012, -0.30, 0], [0, 0.40, 0], 0.019, BOIS, 0.021).tige([0, 0.40, 0], [0.014, 0.80, 0], 0.021, BOIS, 0.030).tige([0.004, 0.50, 0], [0.007, 0.58, 0], 0.027, OSIER, 0.028) },
    beche_epaule: { manche: 1, f: (o) => beche(o, 1, 0.26) },
    beche_posee: { manche: 1, f: (o) => beche(o, -1, 0.26) },
    baton_route: { manche: 1, f: (o) => o.tige([0, -1.00, 0], [0.010, 0, 0], 0.014, BOIS, 0.017).tige([0.010, 0, 0], [0, 0.48, 0], 0.017, BOIS, 0.022) },
    canne_appui: { manche: 1, f: (o) => o.tige([0, -0.89, 0], [0, 0.03, 0], 0.012, [0.30, 0.21, 0.15], 0.015).tige([0, 0.03, -0.045], [0, 0.03, 0.065], 0.016, [0.30, 0.21, 0.15]) },
    // la rame : debout à côté de lui, pale en l'air ; sur l'épaule quand il marche
    rame: { manche: 1, f: (o) => rame(o, 0) },
    rame_epaule: { manche: 1, f: (o) => rame(o, -0.42) },
    // une poutre équarrie à la hache : arêtes rabattues, faces qui ondulent, fil du bois, bouts en cernes
    poutre_epaule: { manche: 1, f: poutre },
    cahier: { manche: 1, f: (o) => o.bloc(0, 0, 0, 0.185, 0.245, 0.030, [0.30, 0.21, 0.16]).bloc(0.004, 0, 0, 0.183, 0.232, 0.022, [0.78, 0.73, 0.60]).bloc(-0.05, 0, 0.001, 0.014, 0.247, 0.032, [0.52, 0.40, 0.25]) },
    lanterne: { pend: 1, f: (o) => { o.tige([-0.05, -0.12, 0], [0, 0, 0], 0.005, [0.15, 0.13, 0.11]).tige([0.05, -0.12, 0], [0, 0, 0], 0.005, [0.15, 0.13, 0.11]).tige([0, -0.165, 0], [0, -0.115, 0], 0.088, [0.15, 0.13, 0.11], 0.045, 8).tige([0, -0.345, 0], [0, -0.165, 0], 0.056, [1.0, 0.78, 0.42], 0.056, 8).tige([0, -0.370, 0], [0, -0.340, 0], 0.084, [0.15, 0.13, 0.11], 0.080, 8); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) o.tige([x * 0.05, -0.345, z * 0.05], [x * 0.05, -0.165, z * 0.05], 0.006, [0.15, 0.13, 0.11]); return o; } },
    panier_pommes: { pend: 1, f: (o) => { o.tige([0, -0.40, 0], [0, -0.22, 0], 0.13, OSIER, 0.185, 14).tige([0, -0.225, 0], [0, -0.205, 0], 0.190, BOIS, 0.190, 14).tige([-0.18, -0.21, 0], [-0.09, -0.03, 0], 0.011, BOIS).tige([0.18, -0.21, 0], [0.09, -0.03, 0], 0.011, BOIS).tige([-0.09, -0.03, 0], [0.09, -0.03, 0], 0.012, BOIS);
      [[0, 0], [0.095, 0.01], [-0.090, 0.03], [0.04, 0.090], [-0.05, -0.085], [0.06, -0.075], [-0.035, 0.095]].forEach(([x, z], i) => o.pousse(new T.SphereGeometry(1, 9, 6), [[0.42, 0.17, 0.13], [0.46, 0.40, 0.20], [0.36, 0.20, 0.13]][i % 3], M(0.046, 0.043, 0.046, i, x, -0.190 + (i ? 0 : 0.02), z))); return o; } },
    corbeille: { charge: 1, f: (o) => { o.tige([0, -0.03, 0.06], [0, 0.06, 0.06], 0.19, OSIER, 0.25, 18).tige([0, 0.055, 0.06], [0, 0.078, 0.06], 0.258, BOIS, 0.258, 18).tige([0, 0.079, 0.06], [0, 0.081, 0.06], 0.235, [0.34, 0.26, 0.18], 0.235, 18); miche(o, -0.105, 0.115, 0.075, 1.25, 1.0); miche(o, 0.095, 0.115, 0.105, 1.75, 1.0); return miche(o, 0.0, 0.165, 0.03, 0.15, 0.95); } },
    // l'eau : claire au bord, où l'on voit le bois, sombre au milieu, avec un reflet du ciel
    seau_plein: { pend: 1, f: (o) => o.tige([0, -0.52, 0], [0, -0.24, 0], 0.115, CLAIR, 0.150, 14).tige([0, -0.242, 0], [0, -0.238, 0], 0.139, BOIS, 0.139, 14).tige([0, -0.241, 0], [0, -0.236, 0], 0.126, [0.27, 0.30, 0.27], 0.126, 14).tige([0, -0.240, 0], [0, -0.234, 0], 0.108, [0.14, 0.23, 0.25], 0.108, 14).pousse(new T.SphereGeometry(1, 10, 4), [0.62, 0.72, 0.76], M(0.060, 0.002, 0.014, 0.5, -0.030, -0.2335, 0.040)).pousse(new T.SphereGeometry(1, 8, 4), [0.46, 0.57, 0.61], M(0.030, 0.002, 0.008, 0.5, 0.035, -0.2335, -0.020)).tige([0, -0.33, 0], [0, -0.30, 0], 0.146, FER, 0.149, 14).tige([0, -0.47, 0], [0, -0.445, 0], 0.122, FER, 0.125, 14).tige([-0.145, -0.24, 0], [-0.04, 0, 0], 0.007, FER).tige([0.145, -0.24, 0], [0.04, 0, 0], 0.007, FER).tige([-0.045, 0, 0], [0.045, 0, 0], 0.011, BOIS) },
  };
};
