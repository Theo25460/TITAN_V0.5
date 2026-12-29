// Toutes les phrases du village, au même endroit. Les prix viennent des règles (claude/grand-jeu-economie, regles.mjs) : ne pas les changer ici.
export const BATIMENTS = {
  puits: { nom: "Le puits", prix: 0, apporte: "Le village aura de l’eau. C’est offert.", image: "Le puits réparé", travaux: "Les habitants réparent le puits.", fini: "Le puits est réparé. Le village a de l’eau." },
  auberge: { nom: "L’auberge", prix: 130, apporte: "Un voyageur s’y arrête toutes les deux semaines et te propose une quête.", image: "L’auberge reconstruite", travaux: "Les habitants reconstruisent l’auberge.", fini: "L’auberge est ouverte. Un voyageur viendra bientôt." },
  tour: { nom: "La tour de guet", prix: 70, apporte: "Elle éclaire les ombres qui sortent du brouillard et les arrête.", image: "La tour de guet construite", travaux: "Les habitants construisent la tour de guet.", fini: "La tour est debout. Ruben arrive pour faire le guet." },
};
export const NOMS = { isaure: "Isaure", tomaz: "Tomaz", joren: "Joren", lison: "Lison", marthe: "Marthe", sacha: "Sacha", odile: "Odile", ruben: "Ruben", nine: "Nine" };
// ce que fait un habitant, dit simplement sous son nom
export const VIE = {
  raconte: "Raconte une histoire près du feu.", conterAttend: "Attend qu’on vienne l’écouter.", rondeVa: "Fait le tour du village.", ronde: "Regarde le lac.", becher: "Retourne la terre du potager.", pain: "Range le pain.", marche: "Va à sa prochaine tâche.", pause: "Se repose un instant.", parle: (p) => `Discute avec ${NOMS[p.avec]}.`, buche: "Fend du bois pour le feu.", charrette: "Répare la charrette.", bancEst: "Se réchauffe près du feu.", bancSud: "Se réchauffe près du feu.", ponton: "Pêche au bout du ponton.", pontonPris: "Met un poisson dans son panier.", puiser: "Prend de l’eau au lac.", arroserVa: "Porte de l’eau au potager.", arroser: "Arrose le potager.", potager: "Cueille les citrouilles.",
  route: "Arrive au village par la route.", auberge: "Se repose devant l’auberge.", riveVa: "Fait le tour du village.", rive: "Regarde le lac.", poutre: "Porte une poutre.", lanterne: "Nettoie la lanterne de la route.",
  balayer: "Balaie la place.", linge: "Étend le linge.", lingeOte: "Rentre le linge sec.", pommes: "Trie les pommes.", lac: "Regarde le lac.", porteSud: "Regarde qui arrive sur la route.", gerbeVa: "Porte de la paille.", gerbe: "Porte de la paille.", pierres: "Ramasse des pierres.", chantier: "Construit avec les autres.", eau: "Tire de l’eau au puits.", joie: "Fait la fête.", abriVa: "Court au refuge.", abri: "Sort du refuge.", sonne: "Sonne du cor.", rallume: "Rallume une lanterne.", guet: "Regarde le lac avec sa longue-vue.", fleurs: "Cueille des fleurs.", dalles: "Saute d’une dalle à l’autre.",
};
export const T = { pieces: "pièces", seance: "J’ai fait une séance", gagne: (n) => `Ta séance rapporte ${n} pièces.`, construire: "Construire", fermer: "Fermer", reste: (n) => `Il t’en restera ${n}.`, manque: (n) => `Il te manque ${n} pièces. Ta prochaine séance t’en donnera.`, manquePlein: (n) => `Il te manque ${n} pièces. La semaine prochaine t’en donnera.`, offert: "Offert", plein: ["Tu as gagné toutes tes pièces de la semaine.", "Le village continue de vivre."], essai: "Essai", semaine: "Passer à la semaine suivante", lundi: "Nouvelle semaine. Ta première séance rapporte 160 pièces.", ensuite: "Touche une autre ruine pour la reconstruire.", ouverture: ["Le village est en ruine.", "Chaque séance te donne des pièces pour le reconstruire."], inventee: (s, q) => `Séance inventée pour l’essai : ${s}, ${q}.`, passer: "Touche l’écran pour passer", son: "Couper le son", sonOui: "Remettre le son" };
// les nombres en toutes lettres, jusqu'à quarante, au féminin : on compte des ombres
const UN = ["zéro", "une", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"], DIX = { 2: "vingt", 3: "trente", 4: "quarante" };
export const compter = (n) => (n < 20 ? UN[n] : DIX[Math.floor(n / 10)] + (n % 10 === 1 ? " et une" : n % 10 ? "-" + UN[n % 10] : "")); const Grand = (t) => t[0].toUpperCase() + t.slice(1);
// la vague
export const VAGUE = {
  arrive: (n, tour, grande) => [`${Grand(compter(n))} ombres arrivent.${grande ? " Une grande ombre les mène." : ""}`, tour >= n ? "La tour les arrêtera toutes." : `La tour en arrêtera ${compter(tour)}.`],
  pieges: { clochettes: "Clochettes", lanternes: "Lanternes", braises: "Braises" }, retient: (n) => (n > 1 ? `Retient ${n} ombres` : "Retient 1 ombre"), pose: "En place", passer: "Passer",
  rien: ["Le brouillard est parti.", "Rien n’est abîmé."], lanternes: ["Le brouillard est parti.", "Les lanternes sont rallumées."],
};
// ce qui est abîmé, et la réparation
export const ABIME = {
  abime: { auberge: ["L’auberge est abîmée", "Une ombre a troué le toit. Personne n’est blessé."], tour: ["La tour est abîmée", "Une ombre a troué le toit. Personne n’est blessé."] }, label: { auberge: "L’auberge à réparer", tour: "La tour à réparer" },
  reparer: "Réparer", travaux: { auberge: "Les habitants réparent l’auberge.", tour: "Les habitants réparent la tour." }, fini: { auberge: "Le toit de l’auberge est réparé.", tour: "Le toit de la tour est réparé." },
  laisser: "Laisser faire les habitants", laisserDit: "Gratuit aujourd’hui. Fini après une semaine où tu bouges.", ensuite: (n) => `La remise à neuf coûtera ensuite ${n} pièces, quand tu voudras.`, laisse: ["Les habitants s’en occupent.", "Ce sera fini à la fin d’une semaine où tu bouges."], bord: { auberge: ["L’auberge est réparée", "Les habitants ont bouché le trou avec de la vieille paille."], tour: ["La tour est réparée", "Les habitants ont bouché le trou avec de vieilles planches."] }, neuf: "Remettre à neuf",
  fin: ["Le village est réparé.", "Les ombres reviendront la semaine prochaine."],
};
