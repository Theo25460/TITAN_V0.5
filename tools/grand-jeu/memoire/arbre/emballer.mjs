/* L'écran de l'arbre en un seul programme et une feuille de style, pour la page qui porte le village (site : village/, application : sa vue isolée).
     import { emballer } from "../memoire/arbre/emballer.mjs"; const { js, css } = emballer();
   Le programme pose TitanArbreSouvenirs = { ouvrirArbre, preparer, LUMIERE }. Il ne lit rien au réseau, ne garde rien, n'exécute aucun texte. */
import { readFileSync } from "node:fs";
import { produire } from "../../../build-village.mjs";

export function emballer() {
  const { js } = produire({ nom: "TitanArbreSouvenirs", quoi: "l'écran de l'arbre à souvenirs", entrees: ["memoire/arbre/vue.mjs"] });
  const debut = js.indexOf("(function (root) {");
  return {
    js: `/* TITAN : l'arbre à souvenirs vu du dedans. PRODUIT par tools/grand-jeu/memoire/arbre/emballer.mjs : ne pas modifier ici. */\n${js.slice(debut)}`,
    css: readFileSync(new URL("arbre.css", import.meta.url), "utf8"),
  };
}
