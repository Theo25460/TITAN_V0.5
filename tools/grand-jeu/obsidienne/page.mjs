// La page à lire : tous les textes joués d'Obsidienne, dans l'ordre d'une partie. Écrite par batir.mjs, jamais à la main.
import { createRequire } from "node:module";
import T from "./textes.mjs";
import { INTERIEURS } from "./interieurs.mjs";
import { EFFACES } from "./effaces.mjs";
import { effacesALire, lieuxALire, quetesALire, sportALire, visitesALire } from "../commun/page.mjs";
import { OTTILIE, QUETES } from "./quetes-sport.mjs";
const P = createRequire(import.meta.url)("./atlas-obsidienne.js");

const recettes = () => ["", "## Combiner deux trouvailles", "", "| Deux trouvailles | Donnent | La recette, telle qu’elle est notée | Où on la lit |", "|---|---|---|---|",
  ...Object.entries(P.alliages).map(([id, a]) => `| ${a.de.map((o) => T.objet[o]).join(" + ")} | **${T.objet[id]}** | ${T.recette[id]} | ${T.lieu[P.scenes[a.ecrite].lieu]} |`),
  "", "Quand ça marche :", "", ...Object.keys(P.alliages).map((id) => `- ${T.objet[id]} : ${T.alliage[id]} *${T.objetAide[id]}*`),
  "", "Quand ça ne marche pas :", "", ...Object.entries(T.combiner).filter(([k]) => /^\d$/.test(k)).map(([, t]) => `- ${t}`),
  "", "Quand c’était presque ça, ou pas du tout :", "", ...Object.entries(T.presque).map(([k, t]) => `- ${k.split("-").map((o) => T.objet[o] || "Fleur de sel, venue des Marées").join(" + ")} : ${t}`)];

export function page() {
  const l = ["# Les textes d’Obsidienne", "", "Page écrite par `node tools/grand-jeu/obsidienne/batir.mjs`. Pour changer un mot, change `textes.mjs`, `interieurs.mjs`, `effaces.mjs` ou `quetes-sport.mjs`, puis relance."];
  l.push(...lieuxALire(P, T), ...recettes(), ...visitesALire(INTERIEURS), ...effacesALire(EFFACES, (e) => `la balise « ${T.lieu[e.lieu]} » brûle`));
  l.push(...sportALire("Ottilie", OTTILIE, QUETES), ...quetesALire(P, T), "");
  return l.join("\n");
}
