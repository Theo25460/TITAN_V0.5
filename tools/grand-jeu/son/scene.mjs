/* Le grand jeu, le son : la petite scène d'essai, du calme à l'apaisement. Lue par la page d'écoute et par verifier.mjs.
   Chaque moment a sa phrase à l'écran : sans le son, on comprend tout. */
export const SCENE = {
  duree: 62,
  moments: [
    { a: 0, nom: "Le calme", texte: "Le vent passe dans les murs. Quelqu’un tire de l’eau." },
    { a: 18, nom: "La cloche", texte: "La cloche sonne. Tout le monde court à l’abri." },
    { a: 26, nom: "L’attaque", texte: "Un Effacé approche. Les couleurs s’en vont." },
    { a: 35.6, nom: "L’attaque", texte: "Il frappe le rempart. Le bois tient." },
    { a: 45.5, nom: "L’apaisement", texte: "Il s’arrête et retrouve ses couleurs. Le village aussi." },
    { a: 56, nom: "L’apaisement", texte: "Rempart tenu. Une pièce gagnée." },
  ],
  /** [instant, son, force, fondu] : les fonds qui entrent, changent ou sortent. */
  fonds: [
    [0, "vent", 0.9, 2], [0.5, "feu", 0.7, 2], [3, "aube", 0.9, 4],
    [17.2, "aube", 0, 1.6], [18, "vent", 0.6, 2],
    [26, "vent", 0.35, 5], [26, "feu", 0.35, 6],
    [45, "vent", 0.6, 3], [46, "feu", 0.8, 3], [50.5, "aube", 1, 5],
    [58, "aube", 0, 3.6], [58.5, "vent", 0, 3], [58.5, "feu", 0, 3],
  ],
  /** [instant, son, force] : ce qui se joue une fois. */
  gestes: [[6, "puits", 0.9], [18, "cloche", 0.9], [26, "efface", 1], [35.6, "impact", 0.85], [38.6, "impact", 0.7], [42, "impact", 1], [45.5, "apaisement", 1], [56, "piece", 1]],
};
