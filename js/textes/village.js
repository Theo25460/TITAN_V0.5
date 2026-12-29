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
      tour: "Voit venir les bêtes grises",
      remparts: "Protège le village",
      auberge: "Un aventurier s’y arrête",
      forge: "Rend tes défenses plus fortes",
      ecurie: "Un habitant part en expédition",
      infirmerie: "Réparer coûte moins cher",
      renard: "Un renard s’y installe",
      marche: "De nouveaux styles y arrivent",
      four: "Le pain de Lison y cuit",
      moulin: "Il tourne avec le vent",
      scene: "On y chante le soir"
    },
    le: {
      tour: "la tour",
      remparts: "le rempart",
      auberge: "l’auberge",
      forge: "la forge",
      ecurie: "l’écurie",
      infirmerie: "l’infirmerie",
      renard: "la tanière",
      marche: "le marché",
      four: "le four",
      moulin: "le moulin",
      scene: "la petite scène"
    },
    effet: {
      tour: {
        "1": "Elle laisse deux défenses possibles sur quatre.",
        "2": "Elle montre la bonne défense, sauf contre un géant.",
        "3": "Elle montre toujours la bonne défense, quatre jours avant."
      },
      remparts: {
        "1": "Les coups abîment moins le village.",
        "2": "Un mur de pierre. Il résiste encore mieux.",
        "3": "Pierre et fer. C’est le plus solide."
      },
      auberge: {
        "1": "Un aventurier passe et propose une quête."
      },
      forge: {
        "1": "Une bonne défense arrête plus de dégâts.",
        "2": "Tu choisis deux défenses au lieu d’une.",
        "3": "Une bonne défense arrête encore plus de dégâts."
      },
      ecurie: {
        "1": "Un habitant peut partir en expédition.",
        "3": "Deux habitants peuvent partir en même temps."
      },
      infirmerie: {
        "1": "Réparer coûte 20 % de moins.",
        "2": "Réparer coûte 35 % de moins.",
        "3": "Réparer coûte 50 % de moins."
      },
      renard: {
        "1": "Touche le renard, il fait un tour.",
        "2": "Il montre où se cache la petite chose du jour.",
        "3": "Il fait un tour avec un habitant."
      },
      marche: {
        "1": "Deux styles par semaine, en plus des couleurs.",
        "2": "Quatre styles par semaine, en plus des couleurs.",
        "3": "Huit styles par semaine, en plus des couleurs."
      },
      beau: "Plus grand, plus beau. Rien d’autre ne change."
    },
    bati: {
      niveau: "Niveau {n}",
      etape: "Étape {n} sur {de}",
      fini: "Terminé",
      manque: {
        un: "Il manque {n} pièce",
        plusieurs: "Il manque {n} pièces"
      },
      bouger: "Possible après ta prochaine séance",
      habitant: "Possible quand un nouvel habitant arrivera",
      apres: "Possible après : {nom}",
      niveaux: {
        un: "Possible quand le village aura {n} niveau de plus",
        plusieurs: "Possible quand le village aura {n} niveaux de plus"
      },
      finir: "Finir la réparation",
      pose: "{nom} : étape {n} sur {de} finie.",
      leve: "{nom} : niveau {n} terminé.",
      annuler: "Annuler",
      annule: "C’est annulé. Tes pièces sont rendues."
    },
    geste: {
      construire: {
        un: "Construire {le} : {n} pièce",
        plusieurs: "Construire {le} : {n} pièces"
      },
      continuer: {
        un: "Continuer {le} : {n} pièce",
        plusieurs: "Continuer {le} : {n} pièces"
      },
      payer: {
        un: "Payer {n} pièce",
        plusieurs: "Payer {n} pièces"
      },
      restera: {
        un: "Il te restera {n} pièce.",
        plusieurs: "Il te restera {n} pièces."
      },
      choisir: "Que construire ?",
      choisirPhrase: {
        un: "Tu peux construire aujourd’hui.",
        plusieurs: "Tu peux construire {n} fois."
      },
      choisirBouton: "Choisir",
      manque: "Bientôt : {nom}",
      manquePhrase: {
        un: "Il manque {n} pièce. Rien ne presse.",
        plusieurs: "Il manque {n} pièces. Rien ne presse."
      },
      seance: "Le village t’attend",
      seancePhrase: "Tu pourras construire après ta prochaine séance.",
      reprendre: "Le village est en pause",
      reprendrePhrase: "Rien ne s’abîme pendant ce temps.",
      reprendreBouton: "Reprendre",
      defendre: "Une bête grise est là",
      defendreGeant: "Une bête géante est là",
      defendrePhrase: "Choisis comment la repousser.",
      defendreBouton: "Défendre",
      reparer: "Le village est abîmé",
      reparerPhrase: "On répare avant de construire.",
      reparerBouton: "Réparer"
    },
    rang: {
      batiments: "Bâtiments",
      batimentsDetail: "Construits : {n} sur {de}",
      gens: "Habitants",
      gensNombre: {
        un: "{n} personne au village",
        plusieurs: "{n} personnes au village"
      },
      moment: "{nom} a quelque chose à te montrer",
      quete: "Un aventurier est de passage",
      quetePrise: "La quête de l’aventurier",
      queteFait: "Déjà {n} sur {de}",
      partir: "Lancer une expédition",
      partirDetail: {
        un: "Ils rentrent quand tu as bougé {n} jour.",
        plusieurs: "Ils rentrent quand tu as bougé {n} jours."
      },
      dehors: "Une expédition est en route",
      dehorsDetail: {
        un: "Encore {n} jour à bouger, et ils rentrent.",
        plusieurs: "Encore {n} jours à bouger, et ils rentrent."
      },
      approche: "Une bête grise arrive {jour}",
      approcheGeant: "Une bête géante arrive {jour}",
      approcheTour: "Ta tour de guet aide à la repousser.",
      approcheSans: "Tu choisiras comment la repousser.",
      autres: "Autres choix",
      autresPause: "Mettre en pause",
      autresPacte: "Pause ou pacte"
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
      gagne: "Elle est repartie. Rien n’est abîmé.",
      abime: "Elle est repartie. À réparer : {choses}."
    },
    reparer: {
      titre: "Réparer",
      tout: "Tout réparer",
      laisser: "Laisser faire les habitants",
      ferme: {
        un: "C’est gratuit. En échange, pas de construction jusqu’à la prochaine semaine où tu bouges.",
        plusieurs: "C’est gratuit. En échange, pas de construction avant {n} semaines où tu bouges."
      },
      ouvert: "C’est gratuit. Ils s’en occupent petit à petit.",
      fait: "C’est réparé.",
      laisse: "Les habitants s’en occupent."
    },
    quete: {
      phrase: {
        un: "Bouge {n} jour, à ton rythme.",
        plusieurs: "Bouge {n} jours, à ton rythme."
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
      pauseDetail: "Aucune bête ne vient. Rien ne se perd.",
      pacte: "Signer le pacte",
      pacteDetail: "Pendant 3 semaines, ton rempart protège moins. Si une bête vient, tu gagnes une page rare.",
      rompre: "Rompre le pacte",
      rompreDetail: "Ton rempart protège à nouveau. Tu n’auras pas la page rare."
    },
    malus: {
      arret: "{nom} : la réparation reste à finir.",
      rancune: "La prochaine bête frappera plus fort, une fois.",
      pacte: "Le pacte tient jusqu’au {jour}."
    },
    nouvelle: {
      arrivee: "{nom} s’installe au village.",
      vie: "{nom} : {texte}",
      auVillage: "Au village",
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
