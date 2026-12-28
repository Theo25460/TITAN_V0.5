// L'ancienne Aventure avait un monde « aurores » en neuf chapitres. Voici la balise que chacun rallume dans la nouvelle carte, au format d'ETAPES dans
// js/core/atlas-passage.js. À y recopier avec la mission de la région. Un sentier déjà parcouru est un sentier déjà lu : « lu » est ajouté avec le chemin.
const lus = (...chemins) => chemins.map((id) => `lu.${id}`);
export const ETAPES_AURORES = [
  { balise: "cuisine", chemins: [], faits: [] },
  { balise: "etoiles", chemins: ["cuisine~borne", "etoiles~borne"], faits: [] },
  { balise: "chute", chemins: ["cuisine~serre", "serre~chute"], faits: [...lus("serre~chute"), "epreuve.chute"] },
  { balise: "clocher", chemins: ["clocher~chute"], faits: [] },
  { balise: "relais", chemins: ["foyers~etoiles", "foyers~relais"], faits: lus("foyers~relais") },
  { balise: "plaine", chemins: ["relais~plaine"], faits: [...lus("relais~plaine"), "epreuve.plaine"] },
  { balise: "biblio", chemins: ["etoiles~biblio"], faits: lus("etoiles~biblio") },
  { balise: "observatoire", chemins: ["biblio~arche", "arche~observatoire"], faits: ["ouvrage.arche"] },
  { balise: "pente", chemins: ["observatoire~col", "col~terrasse", "terrasse~pente"], faits: [...lus("col~terrasse", "terrasse~pente"), "epreuve.pente"] },
];
