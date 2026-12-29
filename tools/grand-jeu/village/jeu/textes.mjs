// Toutes les phrases du village, au même endroit. Les prix viennent des règles (claude/grand-jeu-economie, regles.mjs) : ne pas les changer ici.
export const BATIMENTS = {
  puits: { nom: "Le puits", prix: 0, apporte: "", image: "Le puits réparé" },
  auberge: { nom: "L’auberge", prix: 130, apporte: "Un voyageur s’y arrête toutes les deux semaines et te propose une quête.", image: "L’auberge reconstruite" },
  tour: { nom: "La tour de guet", prix: 70, apporte: "Elle te dit qui approche du village, et d’où il vient.", image: "La tour de guet construite" },
};
export const T = { pieces: "pièces", seance: "J’ai fait une séance", construire: "Construire", fermer: "Fermer", reste: (n) => `Il t’en restera ${n}.` };
