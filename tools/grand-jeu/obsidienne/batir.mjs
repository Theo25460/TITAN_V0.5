// Dessine les tracés du plan de travail et écrit la région au format de tools/atlas-3d/donnees/aube.region.json.
//   node tools/grand-jeu/obsidienne/batir.mjs             → écrit carte.traces dans atlas-obsidienne.js, puis obsidienne.region.json et la page à lire
//   node tools/grand-jeu/obsidienne/batir.mjs --controle  → ne touche à rien, sort en erreur si un fichier n'est plus à jour
// Les places viennent du paquet, les noms de textes.mjs. Il manque « pano » : ces calques se tirent du relief de la chaîne des Puys, avec les outils de N11.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import TEXTES from "./textes.mjs";
import { page } from "./page.mjs";
import { ecrire } from "../commun/page.mjs";
import { redessiner, region, traces } from "../commun/carte.mjs";
const PACK = createRequire(import.meta.url)("./atlas-obsidienne.js"), ici = (f) => new URL(f, import.meta.url);

const particuliers = {
  lieu: (l) => (l.epreuveAvec ? { trialWith: { item: l.epreuveAvec.objet, trial: l.epreuveAvec.epreuve } } : {}),
  plus: { recipes: Object.entries(PACK.alliages).map(([id, a]) => ({ id, from: a.de, written: PACK.scenes[a.ecrite].lieu })) },
};
export const fichiers = () => ({
  "atlas-obsidienne.js": redessiner(readFileSync(ici("atlas-obsidienne.js"), "utf8"), traces(PACK), {}),
  "obsidienne.region.json": `${JSON.stringify(region(PACK, TEXTES, particuliers))}\n`,
  "../../../docs/human-design-iii/grand-jeu/histoire/08-textes-obsidienne.md": page(),
});

if (process.argv[1]?.endsWith("obsidienne/batir.mjs")) ecrire(fichiers(), ici, { readFileSync, writeFileSync });
