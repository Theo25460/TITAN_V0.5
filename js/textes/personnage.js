/* Fichier produit par tools/build-atlas-textes.mjs depuis mobile/src/i18n/messages/personnage.ts. Ne pas le modifier à la main. */
(function (root) {
  "use strict";
  const PERSONNAGE = {
    titre: "Ton personnage",
    jours: {
      un: "{n} jour actif",
      plusieurs: "{n} jours actifs"
    },
    reste: {
      un: "Encore {n} jour actif",
      plusieurs: "Encore {n} jours actifs"
    },
    suivante: "Prochaine pièce : {piece}",
    toutes: "Tu portes toutes les pièces.",
    gagnee: "Nouvelle pièce : {piece}",
    nouvelObjet: "Nouvel objet : {objet}",
    rapproche: "Ce jour actif compte.",
    dejaCompte: "Ce jour était déjà compté.",
    attente: "Ton jour actif compte dès que la séance est confirmée.",
    incomplet: "Ton journal arrive encore : le nombre de jours s’affichera ensuite.",
    vide: "Un premier jour actif lui donne son chaperon.",
    portrait: "Ton personnage, de dos. Il porte : {pieces}.",
    portraitNu: "Ton personnage, de dos, prêt à partir.",
    silhouette: "Silhouette de la prochaine pièce : {piece}",
    continuer: "Continuer",
    voir: "Voir ton personnage",
    comparer: "Avant / maintenant",
    avant: "Avant",
    maintenant: "Maintenant",
    premierJour: "Premier jour",
    ilYA: {
      un: "Il y a {n} mois",
      plusieurs: "Il y a {n} mois"
    },
    quand: "Comparer avec",
    pieces: "Ses pièces",
    portee: "Portée",
    objets: "Ses objets",
    apparence: "Son apparence",
    apparenceAtlas: "Sa cape et son aide se choisissent dans l’Aventure.",
    cape: "Couleur de la cape",
    aide: "Aide à la marche",
    partager: "Partager son image",
    imageTitre: "Mon personnage a grandi",
    imageNom: "titan-personnage",
    regle: "Une pièce gagnée reste. Une pause ne retire rien.",
    nouveau: "Ton personnage a une nouvelle pièce",
    piece: {
      chaperon: "un chaperon",
      bottes: "des bottes",
      sacoche: "une sacoche",
      sac: "un sac à dos",
      couverture: "une couverture",
      corde: "une corde",
      cape: "une longue cape",
      lanterne: "une lanterne",
      piolet: "un piolet",
      galon: "un ourlet tissé",
      hotte: "une hotte de bois",
      fanion: "un fanion",
      col: "un col de laine",
      raquettes: "des raquettes",
      fanal: "un grand fanal",
      guirlande: "une guirlande",
      etoile: "une étoile brodée"
    },
    objet: {
      endurance: "une gourde, pour l’endurance",
      force: "une pierre, pour la force",
      technique: "un sac de craie, pour la technique",
      jeu: "un ballon, pour le jeu",
      mobilite: "une natte, pour la mobilité"
    },
    aides: {
      aucune: "Aucune",
      baton: "Bâton",
      bequilles: "Béquilles",
      fauteuil: "Fauteuil",
      lame: "Lame"
    },
    capes: {
      sarcelle: "Sarcelle",
      garance: "Garance",
      ocre: "Ocre",
      mousse: "Mousse"
    }
  };
  if (root.TITAN_TEXTES) root.TITAN_TEXTES.personnage = PERSONNAGE;
  if (typeof module !== "undefined") module.exports = PERSONNAGE;
})(typeof window === "undefined" ? globalThis : window);
