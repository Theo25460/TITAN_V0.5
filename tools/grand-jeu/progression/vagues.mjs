/* LE GRAND JEU : les vagues de monstres. Ils sortent du brouillard, les habitants vont au refuge, la tour et le rempart défendent.
   Dans le code, « ombre » et « ombres » restent les noms des champs : ce sont les monstres.
   Pur et sans hasard : ce que la prévision annonce est exactement ce qui arrive. Les nombres sont dans regles.mjs. */
import { CLOTURE, nombre, prixReparation, tirage } from "../economie/regles.mjs";
import { actif } from "../economie/malus.mjs";
import { BATIMENTS, FEU, FORGE, GRANDE_DES, GRANDE_FORCE, GRANDE_TOUTES, GROUPE_MAX, NIVEAUX_TOTAL, OMBRES, PIEGES, PIEGES_MAX, PREMIERE, REMPART, REPARER, TOUR, VARIE, niveaux } from "./regles.mjs";

/** Les monstres d'une vague ordinaire, sans la variation. Au millionième : une puissance n'a pas le même dernier chiffre sur toutes les machines, et
    le téléphone, le site et le serveur doivent partir du même nombre. */
export const taille = (batiments) => Math.round((OMBRES.debut + (OMBRES.fin - OMBRES.debut) * (Math.max(0, niveaux(batiments) - OMBRES.des) / (NIVEAUX_TOTAL - OMBRES.des)) ** OMBRES.courbe) * 1e6) / 1e6;
/** La n-ième vague (à partir de 1) : { ombres, grande, force }. force : ce qu'il faut arrêter. */
export function vague({ graine, batiments }, n) {
  const grande = n >= GRANDE_DES && n % GRANDE_TOUTES === 0, varie = n === 1 ? 0 : (tirage(graine ^ 0x0b5e, n) * 2 - 1) * VARIE;
  const ombres = n === 1 ? OMBRES.debut : Math.max(OMBRES.debut, Math.min(OMBRES.fin, Math.round(taille(batiments) * (1 + varie))));
  return { ombres, grande, force: Math.round(ombres * (grande ? GRANDE_FORCE : 1)) };
}
/** Ce que le village arrête avec ces pièges. Un pacte retire un niveau de rempart ; un bâtiment abîmé défend toujours. */
export function arret(s, pieges = []) {
  const b = s.batiments, tour = FEU + TOUR[b.tour || 0], mur = REMPART[Math.max(0, (b.remparts || 0) - (actif(s, "pacte") ? 1 : 0))];
  return tour + mur + Math.round(tour * pieges.reduce((t, p) => t + PIEGES[p].part, 0) * FORGE[b.forge || 0]);
}
/** Les pièges que Thaïs vend, selon sa forge. Aucun avant qu'elle soit rebâtie. */
export const vendus = (s) => Object.keys(PIEGES).filter((p) => (s.batiments.forge || 0) >= PIEGES[p].forge);
/** Les pièges de la prochaine vague : ceux qui sont posés, et les lanternes offertes par la caravane. Offertes avant la forge, elles attendent. */
export const poses = (s) => [...(s.caravane.renseigne && vendus(s).includes("lanternes") && s.progres.pieges.length < PIEGES_MAX ? ["lanternes"] : []), ...s.progres.pieges];

/** Dans quel ordre la n-ième vague s'en prend au village : tous les bâtiments bâtis, décidé d'avance, puis la clôture. */
export const cibles = (s, n) => [...Object.keys(BATIMENTS).filter((id) => s.batiments[id]).map((id, i) => [tirage(s.graine ^ 0x2f6e2b1, n * 16 + i), id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), CLOTURE];
/** L'assaut, une fois la place atteinte : { entrent, coups: [{ tour, ombre, chose }], fuient }. Les monstres qui passent sont numérotés à partir de 1 ; dans une grande vague, le 1 est le grand.
    À chaque tour, chaque monstre encore là abîme une chose encore debout ; puis la tour et le feu frappent. Un petit pèse 1 ; le grand pèse tout le reste de la vague, et ne tombe qu'après les petits.
    Cela finit quand il n'y a plus de monstre, ou plus rien debout : ceux qui restent s'enfuient dans la forêt. */
export function assaut(s, v, n, passent, max = Infinity) {
  const b = s.batiments, la = s.degats?.choses || [], debout = cibles(s, n).filter((id) => !la.includes(id)).slice(0, max), coups = [];
  const lourde = v.grande ? v.force - v.ombres + 1 : 0, vivantes = (p) => (p <= 0 ? 0 : v.grande ? 1 + Math.max(0, p - lourde) : p);
  let poids = passent;
  for (let tour = 1; vivantes(poids) && coups.length < debout.length; tour++) {
    for (let ombre = 1; ombre <= vivantes(poids) && coups.length < debout.length; ombre++) coups.push({ tour, ombre, chose: debout[coups.length] });
    if (coups.length < debout.length) poids -= FEU + TOUR[b.tour || 0];
  }
  return { entrent: vivantes(passent), coups, fuient: vivantes(poids) };
}
/** Ce qu'il faut montrer, par petits groupes. e : la prévision, ou l'événement de « regarder ». Rend [{ nombre, geant, passent: [{ ombre, choses, fuit }] }], dans l'ordre d'entrée.
    Rien n'est décidé ici : chaque monstre qui passe abîme exactement ce que « coups » dit. nombre - passent.length : ceux que le village arrête avant la place.
    Ceux qui passent sont répartis tout le long, et ceux qui s'enfuient dans la forêt viennent en dernier. Le grand, numéro 1, est seul à la fin. */
export function groupes(e) {
  const petits = e.ombres - (e.grande ? 1 : 0), n = Math.ceil(petits / GROUPE_MAX), premier = e.grande ? 2 : 1, dedans = Math.max(0, e.entrent - premier + 1);
  const qui = (ombre) => ({ ombre, choses: e.coups.filter((c) => c.ombre === ombre).map((c) => c.chose), fuit: ombre <= e.fuient });
  const file = Array(petits).fill(null);
  for (let i = 0; i < dedans; i++) file[Math.floor(((i + 1) * petits) / dedans) - 1] = qui(e.entrent - i);
  const L = Array.from({ length: n }, (_, k) => { const g = file.slice(Math.floor((k * petits) / n), Math.floor(((k + 1) * petits) / n)); return { nombre: g.length, geant: false, passent: g.filter(Boolean) }; });
  return e.grande ? [...L, { nombre: 1, geant: true, passent: e.entrent ? [qui(1)] : [] }] : L;
}
/** Ce qui arrivera, tel que le village est aujourd'hui : { ombres, grande, force, arret, passent, choses, premiere, cout }. pieges : pour essayer autre chose que ce qui est posé. */
export function prevision(s, pieges = poses(s)) {
  const n = s.attaque.faites + 1, v = vague(s, n), a = arret(s, pieges), passent = Math.max(0, v.force - a), premiere = !s.progres.abime;
  const { entrent, coups, fuient } = assaut(s, v, n, passent, premiere ? 1 : Infinity), choses = coups.map((c) => c.chose);
  const tarif = premiere || s.degats?.sansSuite ? REPARER.map((x) => Math.min(x, PREMIERE)) : REPARER;
  return { ...v, arret: a, passent, entrent, coups, fuient, choses, premiere: premiere && choses.length > 0, cout: choses.reduce((t, id) => t + prixReparation(id, s.batiments, tarif), 0) };
}
/** Combien de bâtiments seront abîmés. La clôture n'en est pas un. */
const batimentsAbimes = (v) => v.choses.filter((id) => id !== CLOTURE).length;
/** Tout ce que l'on peut encore poser : { pieges, prix, passent, reste, casses }. reste : les réparations qui resteraient ; casses : les bâtiments abîmés. */
function essais(s) {
  const la = poses(s), noms = vendus(s), essais = [[]];
  for (let i = 0; i < essais.length; i++) if (essais[i].length + la.length < PIEGES_MAX) for (const p of noms.slice(noms.indexOf(essais[i].at(-1) || noms[0]))) essais.push([...essais[i], p]);
  return essais.map((pieges) => { const v = prevision(s, [...la, ...pieges]); return { pieges, prix: pieges.reduce((t, p) => t + PIEGES[p].prix, 0), passent: v.passent, reste: v.cout, casses: batimentsAbimes(v) }; });
}
/** Ce qui coûte le moins en tout, pièges et réparations ensemble, en plus de ce qui est posé. pieges vide : autant laisser venir. */
export const conseil = (s) => essais(s).sort((a, b) => a.prix + a.reste - b.prix - b.reste || a.pieges.length - b.pieges.length)[0];
/** Les pièges les moins chers pour que rien ne passe, en plus de ce qui est posé. null : aucun ne suffirait. */
export const parade = (s) => essais(s).filter((x) => !x.passent).sort((a, b) => a.prix - b.prix || a.pieges.length - b.pieges.length)[0] || null;
/** Ce que l'écran propose d'acheter d'un seul appui, et que le serveur recalcule avant d'accepter : le moins cher pour que rien ne passe ; quand rien n'y suffit, ce qui sauve le plus de
    bâtiments, au plus bas prix. Le moins cher n'a jamais un piège de trop. casses : combien de bâtiments seront abîmés quand même. null : rien à craindre, rien en vente, ou rien qui sauve un bâtiment. */
export function secours(s) {
  const v = prevision(s), sans = batimentsAbimes(v);
  if (!v.passent) return null;
  return essais(s).filter((x) => x.pieges.length && (!x.passent || x.casses < sans)).sort((a, b) => Number(a.passent > 0) - Number(b.passent > 0) || a.casses - b.casses || a.prix - b.prix || a.pieges.length - b.pieges.length)[0] || null;
}
/** Ce que ce piège de plus change encore : « seul », « avec » (avec un autre, d'une sorte pas encore posée), « plusieurs » (le même deux fois, ou trois à la fois), ou null. On ne compte que les combinaisons encore
    possibles : avec ceux qui sont posés, dans la limite des places et des pièces. Changer quelque chose : moins de monstres aux maisons, ou moins de choses abîmées. */
export function utile(s, piege, la = poses(s), pieces = s.pieces) {
  const noms = vendus(s), suites = [[], ...noms.map((a) => [a]), ...noms.flatMap((a, i) => noms.slice(i).map((b) => [a, b]))];
  let reste = null;
  for (const suite of suites) {
    if (la.length + 1 + suite.length > PIEGES_MAX || [piege, ...suite].reduce((t, p) => t + PIEGES[p].prix, 0) > pieces) continue;
    const sans = prevision(s, [...la, ...suite]), avec = prevision(s, [...la, piege, ...suite]);
    if (avec.entrent >= sans.entrent && avec.choses.length >= sans.choses.length) continue;
    if (!suite.length) return "seul";
    if (suite.length === 1 && suite[0] !== piege && !la.includes(suite[0])) return "avec";
    reste = "plusieurs";
  }
  return reste;
}
/** Ce qu'une vague ordinaire laisserait passer sans piège. id : après avoir fini le prochain niveau de ce bâtiment. */
export const debord = (s, id = null) => {
  const b = id ? { ...s.batiments, [id]: (s.batiments[id] || 0) + 1 } : s.batiments;
  return Math.max(0, Math.round(taille(b)) - arret({ ...s, batiments: b }));
};
export const jours = (a, b) => nombre(b) - nombre(a);
