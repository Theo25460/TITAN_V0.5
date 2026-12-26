// La bibliothèque d'exercices (mission N2) : lit tools/content/exercices.mjs et produit ce que lisent le site et l'application.
//   node tools/build-exercices.mjs            → js/core/exercices-fr.js (français) et mobile/src/core/exercices.generated.ts (trois langues)
//   node tools/build-exercices.mjs --check    → refuse un fichier produit qui ne correspond plus à sa source
// Après une exécution, recopier les modules partagés n'est pas nécessaire : l'application lit son propre fichier.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { GROUPES } from "./content/exercices.mjs";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const { MUSCLES, MATERIEL } = createRequire(import.meta.url)("../js/core/modeles.js");
const GENRES = ["weighted", "bodyweight", "hold"], LANGUES = ["fr", "en", "de"];
export const SITE = "js/core/exercices-fr.js", APPLICATION = "mobile/src/core/exercices.generated.ts";

/** Chaque exercice en entier : { id, noms, consigne, muscle, materiel, genre, schema, mots }. */
export function exercices() {
  return GROUPES.flatMap(({ liste, ...commun }) => liste.map(([id, materiel, fr, en, de, mots = "", propre = {}]) => {
    const { consigne: [cFr, cEn, cDe], ...reste } = { ...commun, ...propre };
    return { id, noms: { fr, en, de }, consigne: { fr: cFr, en: cEn, de: cDe }, muscle: reste.muscle, materiel, genre: reste.genre || "weighted", schema: reste.schema, mots };
  }));
}

/** Les consignes communes à plusieurs exercices ne s'écrivent qu'une fois. */
function tables() {
  const tout = exercices(), consignes = [...new Map(tout.map((e) => [JSON.stringify(e.consigne), e.consigne])).values()], schemas = [...new Set(tout.map((e) => e.schema))];
  const rang = new Map(consignes.map((c, i) => [JSON.stringify(c), i]));
  const codes = (e) => [MUSCLES.indexOf(e.muscle), MATERIEL.indexOf(e.materiel), GENRES.indexOf(e.genre), schemas.indexOf(e.schema), rang.get(JSON.stringify(e.consigne))];
  // Le nom anglais se cherche dans toutes les langues : c'est lui qu'on lit dans la plupart des salles.
  const mots = (e, langue) => [e.mots, e.noms.en].filter((m) => m && m !== e.noms[langue]).join(" ");
  return { tout, consignes, schemas, codes, mots };
}
const lignes = (liste) => `[\n${liste.map((l) => JSON.stringify(l)).join(",\n")},\n]`;

export function produire() {
  const { tout, consignes, schemas, codes, mots } = tables();
  const site = `/* Produit par tools/build-exercices.mjs depuis tools/content/exercices.mjs. Ne pas modifier à la main. */
(function (root) {
  "use strict";
  const MUSCLES = ${JSON.stringify(MUSCLES)}, MATERIEL = ${JSON.stringify(MATERIEL)}, GENRES = ${JSON.stringify(GENRES)};
  const SCHEMAS = ${JSON.stringify(schemas)};
  const CONSIGNES = ${lignes(consignes.map((c) => c.fr))};
  /* identifiant, nom, muscle, matériel, genre, schéma, consigne, autres mots */
  const LIGNES = ${lignes(tout.map((e) => [e.id, e.noms.fr, ...codes(e), ...(mots(e, "fr") ? [mots(e, "fr")] : [])]))};
  const liste = LIGNES.map(([id, nom, m, q, g, s, c, mots = ""]) => ({ id, nom, fr: nom, muscle: MUSCLES[m], materiel: MATERIEL[q], genre: GENRES[g], consigne: CONSIGNES[c], schema: SCHEMAS[s], mots }));
  // Les deux fichiers peuvent arriver dans n'importe quel ordre : le dernier arrivé installe la liste.
  root.TitanExercicesFr = liste;
  root.TitanExercices?.installer(liste);
  if (typeof module !== "undefined") module.exports = liste;
})(typeof window === "undefined" ? globalThis : window);
`;
  const application = `/* Produit par tools/build-exercices.mjs depuis tools/content/exercices.mjs. Ne pas modifier à la main. */
export type LangueExercice = ${LANGUES.map((l) => `"${l}"`).join(" | ")};
export type MuscleExercice = ${MUSCLES.map((m) => `"${m}"`).join(" | ")};
export type MaterielExercice = ${MATERIEL.map((m) => `"${m}"`).join(" | ")};
export type GenreExercice = ${GENRES.map((g) => `"${g}"`).join(" | ")};
/** nom : affiché, dans la langue ; fr : gardé avec la séance ; mots : se cherchent sans s'afficher. */
export type Exercice = { id: string; nom: string; fr: string; muscle: MuscleExercice; materiel: MaterielExercice; genre: GenreExercice; consigne: string; schema: string; mots: string };
type Trois = readonly [fr: string, en: string, de: string];
type Ligne = readonly [id: string, fr: string, en: string, de: string, muscle: number, materiel: number, genre: number, schema: number, consigne: number, mots?: string];

const MUSCLES: readonly MuscleExercice[] = ${JSON.stringify(MUSCLES)};
const MATERIEL: readonly MaterielExercice[] = ${JSON.stringify(MATERIEL)};
const GENRES: readonly GenreExercice[] = ${JSON.stringify(GENRES)};
const SCHEMAS: readonly string[] = ${JSON.stringify(schemas)};
const CONSIGNES: readonly Trois[] = ${lignes(consignes.map((c) => [c.fr, c.en, c.de]))};
const LIGNES: readonly Ligne[] = ${lignes(tout.map((e) => [e.id, e.noms.fr, e.noms.en, e.noms.de, ...codes(e), ...(e.mots ? [e.mots] : [])]))};

/** La bibliothèque dans une langue, prête pour TitanExercices.installer(). */
export function exercicesDe(langue: LangueExercice): Exercice[] {
  const l = langue === "de" ? 2 : langue === "en" ? 1 : 0;
  return LIGNES.map(([id, fr, en, de, m, q, g, s, c, mots = ""]) => {
    const nom = [fr, en, de][l] ?? fr;
    return { id, nom, fr, muscle: MUSCLES[m]!, materiel: MATERIEL[q]!, genre: GENRES[g]!, consigne: CONSIGNES[c]![l]!, schema: SCHEMAS[s]!, mots: nom === en ? mots : \`\${mots} \${en}\`.trim() };
  });
}
`;
  return { [SITE]: site, [APPLICATION]: application };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const fichiers = produire(), controle = process.argv.includes("--check"), perimes = [];
  for (const [f, contenu] of Object.entries(fichiers)) {
    if (!controle) writeFileSync(RACINE + f, contenu);
    else if (!existsSync(RACINE + f) || readFileSync(RACINE + f, "utf8") !== contenu) perimes.push(f);
  }
  if (perimes.length) { console.error(`Fichiers à produire de nouveau (node tools/build-exercices.mjs) : ${perimes.join(", ")}`); process.exit(1); }
  console.log(`${exercices().length} exercices, ${controle ? "fichiers à jour" : Object.keys(fichiers).join(" et ")}`);
}
