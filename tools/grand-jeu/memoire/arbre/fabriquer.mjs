// Écrit souvenirs-essai.mjs : ce que l'écran reçoit pour le journal inventé, calculé par les vraies règles, dans les trois langues.
//   node tools/grand-jeu/memoire/arbre/fabriquer.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { arbreSouvenirs } from "../bulles.mjs";
import { de } from "../langues/arbre/de.mjs";
import { en } from "../langues/arbre/en.mjs";
import { fr } from "../langues/arbre/fr.mjs";
import { seanceDeSouvenir } from "../mesures.mjs";
import { souvenirs } from "../souvenirs.mjs";
import { DEBUT, JOUR, journal, nomDuSport, village } from "./journal-essai.mjs";

export function essai() {
  const seances = journal().map(seanceDeSouvenir), lieu = village(), pages = souvenirs({ village: lieu, seances, complet: true, jour: JOUR }).map((p) => p.jour), debut = seances.filter((s) => s.jour <= DEBUT);
  return Object.fromEntries([fr, en, de].map((langue) => { const o = { complet: true, langue, nomDuSport: nomDuSport(langue.code) }; return [langue.code, { tout: arbreSouvenirs({ ...o, seances, jour: JOUR, village: lieu, pages }), debut: arbreSouvenirs({ ...o, seances: debut, jour: DEBUT }) }]; }));
}
export const texte = () => `/* Écrit par fabriquer.mjs. Une personne inventée : aucune vraie séance. */\nexport default ${JSON.stringify(essai(), null, 1).replace(/\n\s+/g, " ").replace(/\}, \{ "id"/g, "},\n{ \"id\"")};\n`;
if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(new URL("./souvenirs-essai.mjs", import.meta.url), texte());
