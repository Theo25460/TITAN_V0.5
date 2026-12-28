// L'ancienne Aventure avait un monde « marees » en neuf chapitres. Voici la balise que chacun rallume dans la nouvelle carte, au format d'ETAPES dans
// js/core/atlas-passage.js. À y recopier avec N11 : une personne garde ce qu'elle avait gagné.
export const ETAPES_MAREES = [
  { balise: "port", chemins: [], faits: [] },
  { balise: "phare", chemins: ["port~estran", "estran~banc", "banc~couche", "couche~phare"], faits: [] },
  { balise: "gouter", chemins: ["estran~gouter"], faits: [] },
  { balise: "mouillage", chemins: ["gouter~mouillage"], faits: ["epreuve.mouillage"] },
  { balise: "jetee", chemins: ["port~jetee"], faits: ["epreuve.jetee"] },
  { balise: "tourelle", chemins: ["phare~tourelle"], faits: ["epreuve.tourelle"] },
  { balise: "feu", chemins: ["banc~epave", "epave~feu"], faits: ["ouvrage.feu"] },
  { balise: "salines", chemins: ["port~maison", "maison~salines"], faits: [] },
  { balise: "passe", chemins: ["feu~chenal", "chenal~seche", "seche~passe"], faits: ["ouvrage.chenal", "epreuve.passe"] },
];
