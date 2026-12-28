// La page à lire : tous les textes joués des Marées, dans l'ordre d'une partie. Écrite par batir.mjs, jamais à la main.
import { createRequire } from "node:module";
import T from "./textes.mjs";
import { INTERIEURS } from "./interieurs.mjs";
import { EFFACES } from "./effaces.mjs";
import { effacesALire, lieuxALire, quetesALire, sportALire, visitesALire } from "../commun/page.mjs";
import { FANTIN, QUETES } from "./quetes-sport.mjs";
const P = createRequire(import.meta.url)("./atlas-marees.js");

export function page() {
  const l = ["# Les textes des Marées", "", "Page écrite par `node tools/grand-jeu/marees/batir.mjs`. Pour changer un mot, change `textes.mjs`, `interieurs.mjs`, `effaces.mjs` ou `quetes-sport.mjs`, puis relance."];
  l.push(...lieuxALire(P, T));
  l.push("", "## Attendre la marée", "", ...Object.entries(T.attendre).map(([, t]) => `- ${t}`));
  l.push(...visitesALire(INTERIEURS), ...effacesALire(EFFACES, (e) => `la balise « ${T.lieu[e.lieu]} » brûle`));
  l.push(...sportALire("Fantin", FANTIN, QUETES), ...quetesALire(P, T), "");
  return l.join("\n");
}
