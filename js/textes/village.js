/* Fichier produit par tools/build-atlas-textes.mjs depuis mobile/src/i18n/messages/village.ts. Ne pas le modifier à la main. */
(function (root) {
  "use strict";
  const VILLAGE = {
    titre: "Ton village",
    cadre: "Le village, vu de dessus",
    pieces: {
      un: "{n} pièce",
      plusieurs: "{n} pièces"
    },
    versListe: "Voir en liste",
    versJeu: "Voir le village",
    absent: "Le village n’a pas répondu.",
    place: "Cet appareil n’a plus de place pour ton village.",
    attend: {
      un: "{n} geste partira avec le réseau.",
      plusieurs: "{n} gestes partiront avec le réseau."
    },
    refuse: "Le village a changé ailleurs. Ton dernier geste est annulé. Tes pièces sont intactes.",
    seance: "Faire une séance",
    nom: {
      tour: "Tour de guet",
      remparts: "Rempart",
      auberge: "Auberge",
      forge: "Forge",
      ecurie: "Écurie",
      infirmerie: "Infirmerie",
      renard: "Tanière du renard",
      marche: "Marché",
      four: "Four",
      moulin: "Moulin",
      scene: "Petite scène",
      cloture: "Clôture"
    },
    sert: {
      tour: "Voit venir les Effacés",
      remparts: "Protège le village",
      auberge: "Un aventurier s’y arrête",
      forge: "Rend tes défenses plus fortes",
      ecurie: "Un habitant part en expédition",
      infirmerie: "Réparer coûte moins cher",
      renard: "Un renard s’y installe",
      marche: "Des styles y passent",
      four: "Le pain de Lison y cuit",
      moulin: "Il tourne avec le vent",
      scene: "On y chante le soir"
    },
    bati: {
      niveau: "Niveau {n}",
      etape: "Étape {n} sur {de}",
      fini: "Terminé",
      manque: {
        un: "Il manque {n} pièce",
        plusieurs: "Il manque {n} pièces"
      },
      bouger: "Une séance donne une étape",
      habitant: "Attend un nouvel habitant",
      apres: "Après : {nom}",
      niveaux: {
        un: "Encore {n} niveau ailleurs",
        plusieurs: "Encore {n} niveaux ailleurs"
      },
      finir: "Finir la réparation",
      pose: "{nom} : étape {n} sur {de} posée.",
      leve: "{nom} : niveau {n} terminé.",
      annuler: "Annuler",
      annule: "Étape reprise, pièces rendues."
    },
    geste: {
      batirBouton: {
        un: "Poser l’étape : {n} pièce",
        plusieurs: "Poser l’étape : {n} pièces"
      },
      choisir: "Que bâtir maintenant ?",
      choisirPhrase: {
        un: "Tu as {n} étape à poser.",
        plusieurs: "Tu as {n} étapes à poser."
      },
      choisirBouton: "Choisir",
      manque: "Bientôt : {nom}",
      manquePhrase: {
        un: "Il manque {n} pièce. Rien ne presse.",
        plusieurs: "Il manque {n} pièces. Rien ne presse."
      },
      seance: "Le village t’attend tel quel",
      seancePhrase: "Ta prochaine séance donne une étape à poser.",
      reprendre: "Le village est en pause",
      reprendrePhrase: "Rien ne s’abîme pendant ce temps.",
      reprendreBouton: "Reprendre",
      defendre: "Un Effacé est là",
      defendreGeant: "Un géant est là",
      defendrePhrase: "Choisis comment le repousser.",
      defendreBouton: "Défendre",
      reparer: "Le village est abîmé",
      reparerPhrase: "On répare avant de bâtir.",
      reparerBouton: "Réparer"
    },
    rang: {
      batiments: "Bâtiments",
      gens: "Habitants",
      gensNombre: {
        un: "{n} personne au village",
        plusieurs: "{n} personnes au village"
      },
      moment: "{nom} a quelque chose à te montrer",
      quete: "Un aventurier est de passage",
      quetePrise: "La quête de l’aventurier",
      queteFait: "{n} sur {de} jours où tu bouges",
      partir: "Lancer une expédition",
      partirDetail: {
        un: "Retour après {n} jour où tu bouges",
        plusieurs: "Retour après {n} jours où tu bouges"
      },
      dehors: "Une expédition est en route",
      approche: "Un Effacé approche",
      approcheGeant: "Un géant approche",
      arrive: "Arrivée : {jour}",
      autres: "Autres choix"
    },
    defense: {
      titre: "Ta défense",
      phrase: "Une seule est la bonne.",
      poses: {
        un: "Choisis {n} défense.",
        plusieurs: "Choisis {n} défenses."
      },
      indice: "La tour a vu quelque chose",
      lumiere: "La lumière",
      bruit: "Le bruit",
      eau: "L’eau",
      corde: "La corde",
      gagne: "Il est reparti. Rien n’est abîmé.",
      abime: "Il est reparti. À réparer : {choses}."
    },
    reparer: {
      titre: "Réparer",
      tout: "Tout réparer",
      laisser: "Laisser faire les habitants",
      ferme: {
        un: "Rien à payer. On bâtira après {n} semaine active.",
        plusieurs: "Rien à payer. On bâtira après {n} semaines actives."
      },
      ouvert: "Rien à payer.",
      plusTard: {
        un: "Remettre à neuf coûtera ensuite {n} pièce.",
        plusieurs: "Remettre à neuf coûtera ensuite {n} pièces."
      },
      fait: "C’est réparé.",
      laisse: "Les habitants s’en occupent."
    },
    quete: {
      phrase: {
        un: "Il demande {n} jour où tu bouges.",
        plusieurs: "Il demande {n} jours où tu bouges."
      },
      aide: "Aucune date limite. Tu peux aussi dire non.",
      oui: "Accepter",
      non: "Pas cette fois"
    },
    partir: {
      fait: "L’expédition est partie."
    },
    autres: {
      pause: "Mettre le village en pause",
      pauseDetail: "Aucun Effacé ne vient. Rien ne se perd.",
      pacte: "Signer le pacte",
      pacteDetail: "Un rempart plus faible, puis une page rare.",
      rompre: "Rompre le pacte",
      rompreDetail: "Le rempart redevient fort, sans la page."
    },
    malus: {
      arret: "{nom} : la réparation reste à finir.",
      rancune: "Le prochain Effacé frappera plus fort, une fois.",
      pacte: "Le pacte tient jusqu’au {jour}."
    },
    nouvelle: {
      arrivee: "{nom} s’installe au village.",
      gain: {
        un: "Tes séances ont rapporté {n} pièce.",
        plusieurs: "Tes séances ont rapporté {n} pièces."
      },
      reparees: "Les habitants ont réparé : {choses}."
    },
    non: {
      PIECES: "Il manque des pièces. Rien n’a bougé.",
      autre: "Ce n’est plus possible. Tes pièces sont intactes."
    }
  };
  if (root.TITAN_TEXTES) root.TITAN_TEXTES.village = VILLAGE;
  if (typeof module !== "undefined") module.exports = VILLAGE;
})(typeof window === "undefined" ? globalThis : window);
