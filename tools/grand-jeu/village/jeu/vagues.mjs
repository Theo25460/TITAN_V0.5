// Combien de monstres viennent (la progression dit « ombres »), combien sont arrêtés, qui casse quoi, ce que coûte une réparation. C'est le calcul de la session progression (vagues.mjs, claude/grand-jeu-progression), sans rien changer ; ses nombres sont dans nombres.mjs. atelier/nombres.mjs compare les deux.
// Rien n'est tiré au hasard sur l'appareil : le même village, la même semaine, donnent toujours la même vague.
import { N } from "./nombres.mjs";
export const PIEGES = N.PIEGES, PIEGES_MAX = N.PIEGES_MAX, JOURS_AVANT = N.JOURS_AVANT, GAGNEE = N.GAGNEE, DABORD = N.DABORD, EQUIPE = N.EQUIPE;
// ce qui se voit de la tour, selon son niveau : jusqu'où elle éclaire (mètres), à quelle vitesse le faisceau tourne (mètres par seconde), combien de faisceaux. Aucun effet sur le compte
export const FAISCEAUX = [null, { portee: 17, vitesse: 7, faisceaux: 1 }, { portee: 23, vitesse: 10, faisceaux: 1 }, { portee: 30, vitesse: 13, faisceaux: 2 }];
const tirage = (graine, rang) => { let s = Math.imul((graine | 0) ^ Math.imul(rang + 1, 0x9e3779b1), 0x85ebca6b); s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35); return ((s ^ (s >>> 16)) >>> 0) / 4294967296; };
const niveaux = (b) => Object.values(b).reduce((a, n) => a + n, 0), taille = (b) => N.OMBRES.debut + (N.OMBRES.fin - N.OMBRES.debut) * (Math.max(0, niveaux(b) - N.OMBRES.des) / (N.NIVEAUX_TOTAL - N.OMBRES.des)) ** N.OMBRES.courbe;
export const grande = (n) => n >= N.GRANDE_DES && n % N.GRANDE_TOUTES === 0;
// réparer : le prix du niveau. La toute première chose abîmée coûte moins, et ne laisse rien à payer plus tard
export const prixReparer = (id, b, premiere = false) => Math.round((premiere ? Math.min(N.REPARER[b[id] || 0], N.PREMIERE) : N.REPARER[b[id] || 0]) * (1 - N.REMISE[b.infirmerie || 0])), prixNeuf = (id, b) => prixReparer(id, b) * N.PLUS_TARD;
// dans quel ordre la n-ième vague s'en prend au village : tous les bâtiments bâtis, puis la clôture
const cibles = (graine, b, n) => [...N.ORDRE.filter((id) => b[id]).map((id, i) => [tirage(graine ^ 0x2f6e2b1, n * 16 + i), id]).sort((x, y) => x[0] - y[0]).map((x) => x[1]), "cloture"];
// L'assaut : à chaque tour, chaque monstre encore là casse une chose encore debout ; puis la tour et le feu en battent. Cela finit quand il n'y a plus de monstre, ou plus rien debout : ceux qui restent s'enfuient. Le monstre 1 est le géant quand il y en a un : il pèse tout le reste de la vague, et ne tombe qu'après les petits
function assaut(e, v, passent, max) {
  const debout = cibles(e.graine, e.batiments, e.n).filter((id) => !(e.deja || []).includes(id)).slice(0, max), coups = [], lourd = v.grande ? v.force - v.ombres + 1 : 0, la = (p) => (p <= 0 ? 0 : v.grande ? 1 + Math.max(0, p - lourd) : p); let poids = passent;
  for (let tour = 1; la(poids) && coups.length < debout.length; tour++) { for (let ombre = 1; ombre <= la(poids) && coups.length < debout.length; ombre++) coups.push({ tour, ombre, chose: debout[coups.length] }); if (coups.length < debout.length) poids -= N.FEU + N.TOUR[e.batiments.tour || 0]; }
  return { entrent: la(passent), coups, fuient: la(poids), tout: coups.length > 1 && coups.length === debout.length };
}
// e : { graine, batiments: { tour: 1… }, n: la vague, à partir de 1, premiere: rien n'a encore jamais été abîmé, deja: ce qui est abîmé et pas encore réparé }. Rend combien viennent (ombres), combien arrivent jusqu'aux maisons (entrent), qui casse quoi et dans quel ordre (coups), combien s'enfuient à la fin (fuient), et tout : il ne reste rien debout
export function prevision(e, pieges = []) {
  const { graine, batiments: b, n, premiere } = e, g = grande(n), varie = n === 1 ? 0 : (tirage(graine ^ 0x0b5e, n) * 2 - 1) * N.VARIE, ombres = n === 1 ? N.OMBRES.debut : Math.max(N.OMBRES.debut, Math.min(N.OMBRES.fin, Math.round(taille(b) * (1 + varie)))), force = Math.round(ombres * (g ? N.GRANDE_FORCE : 1));
  const tour = N.FEU + N.TOUR[b.tour || 0], arret = tour + N.REMPART[b.remparts || 0] + Math.round(tour * pieges.reduce((t, p) => t + PIEGES[p].part, 0) * N.FORGE[b.forge || 0]), passent = Math.max(0, force - arret), v = { ombres, grande: g, force }, a = assaut(e, v, passent, premiere ? 1 : Infinity);
  return { ...v, arret, passent, ...a, choses: a.coups.map((c) => c.chose) };
}
// Les pièges que Thaïs vend, selon le niveau de sa forge. Aucun avant qu'elle soit rebâtie
export const vendus = (b) => Object.keys(PIEGES).filter((p) => (b.forge || 0) >= PIEGES[p].forge), prixPieges = (L) => L.reduce((t, p) => t + PIEGES[p].prix, 0);
// tout ce que l'on peut encore acheter, en plus de ce que l'on a déjà (la) : trois en tout, plusieurs fois le même si l'on veut
export function combinaisons(b, la = []) { const noms = vendus(b), L = [[]]; for (let i = 0; i < L.length; i++) if (L[i].length + la.length < N.PIEGES_MAX) for (const p of noms.slice(noms.indexOf(L[i].at(-1) || noms[0]))) L.push([...L[i], p]); return L; }
// le moins cher pour que rien ne passe : { pieges, prix }, ou null quand rien ne suffirait
export const parade = (e, la = []) => combinaisons(e.batiments, la).filter((L) => !prevision(e, [...la, ...L]).passent).map((pieges) => ({ pieges, prix: prixPieges(pieges) })).sort((a, b) => a.prix - b.prix || a.pieges.length - b.pieges.length)[0] || null;
// pour l'essai : trois villages prêtés, choisis pour que trois, douze et trente-huit monstres viennent, la dernière fois avec le géant et une défense trop faible : tout y passe, sauf si l'on pose des pièges. max : le plus haut niveau que le jeu sait dessiner
const semaine = (e, ombres, g) => { for (let n = 2; n < 900; n++) if (grande(n) === g && prevision({ ...e, n }).ombres === ombres) return { ...e, n }; }, grands = (max) => Object.fromEntries(N.ORDRE.filter((id) => max[id]).map((id) => [id, max[id]]));
export const essais = (max) => ({ 3: { graine: 7, n: 1, premiere: true, batiments: { tour: 1, auberge: 1 } }, 12: semaine({ graine: 7, premiere: false, batiments: { tour: 1, auberge: 1, forge: 1, ecurie: 1, renard: 1 } }, 12, false), 38: semaine({ graine: 7, premiere: false, batiments: { ...grands(max), tour: Math.min(max.tour, 2), remparts: Math.min(max.remparts, 1) } }, 38, true) });
