// Écrit souvenirs-essai.mjs : les bulles du journal inventé, calculées par les vraies règles. La page ne fait que les montrer.
//   node tools/grand-jeu/memoire/arbre/fabriquer.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { bulles } from "../bulles.mjs";
import { seanceDeSouvenir } from "../mesures.mjs";
import { souvenirs } from "../souvenirs.mjs";
import { dateDe, grand, moisDe } from "../mots.mjs";
import { DEBUT, JOUR, journal, nomDuSport, village } from "./journal-essai.mjs";

export function essai() {
  const seances = journal().map(seanceDeSouvenir), lieu = village();
  const pages = souvenirs({ village: lieu, seances, complet: true, jour: JOUR }).map((p) => p.jour);
  const ecrire = (l) => l.map((b) => ({ ...b, date: `${dateDe(b.jour)} ${b.jour.slice(0, 4)}`, mois: `${grand(moisDe(b.jour))} ${b.jour.slice(0, 4)}` }));
  return { pages, tout: ecrire(bulles({ seances, complet: true, jour: JOUR, village: lieu, nomDuSport })), debut: ecrire(bulles({ seances: seances.filter((s) => s.jour <= DEBUT), complet: true, jour: DEBUT, nomDuSport })) };
}
export const texte = () => `/* Écrit par fabriquer.mjs. Une personne inventée : aucune vraie séance. */\nexport default ${JSON.stringify(essai(), null, 1).replace(/\n\s+/g, " ").replace(/\}, \{ "id"/g, "},\n{ \"id\"")};\n`;
if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(new URL("./souvenirs-essai.mjs", import.meta.url), texte());
