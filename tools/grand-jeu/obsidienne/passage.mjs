// L'ancienne Aventure avait un monde « forge » en neuf chapitres. Voici la balise que chacun rallume dans la nouvelle carte, au format d'ETAPES dans
// js/core/atlas-passage.js. À y recopier avec la mission de la région. Le chemin passe par la benne : une personne qui revient n'a rien combiné.
export const ETAPES_OBSIDIENNE = [
  { balise: "marmite", chemins: [], faits: [] },
  { balise: "treuil", chemins: ["marmite~treuil"], faits: [] },
  { balise: "enclume", chemins: ["treuil~enclume"], faits: ["epreuve.enclume"] },
  { balise: "bergerie", chemins: ["marmite~bergerie"], faits: ["epreuve.bergerie"] },
  { balise: "combe", chemins: ["treuil~fond", "fond~galerie", "galerie~tunnel", "tunnel~combe"], faits: ["ouvrage.benne", "epreuve.combe"] },
  { balise: "genets", chemins: ["genets~combe"], faits: [] },
  { balise: "fonderie", chemins: ["combe~fonderie"], faits: [] },
  { balise: "verrerie", chemins: ["verrerie~fonderie"], faits: ["ouvrage.verriere"] },
  { balise: "gueule", chemins: ["fonderie~haute", "haute~palier", "palier~gueule"], faits: ["ouvrage.soufflerie", "epreuve.gueule"] },
];
