// Dessine les tracés du plan de travail et écrit la région au format de tools/atlas-3d/donnees/aube.region.json.
//   node tools/grand-jeu/aurores/batir.mjs             → écrit carte.traces dans atlas-aurores.js, puis aurores.region.json et la page à lire
//   node tools/grand-jeu/aurores/batir.mjs --controle  → ne touche à rien, sort en erreur si un fichier n'est plus à jour
// Les places viennent du paquet, les noms de textes.mjs. Il manque « pano » : ces calques se tirent du relief des Alpes de Lyngen, avec les outils de N11.
import { readFileSync, writeFileSync } from "node:fs";
import TEXTES from "./textes.mjs";
import { page } from "./page.mjs";
import { AURORES, hauteurs } from "./neige.mjs";
import { ecrire } from "../commun/page.mjs";
import { redessiner, region, traces } from "../commun/carte.mjs";
const ici = (f) => new URL(f, import.meta.url), H = hauteurs();

const NOM = new Map(Object.entries(AURORES.lieux).map(([id, l]) => [l, id]));
const particuliers = {
  lieu: (l) => (H.includes(NOM.get(l)) ? { lookout: true } : {}),
  chemin: (c) => ({ ...(c.neige ? { snow: Object.keys(c.neige) } : {}), ...(c.trace ? { ring: true } : {}) }),
};
export const fichiers = () => ({
  "atlas-aurores.js": redessiner(readFileSync(ici("atlas-aurores.js"), "utf8"), traces(AURORES), {}),
  "aurores.region.json": `${JSON.stringify(region(AURORES, TEXTES, particuliers))}\n`,
  "../../../docs/human-design-iii/grand-jeu/histoire-aurores/02-textes.md": page(),
});

if (process.argv[1]?.endsWith("aurores/batir.mjs")) ecrire(fichiers(), ici, { readFileSync, writeFileSync });
