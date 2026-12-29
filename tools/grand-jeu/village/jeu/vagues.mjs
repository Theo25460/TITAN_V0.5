// Combien d'ombres viennent, combien sont arrêtées, ce qui s'abîme, ce que coûte une réparation. C'est le calcul de la session progression (vagues.mjs, claude/grand-jeu-progression), sans rien changer ; ses nombres sont dans nombres.mjs. atelier/nombres.mjs compare les deux.
// Rien n'est tiré au hasard sur l'appareil : le même village, la même semaine, donnent toujours la même vague.
import { N } from "./nombres.mjs";
export const PIEGES = N.PIEGES, JOURS_AVANT = N.JOURS_AVANT, GAGNEE = N.GAGNEE;
// ce qui se voit de la tour, selon son niveau : jusqu'où elle éclaire (mètres), à quelle vitesse le faisceau tourne (mètres par seconde), combien de faisceaux. Aucun effet sur le compte
export const FAISCEAUX = [null, { portee: 17, vitesse: 7, faisceaux: 1 }, { portee: 23, vitesse: 10, faisceaux: 1 }, { portee: 30, vitesse: 13, faisceaux: 2 }];
const tirage = (graine, rang) => { let s = Math.imul((graine | 0) ^ Math.imul(rang + 1, 0x9e3779b1), 0x85ebca6b); s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35); return ((s ^ (s >>> 16)) >>> 0) / 4294967296; };
const niveaux = (b) => Object.values(b).reduce((a, n) => a + n, 0), taille = (b) => N.OMBRES.debut + (N.OMBRES.fin - N.OMBRES.debut) * (Math.max(0, niveaux(b) - N.OMBRES.des) / (N.NIVEAUX_TOTAL - N.OMBRES.des)) ** N.OMBRES.courbe;
export const grande = (n) => n % N.GRANDE_TOUTES === 0;
// réparer : le prix du niveau. La toute première chose abîmée coûte moins, et ne laisse rien à payer plus tard
export const prixReparer = (id, b, premiere = false) => Math.round((premiere ? Math.min(N.REPARER[b[id] || 0], N.PREMIERE) : N.REPARER[b[id] || 0]) * (1 - N.REMISE[b.infirmerie || 0])), prixNeuf = (id, b) => prixReparer(id, b) * N.PLUS_TARD;
// e : { graine, batiments: { tour: 1… }, n: la vague, à partir de 1, premiere: rien n'a encore jamais été abîmé, dessines: les seuls bâtiments que le jeu sait abîmer, tant que tous ne sont pas dessinés }
export function prevision(e, pieges = []) {
  const { graine, batiments: b, n, premiere } = e, g = grande(n), varie = n === 1 ? 0 : (tirage(graine ^ 0x0b5e, n) * 2 - 1) * N.VARIE, ombres = n === 1 ? N.OMBRES.debut : Math.max(N.OMBRES.debut, Math.min(N.OMBRES.fin, Math.round(taille(b) * (1 + varie)))), force = Math.round(ombres * (g ? N.GRANDE_FORCE : 1));
  const tour = N.FEU + N.TOUR[b.tour || 0], arret = tour + N.REMPART[b.remparts || 0] + Math.round(tour * pieges.reduce((t, p) => t + PIEGES[p].part, 0) * N.FORGE[b.forge || 0]), passent = Math.max(0, force - arret), part = passent / force, combien = !passent ? 0 : premiere || part <= N.DEUX ? 1 : g && part > N.TROIS ? 3 : 2;
  const la = N.ORDRE.filter((id) => b[id] && (!e.dessines || e.dessines.includes(id))).map((id, i) => [tirage(graine ^ 0x2f6e2b1, n * 16 + i), id]).sort((x, y) => x[0] - y[0]).map((x) => x[1]), choses = Array.from({ length: combien }, (_, i) => la[i] || "cloture");
  // ce que l'on voit passer : une grande ombre pèse plus que les autres, on montre donc la même part des ombres
  const vus = passent ? Math.max(1, choses.length, Math.round(ombres * part)) : 0; return { ombres, grande: g, force, arret, passent, choses, vus, arretees: ombres - vus };
}
// pour l'essai : trois villages prêtés, choisis pour que trois, douze et trente-huit ombres viennent, la dernière fois avec la grande ombre. max : le plus haut niveau que le jeu sait dessiner. On ne compte rien que l'image ne montre pas
const semaine = (e, ombres, g) => { for (let n = 2; n < 900; n++) if (grande(n) === g && prevision({ ...e, n }).ombres === ombres) return { ...e, n }; }, grands = (max) => Object.fromEntries(N.ORDRE.filter((id) => max[id]).map((id) => [id, max[id]]));
export const essais = (max) => ({ 3: { graine: 7, n: 1, premiere: true, batiments: { tour: 1, auberge: 1 } }, 12: semaine({ graine: 7, premiere: false, batiments: { tour: 1, auberge: 1, forge: 1, ecurie: 1, renard: 1 } }, 12, false), 38: semaine({ graine: 7, premiere: false, batiments: grands(max) }, 38, true) });
