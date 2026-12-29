// Toutes les phrases du village, au même endroit. Les prix viennent des règles (claude/grand-jeu-economie, regles.mjs) : ne pas les changer ici.
export const BATIMENTS = {
  puits: { nom: "Le puits", prix: 0, apporte: "Le village aura de l’eau. Celui-ci est offert.", image: "Le puits réparé", travaux: "Les habitants réparent le puits.", fini: "Le puits est réparé. Le village a de l’eau." },
  auberge: { nom: "L’auberge", prix: 130, apporte: "Un voyageur s’y arrête toutes les deux semaines et te propose une quête.", image: "L’auberge reconstruite", travaux: "Les habitants reconstruisent l’auberge.", fini: "L’auberge est ouverte. Un voyageur viendra bientôt." },
  tour: { nom: "La tour de guet", prix: 70, apporte: "Elle te dit qui approche du village, et d’où il vient.", image: "La tour de guet construite", travaux: "Les habitants construisent la tour de guet.", fini: "La tour est debout. Tu verras venir les visiteurs." },
};
export const NOMS = { isaure: "Isaure", tomaz: "Tomaz", joren: "Joren", lison: "Lison", odile: "Odile", sacha: "Sacha" };
// ce que fait un habitant, dit simplement sous son nom
export const VIE = {
  raconte: "Raconte une histoire près du feu.", marche: "Va à sa prochaine tâche.", pause: "Se repose un instant.", parle: (p) => `Discute avec ${NOMS[p.avec]}.`, buche: "Fend du bois pour le feu.", charrette: "Répare la charrette.", bancEst: "Se réchauffe près du feu.", bancSud: "Se réchauffe près du feu.", ponton: "Pêche au bout du ponton.", puiser: "Prend de l’eau au lac.", arroserVa: "Porte de l’eau au potager.", arroser: "Arrose le potager.", potager: "Arrache les mauvaises herbes.",
  balayer: "Balaie la place.", lingeVa: "Porte le linge propre.", linge: "Étend le linge.", pommesVa: "Rapporte un panier de pommes.", pommes: "Frotte les pommes une par une.", lac: "Regarde le lac.", porteSud: "Regarde qui arrive sur la route.", gerbeVa: "Porte de la paille.", gerbe: "Pose la paille à l’abri.", pierres: "Ramasse des pierres.", chantier: "Construit avec les autres.", eau: "Tire de l’eau au puits.", joie: "Fête la fin des travaux.",
};
export const T = { pieces: "pièces", seance: "J’ai fait une séance", gagne: (n) => `Ta séance rapporte ${n} pièces.`, construire: "Construire", fermer: "Fermer", reste: (n) => `Il t’en restera ${n}.`, manque: (n) => `Il te manque ${n} pièces. Une séance t’en donne.`, offert: "Offert", ouverture: ["Le village est en ruine.", "Chaque séance te donne des pièces pour le reconstruire."], passer: "Touche l’écran pour passer", son: "Couper le son", sonOui: "Remettre le son" };
