// Écrit PHRASES.md : toutes les phrases, rangées par situation, avec un exemple à la place des valeurs ;
// et LANGUES.md : les mêmes en français, en anglais et en allemand, habitant par habitant, pour la relecture.
//   node tools/grand-jeu/phrases/lecture.mjs            → récrit les deux fichiers
//   node tools/grand-jeu/phrases/lecture.mjs --verifier → échoue si l'un n'est plus à jour
import { pageVillage } from "./lecture-village.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SITUATIONS } from "./situations.mjs";
import { VOIX, COMMUN } from "./voix/index.mjs";
import { lire, remplir, traduire } from "./choisir.mjs";
import { LANGUES } from "./langues/index.mjs";

const FICHIERS = { "PHRASES.md": () => page(), "LANGUES.md": () => pageLangues(), "LANGUES-VILLAGE.md": () => pageVillage() };
const chemin = (nom) => fileURLToPath(new URL(nom, import.meta.url));
export const EXEMPLE = { quand: "la semaine dernière", deQuand: "de la semaine dernière", km: "12,5", metres: "1 500", denivele: "420", minutes: "12", duree: "1 h 45", heure: "5 h 40" };
const PAR_SITUATION = { tard: { heure: "22 h 15" }, "tres-longue": { duree: "3 h 20" }, "compte-rond": { km: "15" }, "grand-denivele": { denivele: "1 240" }, "longue-velo": { km: "84" }, "longue-duree": { duree: "50 minutes" } };
const CONDITION = {
  dehors: "si on sait que c’était dehors", charges: "si des charges sont notées", series: "si des séries sont notées", yoga: "pour le yoga", etire: "pour le yoga et les étirements", auSol: "s’il y a un tapis",
  tennis: "pour le tennis et le padel", ski: "à ski", tri: "pour un triathlon", samediPasse: "deux jours après, ou plus",
};
const RANGS = ["", "Les grands moments", "Les progrès mesurés", "Ce que la séance ou la semaine a de particulier", "Le sport, et le lendemain", "Toujours vrai"];
export const voixEnOrdre = () => [...Object.values(VOIX), COMMUN];
export const toutes = () => SITUATIONS.flatMap((s) => voixEnOrdre().flatMap((v) => (v.phrases[s.id] || []).map((p) => ({ situation: s.id, habitant: v.id, nom: v.nom || "Les autres", ...lire(p) }))));

export function page() {
  const liste = toutes(), lignes = [];
  lignes.push("# Ce que disent les habitants quand on les touche", "",
    `${liste.length} phrases, ${SITUATIONS.length} situations, ${Object.keys(VOIX).length} habitants. « Les autres » : ceux qui n’ont pas encore leur voix.`, "",
    "Les nombres et « la semaine dernière » sont des exemples : le jeu met les vrais. Une phrase ne sort que si elle est vraie.",
    "Pour changer un mot : le fichier de la personne dans `voix/`, puis `node tools/grand-jeu/phrases/lecture.mjs`.");
  let rang = 0;
  for (const s of SITUATIONS) {
    if (s.rang !== rang) lignes.push("", `## ${RANGS[rang = s.rang]}`);
    lignes.push("", `### ${s.titre}`, "");
    for (const p of liste.filter((x) => x.situation === s.id)) {
      const quand = p.si.length ? ` *(${p.si.map((c) => CONDITION[c] || c).join(", ")})*` : "";
      lignes.push(`- **${p.nom}** : ${remplir(p.modele, { ...EXEMPLE, ...PAR_SITUATION[s.id] })}${quand}`);
    }
  }
  return `${lignes.join("\n")}\n`;
}
/** Les faits bruts derrière EXEMPLE : la semaine dernière, 12,5 km, 1 h 45, 5 h 40. */
const BRUTS = { age: 8, nomDuJour: "mercredi", enKm: 12.5, enMetres: 1500, monte: 420, enMinutes: 105, debut: 340 };
const BRUTS_PAR_SITUATION = { tard: { debut: 1335 }, "tres-longue": { enMinutes: 200 }, "compte-rond": { enKm: 15 }, "grand-denivele": { monte: 1240 }, "longue-velo": { enKm: 84 }, "longue-duree": { enMinutes: 50 } };
export function pageLangues() {
  const lignes = ["# Les mêmes phrases en trois langues", "",
    "Français, anglais, allemand, habitant par habitant. Fichier écrit par `node tools/grand-jeu/phrases/lecture.mjs`.",
    "Pour changer un mot : `langues/en/` ou `langues/de/`, au nom de l’habitant. **À faire relire par des personnes dont c’est la langue maternelle.**"];
  for (const v of voixEnOrdre()) {
    lignes.push("", `## ${v.nom || "Les autres"}`);
    for (const s of SITUATIONS) (v.phrases[s.id] || []).forEach((p, i) => {
      const f = { ...EXEMPLE, ...PAR_SITUATION[s.id], ...BRUTS, ...BRUTS_PAR_SITUATION[s.id] }, dite = { habitant: v.id, situation: s.id, i };
      lignes.push("", `- ${remplir(lire(p).modele, f)}`, ...Object.values(LANGUES).map((l) => `  - ${l.code} : ${traduire(l, dite, f)}`));
    });
  }
  return `${lignes.join("\n")}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [nom, ecrire] of Object.entries(FICHIERS)) {
    if (!process.argv.includes("--verifier")) writeFileSync(chemin(nom), ecrire());
    else if (readFileSync(chemin(nom), "utf8") !== ecrire()) { console.error(`${nom} n’est plus à jour : node tools/grand-jeu/phrases/lecture.mjs`); process.exitCode = 1; }
  }
}
