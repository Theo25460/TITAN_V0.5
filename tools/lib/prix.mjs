// Le prix de TITAN+ en France, pour les pages publiques. Il n'est pas écrit ici : la seule source est PRIX_FRANCE, dans js/app/titan-plus.js.
// Accord écrit du propriétaire, 29/12/2026 : l'écrire sur les pages publiques. Coach et Coach Ultra n'affichent toujours aucun montant.
import { readFileSync } from "node:fs";

const lu = /const PRIX_FRANCE = (null|\d+\.\d{2});/.exec(readFileSync(new URL("../../js/app/titan-plus.js", import.meta.url), "utf8"));
if (!lu) throw new Error("prix : PRIX_FRANCE est introuvable dans js/app/titan-plus.js");
/** null : aucun montant à écrire, Google Play affiche le sien. */
export const PRIX = lu[1] === "null" ? null : Number(lu[1]);

const MOTS = {
  fr: { langue: "fr-FR", par: "par mois", regle: "Renouvelé chaque mois jusqu’à ce que tu l’arrêtes, quand tu veux, dans Google Play. Prix français. Ailleurs, vois Google Play.", sans: "Tarif affiché par Google Play" },
  en: { langue: "en-GB", par: "per month", regle: "Renews every month until you stop it, whenever you want, in Google Play. Price in France. Elsewhere, see Google Play.", sans: "Price shown by Google Play" },
  de: { langue: "de-DE", par: "pro Monat", regle: "Verlängert sich jeden Monat, bis du in Google Play kündigst. Das geht jederzeit. Preis in Frankreich. Anderswo siehe Google Play.", sans: "Preis wird von Google Play angezeigt" },
};
/** Le montant, sa période et ce qui se passe ensuite. */
export function prixPlus(lang = "fr") {
  const { langue, par, regle, sans } = MOTS[lang];
  if (PRIX === null) return { prix: sans, regle: "" };
  return { prix: `${PRIX.toLocaleString(langue, { style: "currency", currency: "EUR" }).replace(/\s/g, "\u00a0")} <small>${par}</small>`, regle };
}
/** Pour les moteurs de recherche : le même montant, sa devise, sa période et le pays où il s'applique. */
export const offrePrix = () => (PRIX === null ? {} : {
  price: PRIX.toFixed(2), priceCurrency: "EUR", eligibleRegion: { "@type": "Country", name: "FR" },
  priceSpecification: { "@type": "UnitPriceSpecification", price: PRIX.toFixed(2), priceCurrency: "EUR", billingDuration: 1, unitCode: "MON" },
});
