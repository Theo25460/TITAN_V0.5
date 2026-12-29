/* Les trois choix que l'application dit en phrases de douze mots au plus (tests/ecriture.test.mjs), avec les nombres des règles.
   ../economie/phrases.mjs les dit en une seule longue phrase : le site et l'application ne la reçoivent pas (AILLEURS dans tools/build-village.mjs). */
import { prixPlusTard } from "../economie/regles.mjs";
import { MALUS } from "../economie/malus.mjs";
import { NOMS, plusTard } from "../economie/phrases.mjs";
import { note } from "../economie/partie.mjs";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const fr = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " "), pieces = (n) => `${fr(n)} pièce${n > 1 ? "s" : ""}`, grand = (t) => t[0].toUpperCase() + t.slice(1);
const date = (j) => `${j.endsWith("-01") ? "1er" : Number(j.slice(8))} ${MOIS[Number(j.slice(5, 7)) - 1]}`;

export function laisserFaire(s) {
  const n = plusTard(s), r = s.degats.reste, ferme = s.degats.ferme ? `Le village reste fermé ${r} semaine${r > 1 ? "s" : ""} où tu bouges.` : "Le village reste ouvert.";
  return `Laisser faire les habitants : rien à payer aujourd'hui. ${ferme}${n ? ` Remettre à neuf coûtera ensuite ${pieces(n)}, au lieu de ${fr(note(s))}.` : ""}`;
}
export const signerPacte = () => `Signer le pacte : un niveau de rempart en moins pendant ${MALUS.pacte.jours / 7} semaines. En échange, une page rare si tu reçois un Effacé.`;
export function malus(s) {
  const m = s.malus, fin = m && date(m.fin);
  if (!m) return null;
  if (m.quoi === "arret") return `${grand(NOMS[m.id])} perd l'avantage de son dernier niveau jusqu'au ${fin}. Finir ses réparations le rend tout de suite, pour ${pieces(prixPlusTard(m.id, s.batiments, s.rafistoles[m.id], s.tarif))}.`;
  if (m.quoi === "brume") return `La brume tient jusqu'au ${fin}. Chaque chemin coûte plus cher. Rallumer la balise la chasse.`;
  if (m.quoi === "rancune") return `Cet Effacé t'en veut jusqu'au ${fin}. S'il revient, il frappera plus fort, une fois. Rallumer son lieu le calme.`;
  return `Le pacte tient jusqu'au ${fin}. Un niveau de rempart en moins, puis une page rare. Tu peux le rompre, sans la page.`;
}
