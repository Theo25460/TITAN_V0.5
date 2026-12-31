/* LE GRAND JEU : ce que coûte chaque choix, dit en une phrase. Proposition du 28/12/2026, branchée nulle part.
   Pur. Chaque nombre vient des règles : une phrase ne peut pas mentir après un réglage. Les noms des bâtiments sont provisoires. */
import { ARRETE, BATIMENTS, CLOTURE, PLUS_TARD_MAX, TRAVAUX_AVANT, VIE, coup, prixPlusTard, prixReparation, prochain, travaux } from "./regles.mjs";
import { PLANCHES } from "./caravane.mjs";
import { MALUS } from "./malus.mjs";
import { note, prixTravail } from "./partie.mjs";

export const NOMS = Object.freeze({ tour: "la tour de guet", remparts: "le rempart", auberge: "l'auberge", forge: "la forge", ecurie: "l'écurie", infirmerie: "l'infirmerie", renard: "la tanière du renard", marche: "le marché", [CLOTURE]: "la clôture" });
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const fr = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " "), date = (j) => `${j.endsWith("-01") ? "1er" : Number(j.slice(8))} ${MOIS[Number(j.slice(5, 7)) - 1]}`;
const pieces = (n) => `${fr(n)} pièce${n > 1 ? "s" : ""}`, semaines = (n) => `${n} semaine${n > 1 ? "s" : ""} où tu bouges`, grand = (t) => t[0].toUpperCase() + t.slice(1);

/** Ce que coûtera plus tard ce que les habitants répareraient aujourd'hui. */
export const plusTard = (s) => (s.degats?.sansSuite ? [] : s.degats?.choses || []).filter((id) => id !== CLOTURE && (s.rafistoles[id] || 0) < PLUS_TARD_MAX).reduce((t, id) => t + prixPlusTard(id, s.batiments, 1, s.tarif), 0);

/* ---------------------------------------------------------------- réparer */
/* Les trois choix se montrent ensemble dès que le village est abîmé, avant tout appui : le délai et le prix à venir ne surprennent jamais. */
export const reparerTout = (s) => `Tout réparer : ${pieces(Math.max(0, note(s) - (s.caravane.planches ? PLANCHES : 0)))}${s.caravane.planches ? ", planches comprises" : ""}${s.degats.ferme ? ", et le village rouvre tout de suite" : ""}.`;
export const reparerUne = (s, id) => `Réparer ${NOMS[id]} seulement : ${pieces(prixReparation(id, s.batiments, s.tarif))}${s.degats.ferme ? ", et le village rouvre tout de suite" : ""}${s.degats.choses.length > 1 ? " ; les habitants s'occupent du reste" : ""}.`;
export function laisserFaire(s) {
  const n = plusTard(s), debut = s.degats.ferme ? `rien à payer aujourd'hui, mais le village reste fermé ${semaines(s.degats.reste)}` : "rien à payer aujourd'hui, le village reste ouvert";
  return `Laisser faire les habitants : ${debut}${n ? `, et ${s.degats.choses.length > 1 ? "les" : "le"} remettre à neuf coûtera ensuite ${pieces(n)} au lieu de ${fr(note(s))}, quand tu voudras` : ""}.`;
}
/* ---------------------------------------------------------------- bâtir */
export function batir(s, id) {
  const p = prochain(s.batiments, id), total = prixTravail(s, id), enPlus = total - p.prix;
  return `${grand(NOMS[id])}, niveau ${p.niveau} : ${pieces(total)}${enPlus ? `, dont ${fr(enPlus)} pour finir ses réparations` : ""}.`;
}
/** Une vague ordinaire passerait-elle quand même ? id : le bâtiment que la personne s'apprête à monter. */
export function rempartFaible(s, id = null) {
  const b = id ? { ...s.batiments, [id]: (s.batiments[id] || 0) + 1 } : s.batiments;
  return coup(travaux(b)) * (1 - ARRETE[b.forge || 0]) > VIE[b.remparts || 0];
}
/** L'avertissement, à montrer sur la page du village et avant de bâtir autre chose. null : rien à dire. */
export function rempart(s, id = null) {
  if (!rempartFaible(s, id)) return null;
  const p = prochain(s.batiments, "remparts"), quoi = id && !rempartFaible(s) ? `Si tu bâtis ${NOMS[id]} d'abord, ton rempart deviendra trop faible` : "Ton rempart est trop faible";
  const suite = !p ? "" : travaux(s.batiments) < TRAVAUX_AVANT[p.niveau - 1] ? ` ; il pourra monter après ${TRAVAUX_AVANT[p.niveau - 1] - travaux(s.batiments)} travaux de plus` : ` ; le monter au niveau ${p.niveau} coûte ${pieces(prixTravail(s, "remparts"))}`;
  return `${quoi} : une vague de monstres laissera un dégât${suite}.`;
}
/* ---------------------------------------------------------------- les malus */
export const signerPacte = () => `Signer le pacte : un niveau de rempart en moins pendant ${MALUS.pacte.jours / 7} semaines, contre une page rare si une vague de monstres vient pendant ce temps.`;
export function malus(s) {
  const m = s.malus, fin = m && date(m.fin);
  if (!m) return null;
  if (m.quoi === "arret") return `${grand(NOMS[m.id])} perd l'avantage de son dernier niveau jusqu'au ${fin}, sauf si tu finis ses réparations pour ${pieces(prixPlusTard(m.id, s.batiments, s.rafistoles[m.id], s.tarif))}.`;
  if (m.quoi === "brume") return `La brume tient jusqu'au ${fin} : chaque chemin coûte un Élan de plus, sauf si tu rallumes la balise pour ${MALUS.brume.balise} Élan.`;
  if (m.quoi === "rancune") return `Les monstres sont en colère jusqu'au ${fin} : la prochaine vague frappera plus fort une fois, sauf si tu rallumes leur lieu.`;
  return `Le pacte tient jusqu'au ${fin} : un niveau de rempart en moins, puis une page rare ; tu peux le rompre, sans la page.`;
}
/* ---------------------------------------------------------------- la caravane */
export const CARAVANE = Object.freeze({
  planches: `Des planches : ${PLANCHES} pièces de moins sur ta prochaine réparation.`,
  renseignement: "Un renseignement : par où viendra la vague, donc des lanternes déjà posées.",
  voyageur: "Un voyageur : une rencontre, parfois un lieu caché ou un nouvel habitant.",
  trouvaille: "Une trouvaille de cette route, à garder dans ton carnet.",
  recit: "Un récit de la route.",
});
