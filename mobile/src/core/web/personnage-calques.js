/* TITAN · Les images du personnage qui grandit (F23) : quels calques poser, dans quel ordre, à quelle place. Le site et l'application lisent ce fichier.
   Un seul paysage pour tous ; par-dessus, la personne à cette étape avec son ombre, la couleur de sa cape, puis à ses pieds les objets de ses sports.
   Les images et les lignes PLACES et TEINTES sont produites par tools/personnage-3d/etapes.py. */
(function (root) {
  "use strict";
  /** La toile commune, en points. Une place : gauche, haut, largeur, hauteur sur cette toile. */
  const TOILE = Object.freeze([600, 800]), DOSSIER = "personnage/";
  /** Du plus loin au plus près. */
  const OBJETS = Object.freeze(["mobilite", "endurance", "force", "jeu", "technique"]);
  const PLACES = Object.freeze({});
  /** Ce que chaque cape devient dans la lumière du soir : la couleur à poser. La pastille d'un choix garde, elle, la couleur de l'étoffe. */
  const TEINTES = Object.freeze({ sarcelle: "#006465", garance: "#A71B00", ocre: "#DC8802", mousse: "#456212", ardoise: "#2D4B56", ivoire: "#F8EDC8", soleil: "#FF9A23", vague: "#198E98", tresse: "#8D5D18", cedre: "#683509", braise: "#C63A00", aube: "#EF7A7D" });
  const teinte = (cape) => TEINTES[cape] || TEINTES.sarcelle;
  /** [{ quoi, image, place }] : « cape » est un masque, à remplir de teinte(cape) : les plis sont déjà dessous. Avant la première séance, pas de cape. */
  function calques(rang, aide, objets = []) {
    const nom = `${aide}-${rang}`, place = PLACES[nom], couche = (quoi, image, p) => ({ quoi, image: DOSSIER + image, place: p });
    return [couche("fond", "fond", [0, 0, ...TOILE]), couche("corps", nom, place), ...(rang ? [couche("cape", `${nom}-cape`, place)] : []),
      ...OBJETS.filter((f) => objets.includes(f)).map((f) => couche("objet", f, PLACES[f]))];
  }
  /** La silhouette d'une pièce. */
  const piece = (id) => `${DOSSIER}piece-${id}`;
  root.TitanPersonnageCalques = { TOILE, PLACES, TEINTES, OBJETS, calques, piece, teinte };
  if (typeof module !== "undefined") module.exports = root.TitanPersonnageCalques;
})(typeof window === "undefined" ? globalThis : window);
