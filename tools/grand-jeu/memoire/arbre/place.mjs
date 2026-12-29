/* Où se pose une bulle. Le rang 0 est devant, en bas ; plus le rang monte, plus on s'enfonce : plus haut, plus petit, vers la lumière.
   Un seul calcul pour le dessin, les noms et le doigt. Pur. */
export const LISIBLES = 8; // noms lisibles à la fois ; la consigne dit douze au plus
const TAILLE = { 1: 0.62, 2: 0.9, 3: 1.34 };
/** La place que prend une bulle dans la descente : un grand moment écarte les autres. */
const PAS = { 1: 0.86, 2: 1, 3: 1.3 };
/** L'endroit de chaque bulle, du plus récent (0) au plus ancien. */
export function endroits(liste) { let v = 0; return liste.map((b, i) => (i ? (v += (PAS[b.taille] + PAS[liste[i - 1].taille]) / 2) : 0)); }
export const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function cadre(W, H) { const l = Math.min(W, 560); return { W, H, l, fuite: [W / 2, H * 0.17], bas: H - Math.max(140, H * 0.185), r: Math.min(l * 0.16, H * 0.08) }; }
/** d : le rang moins l'endroit où l'on est. cote : -1 à gauche, 1 à droite. combien : le nombre de bulles du tri. */
export function place(c, d, cote, taille, graine, combien) {
  if (combien === 1) return { x: c.W / 2, y: c.H * 0.45 + 200 * Math.min(0, d), r: c.l * 0.25, vue: 1 - Math.min(1, Math.abs(d)), nom: 1, dessous: true };
  const e = Math.exp(-Math.max(-1.6, d) / 5.1), loin = lisse(6.5, 15, d), a = graine * 44;
  const large = c.l * (0.235 + 0.055 * Math.sin(graine * 40)) * (0.42 + 0.58 * Math.exp(-Math.max(0, d) / 9)), nuage = c.l * (0.05 + 0.24 * graine) * (0.35 + 0.65 * Math.exp(-Math.max(0, d - 8) / 14));
  return {
    x: c.W / 2 + (cote * large * (1 - loin) + Math.cos(a) * nuage * loin) * (d < 0 ? 1 - d * 0.22 : 1), y: c.fuite[1] + (c.bas - c.fuite[1]) * e + (graine - 0.5) * 14 * e + Math.sin(a) * nuage * 0.8 * loin, r: Math.max(1.6, c.r * TAILLE[taille] * Math.exp(-Math.max(-1.2, d) / 6)),
    vue: d < 0 ? lisse(-1.25, -0.25, d) : 1 - 0.55 * lisse(10, 34, d), nom: lisse(-0.75, -0.2, d) * (1 - lisse(LISIBLES - 1.6, LISIBLES - 0.4, d)), date: 1 - (c.H < 720 ? lisse(1.6, 2.4, d) : lisse(4.2, 5.2, d)), dessous: false,
  };
}
/** Une bulle que le tri laisse de côté : une étincelle contre l'écorce. Elle reste là, elle attend. */
export const aCote = (c, graine) => { const a = graine * 6.2831853 * 7; return { x: c.W / 2 + Math.cos(a) * c.W * 0.47, y: c.H * 0.46 + Math.sin(a) * c.H * 0.4, r: 2.2, vue: 0.34, nom: 0 }; };
