/* Les cycles d'animation à dessiner, du plus utile au moins utile. Une action n'en invente jamais un nouveau : elle en choisit un ou plusieurs, et change d'objet.
   repli : le cycle qui le remplace tant qu'il n'est pas dessiné. morceau : nécessaire au premier morceau jouable (F29).
   L'ordre suit le temps passé à l'écran sur une année (mesures.mjs), à deux exceptions : marcher d'abord, parce que rien ne le remplace,
   et courir dans le premier morceau, parce qu'il contient une attaque. tests/grand-jeu-vie.test.mjs le vérifie. */
export const CYCLES = {
  marcher: { nom: "Marcher", quoi: "Un pas complet, en boucle. Rien ne le remplace.", secondes: 1.2, morceau: true },
  asseoir: { nom: "Assis", quoi: "Assis, on respire, on tourne un peu la tête. Avec un bol, on mange.", secondes: 4, morceau: true },
  pencher: { nom: "Se pencher", quoi: "On se baisse, on ramasse ou on pose, on se relève.", secondes: 2.4, morceau: true },
  debout: { nom: "Debout", quoi: "Debout, on respire, on regarde au loin.", secondes: 4, morceau: true },
  mains: { nom: "Travailler des mains", quoi: "Debout, les deux mains devant soi : trier, pétrir, nouer, écrire, goûter.", secondes: 2, morceau: true },
  parler: { nom: "Parler", quoi: "Une main s’ouvre, la tête bouge. Sert aussi à montrer du doigt.", secondes: 3, morceau: true },
  frapper: { nom: "Frapper", quoi: "Un bras monte et retombe : marteau, hache, battoir.", secondes: 1.4, morceau: true },
  porter: { nom: "Porter en marchant", quoi: "Le pas, avec les deux bras pris.", secondes: 1.3, morceau: true },
  courir: { nom: "Courir", quoi: "Seulement quand la cloche sonne, et pour Sacha.", secondes: 0.8, repli: "marcher", morceau: true },
  manche: { nom: "Tenir un manche", quoi: "Bêche, balai, rame, pelle à pain : un aller et retour des deux bras.", secondes: 2, repli: "pencher" },
  tirer: { nom: "Tirer", quoi: "Deux mains sur une corde : le puits, la barque, le filet.", secondes: 2.2, repli: "pencher" },
  saluer: { nom: "Lever le bras", quoi: "Un bras en l’air : bonjour, lancer un galet, pendre une lanterne, sonner la cloche.", secondes: 1.6, repli: "parler" },
  dormir: { nom: "Allongé", quoi: "Couché, le ventre monte et descend. La nuit se passe dedans, on ne voit que les siestes.", secondes: 5, repli: "asseoir" },
  danser: { nom: "Danser", quoi: "Un pas de côté, un tour. Le soir de la veillée.", secondes: 2.4, repli: "parler" },
};
/** Le renard a ses trois cycles à lui. */
export const CYCLES_RENARD = {
  trotter: { nom: "Trotter", quoi: "Le pas du renard. Accéléré, il file.", secondes: 0.7 },
  assis: { nom: "Assis, il regarde", quoi: "La queue bat, une oreille tourne. Couché quand il dort.", secondes: 4 },
  fouiner: { nom: "Fouiner", quoi: "Le nez par terre, une patte gratte.", secondes: 2 },
};
/** Les objets tenus ou posés. Changer d'objet suffit à changer d'action. */
export const OBJETS = ["lettres", "pomme", "baton", "panier", "planche", "marteau", "echelle", "bol", "tasse", "marmite", "herbes", "fil", "couverture", "lanterne", "galet", "corde", "seau", "beche",
  "graines", "filet", "rame", "poisson", "miche", "pate", "cahier", "lunettes", "balai", "buche", "pierre", "manteau", "chaise"];
export const NIVEAUX = (n) => Object.keys(CYCLES).slice(0, n);
