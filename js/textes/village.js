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
      tour: "Voit venir les monstres",
      remparts: "Protège le village",
      auberge: "Un aventurier s’y arrête",
      forge: "Vend des pièges contre les monstres",
      ecurie: "Un habitant part en expédition",
      infirmerie: "Réparer coûte moins cher",
      renard: "Un renard s’y installe et rapporte des trouvailles",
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
        "1": "Sa lumière arrête 4 monstres.",
        "2": "Sa lumière arrête 12 monstres.",
        "3": "Sa lumière arrête 21 monstres."
      },
      remparts: {
        "1": "En bois. Il retient 3 monstres.",
        "2": "En pierre. Il retient 10 monstres.",
        "3": "Pierre et fer. Il retient 16 monstres."
      },
      auberge: {
        "1": "Un aventurier passe et propose une quête."
      },
      forge: {
        "1": "Thaïs vend des lanternes et des clochettes, 10 % plus fortes.",
        "2": "Elle vend aussi des braises. Tes pièges sont 20 % plus forts.",
        "3": "Tes pièges sont 30 % plus forts."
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
      marche: {
        "1": "Deux styles par semaine, en plus des couleurs.",
        "2": "Quatre styles par semaine, en plus des couleurs.",
        "3": "Huit styles par semaine, en plus des couleurs."
      },
      beau: "Plus grand, plus beau. Rien d’autre ne change."
    },
    bati: {
      niveau: "Niveau {n}",
      phase: {
        "1": "Les fondations",
        "2": "Les murs",
        "3": "Le toit"
      },
      etape: "{phase}, étape {n} sur {de}",
      fini: "Terminé",
      aConstruire: "À construire",
      debout: "Déjà debout, niveau {n}. Voici le niveau {vers}",
      vague: "Possible après la vague",
      apresReparer: "Possible après la réparation",
      trouvailles: "Voir les trouvailles",
      manque: {
        un: "Il manque {n} pièce",
        plusieurs: "Il manque {n} pièces"
      },
      bouger: "Possible après ta prochaine séance",
      habitant: "Possible quand un nouvel habitant arrivera",
      autres: "{n} autres bâtiments",
      autresDetail: "Avec les prochains habitants",
      apres: "Possible après : {nom}",
      niveaux: {
        un: "Possible quand le village aura {n} niveau de plus",
        plusieurs: "Possible quand le village aura {n} niveaux de plus"
      },
      finir: "Finir la réparation",
      pose: "{nom} : étape {n} sur {de} finie.",
      leve: "{nom} : niveau {n} terminé.",
      leur: "Les habitants construisent {le}.",
      annuler: "Annuler",
      annule: "C’est annulé. Tes pièces sont rendues.",
      fragile: "Après ça, une vague ordinaire passera. La tour ou le rempart l’arrêteraient."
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
        un: "Ton sport te donne {n} étape à construire.",
        plusieurs: "Ton sport te donne {n} étapes à construire."
      },
      choisirBouton: "Construire",
      manque: "Bientôt : {nom}",
      manquePhrase: {
        un: "Il manque {n} pièce. Rien ne presse.",
        plusieurs: "Il manque {n} pièces. Rien ne presse."
      },
      seance: "Le village t’attend",
      seancePhrase: "Tu pourras construire après ta prochaine séance.",
      reprendre: "Le village se repose",
      reprendrePhrase: "Rien ne se perd. Aucune pièce ne rentre.",
      reprendreBouton: "Reprendre",
      defendre: "Une vague de monstres est là",
      defendreGrande: "Le grand monstre est là",
      defendrePhrase: "Les habitants courent au refuge. La tour défend.",
      defendreBouton: "Défendre le village"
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
      rouvrir: "Rouvrir le village",
      rouvrirDetail: "Il s’est arrêté. Rien n’est perdu.",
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
      approche: "Une vague de monstres arrive {jour}",
      approcheGrande: "Le grand monstre arrive {jour}",
      arbre: "Arbre à souvenirs",
      arbreDetail: "Tes premières fois et tes records",
      boite: "Boîte aux lettres",
      boiteNeuf: {
        un: "{n} courrier à lire",
        plusieurs: "{n} courriers à lire"
      },
      boiteRien: "Rien de nouveau",
      taniere: "Trouvailles : {n} sur {sur}",
      taniereNeuve: "Nouvelle trouvaille : {nom}",
      autres: "Autres choix",
      autresPause: "Mettre en pause",
      autresPacte: "Pause ou pacte"
    },
    arbre: {
      titre: "Souvenirs",
      non: "L’arbre ne s’ouvre pas. Réessaie dans un moment."
    },
    courrier: {
      vide: "Pas encore de courrier.",
      non: "Le courrier n’arrive pas. Réessaie dans un moment.",
      neuf: "Nouveau",
      mot: "Un mot de {nom}",
      lettre: "Une lettre de {nom}",
      bilan: "Le mois raconté par {nom}",
      reponse: "Ta réponse : {texte}",
      tout: "Tout le courrier",
      anciens: "Plus anciens"
    },
    album: {
      titre: "Album",
      avant: "Page d’avant",
      apres: "Page d’après",
      seance: "Voir la séance de ce jour",
      plus: "Avec TITAN+, les grands jours de ton village ont leur page.",
      plusDetail: "Tu y retrouves ta séance de ce jour-là. Les habitants t’écrivent aussi des lettres.",
      voirPlus: "Voir TITAN+"
    },
    vague: {
      titre: "La vague",
      nombre: {
        un: "{n} monstre sortira du brouillard.",
        plusieurs: "{n} monstres sortiront du brouillard."
      },
      suffit: "La tour et le rempart suffiront.",
      suffitPieges: "La tour et tes pièges suffiront.",
      trop: "Trop forte pour le village.",
      choses: {
        un: "Trop forte : {n} chose sera à réparer.",
        plusieurs: "Trop forte : {n} choses seront à réparer."
      },
      tout: "Trop forte : tout le village sera à réparer.",
      cout: {
        un: "Réparer coûtera {n} pièce.",
        plusieurs: "Réparer coûtera {n} pièces."
      },
      complet: "Trois pièges au plus par vague.",
      plus: {
        un: "Arrête {n} monstre de plus",
        plusieurs: "Arrête {n} monstres de plus"
      },
      sauve: {
        un: "{n} réparation de moins",
        plusieurs: "{n} réparations de moins"
      },
      avec: "Utile avec un autre piège",
      plusieurs: "Un seul ne suffit pas",
      peu: "Ne suffit pas",
      forge: "Avec la forge au niveau {count}",
      thais: "Thaïs vendra des pièges quand sa forge sera debout.",
      lanternes: {
        un: "un piège à lanternes",
        plusieurs: "{nb} pièges à lanternes"
      },
      clochettes: {
        un: "un piège à clochettes",
        plusieurs: "{nb} pièges à clochettes"
      },
      braises: {
        un: "un piège à braises",
        plusieurs: "{nb} pièges à braises"
      },
      et: "{debut} et {fin}",
      parer: {
        un: "Pour que rien ne passe : {pieges}, {n} pièce.",
        plusieurs: "Pour que rien ne passe : {pieges}, {n} pièces."
      },
      parerEncore: {
        un: "Pour que rien ne passe : encore {pieges}, {n} pièce.",
        plusieurs: "Pour que rien ne passe : encore {pieges}, {n} pièces."
      },
      sauver: {
        un: "Avec {pieges}, {reste} : {n} pièce.",
        plusieurs: "Avec {pieges}, {reste} : {n} pièces."
      },
      sauverEncore: {
        un: "Avec encore {pieges}, {reste} : {n} pièce.",
        plusieurs: "Avec encore {pieges}, {reste} : {n} pièces."
      },
      reste: {
        un: "un seul bâtiment sera abîmé",
        plusieurs: "seulement {nb} bâtiments seront abîmés"
      },
      acheter: {
        un: "Acheter ce piège",
        plusieurs: "Acheter les {nb} pièges"
      },
      pare: "C’est posé. Rien ne passera.",
      pareReste: {
        un: "C’est posé. Un seul bâtiment sera abîmé.",
        plusieurs: "C’est posé. {n} bâtiments seront abîmés."
      },
      pose: "{nom}, c’est posé.",
      reprendre: "Reprendre : {nom}",
      rendu: "Tes pièces sont rendues.",
      gagne: "Les monstres sont repartis. Rien n’est abîmé.",
      gagnePieces: {
        un: "Les monstres sont repartis. {n} pièce pour le village.",
        plusieurs: "Les monstres sont repartis. {n} pièces pour le village."
      },
      abime: "Les monstres sont repartis. À réparer : {choses}.",
      abimes: {
        un: "Les monstres sont repartis. {n} chose est à réparer.",
        plusieurs: "Les monstres sont repartis. {n} choses sont à réparer."
      },
      fuite: {
        un: "Les monstres ont fui dans la forêt. {n} chose est à réparer.",
        plusieurs: "Les monstres ont fui dans la forêt. {n} choses sont à réparer."
      }
    },
    nombre: {
      "2": "deux",
      "3": "trois",
      "4": "quatre",
      "5": "cinq",
      "6": "six",
      "7": "sept",
      "8": "huit",
      "9": "neuf",
      "10": "dix",
      "11": "onze"
    },
    piege: {
      lanternes: "Des lanternes",
      clochettes: "Des clochettes",
      braises: "Des braises"
    },
    reparer: {
      titre: "Réparer",
      dabord: "Une étape d’abord ?",
      dabordDetail: "Les habitants réparent gratuitement pendant ce temps.",
      tout: "Tout réparer",
      peux: "Réparer ce que je peux",
      sur: "{n} sur {de}, le plus utile d’abord",
      nombre: {
        un: "{n} chose à réparer",
        plusieurs: "{n} choses à réparer"
      },
      garde: {
        un: "On garde {n} pièce pour ton prochain chantier.",
        plusieurs: "On garde {n} pièces pour ton prochain chantier."
      },
      laisser: "Laisser faire les habitants",
      ouvert: {
        un: "C’est gratuit. Une réparation par semaine où tu bouges.",
        plusieurs: "C’est gratuit. {n} réparations la prochaine semaine où tu bouges."
      },
      plusTard: {
        un: "Avant le niveau suivant, il restera {n} pièce à payer.",
        plusieurs: "Avant le niveau suivant, il restera {n} pièces à payer."
      },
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
      pauseDetail: "Ni monstre ni pièce, pendant cinq jours au moins. Tes pièces se dépensent toujours.",
      pacte: "Signer le pacte",
      pacteDetail: "Pendant 3 semaines, un niveau de rempart en moins. Si des monstres viennent, tu gagnes une page rare.",
      rompre: "Rompre le pacte",
      rompreDetail: "Ton rempart protège à nouveau. Tu n’auras pas la page rare."
    },
    repos: {
      pose: "Le village se repose avec toi.",
      rien: "Le village reprend. Rien n’a changé.",
      fini: "Le village reprend.",
      pieces: "Tes pièces reviennent {jour}.",
      vague: "Aucun monstre avant {jour}.",
      la: "Les monstres attendaient. Ils sont là."
    },
    malus: {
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
