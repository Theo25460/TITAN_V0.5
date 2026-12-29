// Les ombres d'une vague arrivent par petits groupes, l'un après l'autre, chacun par son passage : on peut en suivre une du regard, et la tour a fini d'un groupe quand le suivant sort du brouillard.
// Un calcul pur, sans rien tirer au hasard : combien de groupes, combien d'ombres dans chacun, quand il part, combien passeront. atelier/vagues.mjs le vérifie pour toutes les tailles.
// Avis de Théo, 29 décembre 2026 : « les ombres arrivent toutes en mêmes temps c'est un bordel ».
export const PASSAGES = {
  // d'où elles sortent du brouillard, et où elles s'arrêtent, face au village. Dans l'ordre où ils servent : jamais deux groupes de suite au même endroit
  lac: [{ x: -5.6, z: 20.4 }, { x: 3.7, z: 21.4 }, { x: 0.2, z: 18.4 }],
};
// le bord de la place, où vont celles qui n'éteignent rien et n'abîment rien, hors des murs de l'auberge, du marché et de l'infirmerie : à chaque passage son côté, pour que les groupes ne se croisent pas. Les plus loin d'abord, à deux mètres et demi au moins les unes des autres
export const BORD = [[[-2.6, 8.4], [-2.8, 11.2], [-3.2, 14.0], [-6.0, 14.8], [-8.8, 14.8]], [[4.4, 8.6], [3.0, 10.9], [2.6, 13.3], [2.4, 15.8], [3.4, 18.2]], [[0.9, 6.3], [0.2, 8.7], [0.1, 11.2], [-0.2, 13.7], [-0.4, 16.2]]];
export const COURSE = 4.8;                                                          // du brouillard à la place où elles s'arrêtent, en mètres
// ce qui se passe entre deux groupes, en secondes : court quand elles sont une par une, un peu plus serré quand il y en a beaucoup
const calme = (G, total) => (total <= 4 ? 3.8 : 7.3 - 0.3 * G);
export function groupes(total, passent = 0) {
  const G = total <= 4 ? total : Math.min(9, Math.max(3, Math.round(0.9 * total ** 0.6))), base = Math.floor(total / G), plus = total - base * G, N = Array.from({ length: G }, (_, i) => base + (i >= G - plus ? 1 : 0)); if (G > 2 && base > 2) { N[0]--; N[G - 1]++; }
  // celles qui passent viennent en dernier : la tour tient, puis elle est débordée. Et le joueur a tout ce temps pour poser ses pièges. Dans chaque groupe, il en reste une au moins pour la tour, quand c'est possible
  const Q = N.map(() => 0); let g = passent ? Math.max(1, Math.min(G, Math.floor(G / 2))) : 0; const somme = (k, un) => N.slice(G - k).reduce((a, n) => a + n - un, 0); const un = somme(G, 1) >= passent ? 1 : 0; while (passent && g < G && somme(g, un) < passent) g++;
  for (let k = passent, i = 0; k > 0; i++) { const j = G - g + (i % g); if (Q[j] < N[j] - un) { Q[j]++; k--; } }
  let t = 0; return N.map((n, i) => { const q = { n, passent: Q[i], t }; t += calme(G, total) + (n - total / G) * 0.35; return q; });
}
// des bandes que l'on reconnaît de loin : des cerfs, un berger et ses chiens, un porteur de barque et les siens, des marcheurs
export const BANDES = { cerfs: ["cerf"], berger: ["voutee", "chien"], passeur: ["porteur", "voutee"], marcheurs: ["voutee"] }, TOUR = ["marcheurs", "berger", "cerfs", "passeur"];
// les places d'un groupe : deux rangs en quinconce, deux mètres entre deux ombres
export function places(n) { const a = Math.ceil(n / 2), L = []; for (let k = 0; k < a; k++) L.push([(k - (a - 1) / 2) * 2.2, 0]); for (let k = 0; k < n - a; k++) L.push([(k - (n - a - 1) / 2) * 2.2, 2.1]); return L; }
