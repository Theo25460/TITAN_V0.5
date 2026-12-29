// L'auberge aux niveaux 1 à 3 : ce que le jeu doit savoir pour la brancher. La ruine reste celle du village ; auberge-1.glb remplace le sien, aux mêmes places et dans le même ordre de pose. Monde, en mètres ; h part du sol, y est absolu.
import { P, repere, etapes, reteindre, allumer as nuit } from "./places.mjs";
export { allumer } from "./places.mjs";
export const SITE = { x: -10, z: 9.6, t: 0, base: 0.1 };
const { ici, lieu } = repere(SITE);
// Basile, dehors. Ses meubles sont ceux de village-habitants/outils.mjs (OUVRAGE) : ils ne sont pas dans le bâtiment. « galerie » est à n'importe qui, à l'étage, dès le niveau 2.
export const LIEUX = { tonneau: lieu(5.15, -3.05, 0), remuer: lieu(0.35, -6.0, 0), trancher: lieu(5.3, -4.75, P), galerie: lieu(-6.75, -4.62, P, { h: 2.62 }) };
// L'escalier, du pied au palier : qui monte à l'étage suit ces deux points, puis va à LIEUX.galerie. y est absolu.
export const ESCALIER = { bas: ici(-7.65, -7.95), haut: { ...ici(-7.65, -4.95), y: 2.72 } };
export const GESTE = { galerie: "debout" };
export const OUVRAGES = ["tonneau", "remuer", "trancher"];
// S'asseoir aux deux tables. siege : le dessus du banc ; les pieds sont au sol.
const banc = (x, z, a, u, s) => ({ ...ici(x + u * Math.cos(a) - s * 0.78 * Math.sin(a), z + u * Math.sin(a) + s * 0.78 * Math.cos(a)), cap: s < 0 ? -a : P - a, siege: 0.46 });
export const BANCS = [banc(2.9, -4.6, 0.15, -0.45, 1), banc(2.9, -4.6, 0.15, 0.45, 1), banc(-2.35, -4.6, -0.2, -0.45, 1), banc(-2.35, -4.6, -0.2, 0.45, 1)];
export const pieces = () => [];
export const FUMEE = { 2: [[-12.35, 6.75, 9.8], [-17.5, 8.7, 11.35]], 3: [[-12.35, 6.75, 9.8], [-17.5, 8.7, 11.35]] };
export const ETAPES = {
  2: { pose: etapes(4), noms: ["le bas de l'aile, en pierre", "l'étage, bois et chaux", "le toit de bardeaux", "la galerie, l'escalier et les volets"] },
  3: { pose: etapes(7), noms: ["les piles et l'arc du porche", "la chambre au-dessus", "son toit", "la charrette", "le colombier", "les poteaux de la treille", "la vigne"] },
};
export const TROU = { 2: { ou: [-14.78, 6.59, 8.25], r: 1.22, de: [-13.6, 4.5, 8.0], tombe: [0.95, -0.3], bois: 1 }, 3: { ou: [-20.6, 6.42, 8.4], r: 1.08, de: [-20.6, 4.5, 7.2], tombe: [0.1, -1], bois: 1 } };
export const REPARER = { 2: [lieu(0.6, -6.6, -P / 2)], 3: [lieu(-10.5, -4.2, 0), lieu(-9.0, -4.0, -0.5)] };
// Les volets et les portes : une seule teinte, à remplacer d'un coup (la fête des volets). o : le bâtiment chargé, à n'importe quel niveau ; teinte : une des VOLETS, ou trois nombres.
export const VOLETS = { bleu: [0.30, 0.50, 0.62], vert: [0.36, 0.56, 0.38], ocre: [0.86, 0.62, 0.26], lavande: [0.54, 0.48, 0.70], creme: [0.92, 0.86, 0.70], lie: [0.50, 0.24, 0.27] };
export function repeindre(o, teinte) {
  const t = VOLETS[teinte] || teinte; let n = 0, soir = 0;
  o.traverse((x) => {                                                               // dans le fichier, une teinte est rangée à la moitié de sa valeur
    const a = x.geometry?.attributes._t; if (!a) return; const L = (x.userData.volets ??= Array.from({ length: a.count }, (_, i) => i).filter((i) => VOLETS.bleu.every((v, k) => Math.abs(a.getComponent(i, k) * 2 - v) < 0.025)));
    for (const i of L) { for (let k = 0; k < 3; k++) a.setComponent(i, k, t[k] / 2); reteindre(x, i, t); } a.needsUpdate = true; n += L.length; if (x.userData.nuit?.k) soir = x.userData.nuit.k;
  });
  if (soir) nuit(o, soir);
  return n;
}
