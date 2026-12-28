/* Fichier produit par tools/build-atlas-textes.mjs depuis mobile/src/i18n/messages/hameau.ts. Ne pas le modifier à la main. */
(function (root) {
  "use strict";
  const HAMEAU = {
    titre: "Ton hameau",
    sansNom: "Le hameau",
    retour: "Aventure",
    image: "{nom}. {etat} {lumiere}",
    reste: {
      un: "Encore {n} jour actif avant : {suite}",
      plusieurs: "Encore {n} jours actifs avant : {suite}"
    },
    ouvrage: "Un ouvrage bâti dans l’Atlas l’avance aussi.",
    complet: "Le village est au complet. Il continue de vivre.",
    incomplet: "Ton journal arrive encore. Le village t’attend tel quel.",
    attente: {
      encore: "Ton journal arrive encore.",
      horsLigne: "Hors ligne. Ton journal n’est pas encore sur cet appareil.",
      panne: "Ton journal n’a pas pu être lu.",
      calme: "Le village t’attend tel quel."
    },
    panne: "Les images du hameau n’ont pas pu être chargées.",
    etat: {
      ruine: "Quatre murs, du lierre et un premier feu.",
      toit: "Une maison a retrouvé son toit.",
      puits: "Le puits donne de l’eau, le sentier est dégagé.",
      atelier: "L’atelier a ouvert ses portes.",
      jardin: "Le jardin pousse derrière sa barrière.",
      ponton: "Une barque attend au ponton.",
      four: "Le four à pain chauffe, une troisième maison est habitée.",
      maison: "La grande maison est debout, le linge sèche.",
      tour: "Un feu brûle en haut de la tour.",
      fete: "Le village est en fête."
    },
    suite: {
      toit: "un premier toit",
      puits: "le puits",
      atelier: "l’atelier",
      jardin: "le jardin",
      ponton: "le ponton",
      four: "le four à pain",
      maison: "la grande maison",
      tour: "la tour",
      fete: "la fête du village"
    },
    saison: {
      hiver: "l’hiver",
      printemps: "au printemps",
      ete: "l’été",
      automne: "en automne"
    },
    moment: {
      matin: "Le matin, {saison}.",
      jour: "En journée, {saison}.",
      soir: "Le soir, {saison}.",
      nuit: "La nuit, {saison}."
    },
    bouge: {
      titre: "Au hameau",
      stade: "Nouveau : {suite}.",
      habitant: "{nom} vient de s’installer.",
      voir: "Voir le hameau"
    },
    continuer: "Continuer",
    geste: {
      oiseaux: "Des oiseaux se sont posés sur le vieux mur.",
      braise: "Quelqu’un a ranimé le feu.",
      fenetre: "Une fenêtre s’est allumée.",
      fumee: "La cheminée fume de nouveau.",
      seau: "Un seau plein attend près du puits.",
      copeaux: "Il y a des copeaux frais devant l’atelier.",
      panier: "Un panier de légumes est posé sur la barrière.",
      barque: "Une barque est partie sur le lac.",
      pain: "Ça sent le pain chaud.",
      linge: "Le linge claque au vent.",
      feu: "Le feu de la tour brûle plus haut.",
      lanternes: "On a accroché d’autres lanternes."
    },
    gens: {
      titre: "Les habitants",
      vide: "Personne encore. Le premier toit fera venir du monde.",
      parler: "Parler à {nom}",
      autre: "Une autre fois"
    },
    arranger: {
      ouvrir: "Arranger le village",
      aide: "Choisis une place, puis ce que tu veux y mettre.",
      rien: "Rien",
      nom: "Le nom de ton village",
      nomAide: "Toi seul le vois.",
      appareil: "Gardé sur cet appareil.",
      compte: "Gardé avec ton compte.",
      plein: "Il n’y a plus de place sur cet appareil. Rien n’a été changé."
    },
    place: {
      source: "Près du puits",
      seuil: "Devant la maison",
      chemin: "Au bord du chemin",
      rive: "Au pied du jardin"
    },
    decor: {
      banc: "Un banc",
      cairn: "Un cairn",
      fleurs: "Des fleurs en pot",
      lanterne: "Une lanterne",
      charrette: "Une charrette",
      ruche: "Une ruche"
    },
    habitant: {
      odile: {
        nom: "Odile",
        role: "La messagère. Elle marche entre les hameaux.",
        arrivee: "On m’a dit que quelqu’un rallumait les feux. J’ai marché deux jours pour voir.",
        sienne: "J’ai reconnu ton pas sur le chemin. Assieds-toi, il reste des pommes.",
        seance: "Tes joues sont rouges. Raconte-moi en marchant.",
        retour: "Te voilà. Le sentier est resté ouvert, et ta porte aussi.",
        calme: "Une lettre pour la halte, une autre pour le refuge. Le lac est lisse ce matin.",
        scene: "Je pars vers la halte. Tu m’accompagnes jusqu’au pont ?",
        choix: "Jusqu’au pont",
        suite: "Vous marchez sans parler. Au pont, elle te laisse sa plus belle pomme."
      },
      tomaz: {
        nom: "Tomaz",
        role: "Le charpentier. Il parle peu et regarde les toits.",
        arrivee: "Ta charpente tient par habitude. Laisse-moi le mur du fond.",
        sienne: "Tu as posé ton sac doucement. C’est que tes bras ont travaillé.",
        seance: "J’ai fini la poutre pendant que tu étais dehors. Chacun son ouvrage.",
        retour: "J’ai gardé ta place à l’établi. Tes outils sont là.",
        calme: "Ce toit passera l’hiver. Le suivant aussi.",
        scene: "Tiens l’autre bout, tu veux ? Elle est plus longue que lourde.",
        choix: "Tenir la poutre",
        suite: "Il grave une petite marque sous la poutre. C’est la tienne."
      },
      perrine: {
        nom: "Perrine",
        role: "L’herboriste. Elle connaît les plantes et prend son temps.",
        arrivee: "Je cherchais un banc au soleil. Le tien fera l’affaire.",
        sienne: "Le tilleul s’étire aussi, tous les matins. Il se porte bien.",
        seance: "Bois quelque chose de chaud. Le reste du jour peut attendre.",
        retour: "La menthe a repoussé toute seule. Viens, l’eau est chaude.",
        calme: "Si tu te tais, on entend les abeilles jusqu’ici.",
        scene: "Sens ces deux feuilles. Laquelle garde-t-on pour l’hiver ?",
        choix: "Sentir les feuilles",
        suite: "Elle range l’autre dans ta poche. « Pour les jours de pluie. »"
      },
      ilde: {
        nom: "Ilde",
        role: "La tisserande. Elle recommence jusqu’à ce que ce soit juste.",
        arrivee: "Il me faut de la lumière et une table droite. Tu as les deux.",
        sienne: "Le même geste, encore et encore. Un jour, la main sait.",
        seance: "Tu rentres avec de l’air frais plein les manches.",
        retour: "Ton fil est resté sur le métier. On reprend au même point.",
        calme: "J’ai défait un rang ce matin. Il était presque bon.",
        scene: "Choisis un fil pour la bordure. Ne réfléchis pas.",
        choix: "Choisir un fil",
        suite: "Elle le passe dans la trame. Toute la couverture change de ton."
      },
      sacha: {
        nom: "Sacha",
        role: "Toujours un jeu à lancer ou une lanterne à pendre.",
        arrivee: "Une place, un lac, des voisins. Il ne manque qu’un jeu.",
        sienne: "Toi, tu as joué. Ça se voit à ta façon de marcher.",
        seance: "J’ai pendu une lanterne de travers. C’est fait exprès.",
        retour: "Te revoilà ! Il nous fallait quelqu’un pour compter les points.",
        calme: "Le vent tombe vers le soir. Ce sera bien pour les lanternes.",
        scene: "On lance des galets ? Le plus beau rond gagne.",
        choix: "Lancer un galet",
        suite: "Le tien fait un très beau rond. Sacha réclame la revanche."
      },
      joren: {
        nom: "Joren",
        role: "Il porte l’eau, et les nouvelles avec.",
        arrivee: "Un puits qui marche, ça se sait de loin. J’ai apporté mes seaux.",
        seance: "Bois d’abord. Tu me raconteras après.",
        retour: "L’eau est claire aujourd’hui. Prends la première gorgée.",
        calme: "Un seau dans chaque main, on marche droit.",
        scene: "Porte celui-ci jusqu’à la maison. Doucement, il est plein.",
        choix: "Porter le seau",
        suite: "Presque rien n’a débordé. Il hoche la tête, et chez lui c’est beaucoup."
      },
      marthe: {
        nom: "Marthe",
        role: "La jardinière. Elle est debout avant le soleil.",
        arrivee: "La terre est bonne, ici. Personne ne lui avait rien demandé.",
        seance: "Tu as de la boue aux chevilles, comme moi. Assieds-toi sur la barrière.",
        retour: "J’ai mis des graines de côté pour toi. On sèmera ensemble.",
        calme: "Il faut attendre que ça pousse. C’est la partie que je préfère.",
        scene: "Tiens-moi ce piquet. Le sol est dur par ici.",
        choix: "Tenir le piquet",
        suite: "Il est bien droit. Un rouge-gorge l’essaie aussitôt."
      },
      gil: {
        nom: "Gil",
        role: "Le pêcheur. Il connaît le lac à son bruit.",
        arrivee: "Un lac sans barque, ça ne va pas. J’ai apporté la mienne.",
        seance: "Tu souffles comme après une traversée. Appuie-toi contre la coque.",
        retour: "J’ai laissé la barque amarrée pour toi. La rame est dessous.",
        calme: "Écoute, l’eau a changé de voix. Il fera beau.",
        scene: "Monte, on va au milieu. Il n’y a rien, c’est pour ça.",
        choix: "Monter dans la barque",
        suite: "Au milieu, on entend tout le village. Il rentre sans un bruit."
      },
      lison: {
        nom: "Lison",
        role: "La boulangère. On la trouve à l’odeur du pain.",
        arrivee: "Un four froid, ça me rend triste. Donne-moi du bois.",
        seance: "Tu tombes bien, il sort du four. Prends le bout.",
        retour: "J’ai gardé une miche au chaud. Elle était pour toi.",
        calme: "La pâte lève. On ne la brusque pas.",
        scene: "Ferme les yeux et goûte. Noix ou seigle ?",
        choix: "Goûter",
        suite: "C’était les deux. Elle rit et t’en coupe un autre morceau."
      },
      anselme: {
        nom: "Anselme",
        role: "Le plus âgé. Il écrit ce que le village oublierait.",
        arrivee: "On m’a parlé de vieux papiers. Mes yeux peuvent encore servir.",
        seance: "J’ai noté ton passage dans le cahier. Rien de plus, c’est assez.",
        retour: "J’ai laissé ta page ouverte. L’encre est fraîche.",
        calme: "Un tailleur de pierre a vécu ici. Son nom est sous le banc.",
        scene: "Il reste une ligne en bas de la page. Que faut-il retenir ?",
        choix: "Dicter une ligne",
        suite: "Il écrit, souffle sur l’encre et ferme le cahier."
      }
    }
  };
  if (root.TITAN_TEXTES) root.TITAN_TEXTES.hameau = HAMEAU;
  if (typeof module !== "undefined") module.exports = HAMEAU;
})(typeof window === "undefined" ? globalThis : window);
