// Les outils de ces habitants, écrits comme ceux de village/jeu/outils.mjs (même classe Forme, même sens : y suit le manche, vers le haut du poing). Formes tracées par le code.
// manche : l'outil suit le nœud « manche_R ». charge : il se tient entre prise_R et prise_L, face à soi. pend : il pend à la main ; Joren en porte un à prise_R et un à prise_L.
const CLAIR = [0.50, 0.41, 0.31], BOIS = [0.38, 0.30, 0.22], FER = [0.31, 0.32, 0.35], OSIER = [0.52, 0.40, 0.25], CROUTE = [0.50, 0.32, 0.20], DOREE = [0.57, 0.39, 0.25], MIE = [0.74, 0.64, 0.50];
export const modeles = (T) => {
  const M = (sx, sy, sz, ry, x, y, z) => new T.Matrix4().makeRotationY(ry).scale(new T.Vector3(sx, sy, sz)).setPosition(x, y, z);
  // une bêche : s = 1, le fer en haut (sur l'épaule) ; s = -1, le fer en bas (posée) ; a : où la main tient, depuis la poignée
  const beche = (o, s, a) => { const y = (v) => s * (v - a); return o.tige([0, y(0), 0], [0, y(1.05), 0], 0.017, CLAIR).tige([-0.06, y(0), 0], [0.06, y(0), 0], 0.016, CLAIR).tige([0, y(0.93), 0], [0, y(1.07), 0], 0.022, FER, 0.022).bloc(0, y(1.13), 0, 0.200, 0.17, 0.010, FER).pousse(new T.SphereGeometry(1, 16, 8), FER, M(0.100, 0.115, 0.006, 0, 0, y(1.21), 0)).bloc(0, y(1.045), 0, 0.212, 0.014, 0.026, FER); };
  // une miche : une boule de croûte, un dos plus doré, trois entailles claires
  const miche = (o, x, y, z, a, k) => { o.pousse(new T.SphereGeometry(1, 14, 9), CROUTE, M(0.150 * k, 0.078 * k, 0.092 * k, a, x, y, z)).pousse(new T.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, 1.05), DOREE, M(0.151 * k, 0.081 * k, 0.093 * k, a, x, y, z)); const c = Math.cos(a), s = Math.sin(a); for (const d of [-0.070, 0, 0.070]) { const u = d * k, h = y + 0.081 * k * Math.sqrt(1 - (d / 0.150) ** 2) - 0.004; o.pousse(new T.SphereGeometry(1, 8, 5), MIE, M(0.013 * k, 0.010, 0.052 * k, a + 0.55, x + c * u, h, z - s * u)); } return o; };
  return {
    baton_haut: { manche: 1, f: (o) => o.tige([0, -1.02, 0], [0.012, -0.30, 0], 0.016, BOIS, 0.019).tige([0.012, -0.30, 0], [0, 0.40, 0], 0.019, BOIS, 0.021).tige([0, 0.40, 0], [0.014, 0.80, 0], 0.021, BOIS, 0.030).tige([0.004, 0.50, 0], [0.007, 0.58, 0], 0.027, OSIER, 0.028) },
    beche_epaule: { manche: 1, f: (o) => beche(o, 1, 0.26) },
    beche_posee: { manche: 1, f: (o) => beche(o, -1, 0.26) },
    corbeille: { charge: 1, f: (o) => { o.tige([0, -0.03, 0.06], [0, 0.06, 0.06], 0.19, OSIER, 0.25, 18).tige([0, 0.055, 0.06], [0, 0.078, 0.06], 0.258, BOIS, 0.258, 18).tige([0, 0.079, 0.06], [0, 0.081, 0.06], 0.235, [0.34, 0.26, 0.18], 0.235, 18); miche(o, -0.105, 0.115, 0.075, 1.25, 1.0); miche(o, 0.095, 0.115, 0.105, 1.75, 1.0); return miche(o, 0.0, 0.165, 0.03, 0.15, 0.95); } },
    // l'eau : claire au bord, où l'on voit le bois, sombre au milieu, avec un reflet du ciel
    seau_plein: { pend: 1, f: (o) => o.tige([0, -0.52, 0], [0, -0.24, 0], 0.115, CLAIR, 0.150, 14).tige([0, -0.242, 0], [0, -0.238, 0], 0.139, BOIS, 0.139, 14).tige([0, -0.241, 0], [0, -0.236, 0], 0.126, [0.27, 0.30, 0.27], 0.126, 14).tige([0, -0.240, 0], [0, -0.234, 0], 0.108, [0.14, 0.23, 0.25], 0.108, 14).pousse(new T.SphereGeometry(1, 10, 4), [0.62, 0.72, 0.76], M(0.060, 0.002, 0.014, 0.5, -0.030, -0.2335, 0.040)).pousse(new T.SphereGeometry(1, 8, 4), [0.46, 0.57, 0.61], M(0.030, 0.002, 0.008, 0.5, 0.035, -0.2335, -0.020)).tige([0, -0.33, 0], [0, -0.30, 0], 0.146, FER, 0.149, 14).tige([0, -0.47, 0], [0, -0.445, 0], 0.122, FER, 0.125, 14).tige([-0.145, -0.24, 0], [-0.04, 0, 0], 0.007, FER).tige([0.145, -0.24, 0], [0.04, 0, 0], 0.007, FER).tige([-0.045, 0, 0], [0.045, 0, 0], 0.011, BOIS) },
  };
};
