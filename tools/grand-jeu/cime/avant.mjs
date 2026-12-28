// Avec quoi une personne arrive à la Cime : ce qu'elle a fait dans les quatre régions. Tout ce que la Cime relit est ici, et nulle part ailleurs.
import { createRequire } from "node:module";
import { Atlas } from "../../atlas/robot.mjs";
export const CIME = createRequire(import.meta.url)("./atlas-cime.js");
export { Atlas };

/** Les choix relus, et toutes leurs valeurs. null : jamais joué. « ancien » : une personne venue de l'ancienne Aventure. */
export const CHOIX = {
  "aube:scene.lettres": [null, "donner", "bruler"], "aube:scene.cave": [null, "isaure", "garder"], "aube:scene.firmin": [null, "dormir"], "aube:epreuve.porte": ["franchi", "reconnu", "ancien"],
  "marees:scene.veille": [null, "solenne", "yuna"], "marees:scene.armande": [null, "nom"], "marees:scene.foyer": [null, "allumer", "couvrir"], "marees:epreuve.passe": ["franchi", "reconnu", "ancien"],
  "obsidienne:scene.basile": [null, "nom"], "obsidienne:scene.seul": [null, "nourrir", "couvrir"], "obsidienne:epreuve.gueule": ["franchi", "reconnu", "ancien"],
  "aurores:scene.sentinelle": [null, "six"], "aurores:scene.cercleneige": [null, "allumer", "laisser"], "aurores:epreuve.pente": ["franchi", "reconnu", "ancien"],
};
/** Les douze Effacés : apaisé ou non. */
export const CALMES = ["aube:ouvrage.barque", "aube:balise.atelier", "aube:balise.montee", "marees:balise.mouillage", "marees:balise.tourelle", "marees:balise.jetee",
  "obsidienne:balise.bergerie", "obsidienne:balise.enclume", "obsidienne:balise.combe", "aurores:balise.chute", "aurores:balise.clocher", "aurores:balise.plaine"];
export const REGIONS = ["aube", "marees", "obsidienne", "aurores"];

/** Écrit un fait dans la région qu'il nomme. */
export function noter(s, jeton, valeur = 1) { const [r, f] = jeton.split(":"); (s.regions[r] ||= { version: 1, lieu: null, chapitres: 3, faits: {} }).faits[f] = valeur; return s; }
/** Une personne au pied de la Cime. « faits » : { "aube:scene.lettres": "donner", … }. */
export function arriver(faits = {}, { elan = 0, objets = [] } = {}) {
  const s = { ...Atlas.nouveau(CIME), elan };
  for (const r of REGIONS) s.regions[r] ||= { version: 1, lieu: null, chapitres: 3, faits: {} };
  for (const [j, v] of Object.entries(faits)) if (v !== null) noter(s, j, v);
  s.objets = [...new Set([...s.objets, ...objets])];
  return s;
}
