/* Fichier produit par tools/build-atlas-textes.mjs depuis mobile/src/i18n/messages/cairn.ts. Ne pas le modifier à la main. */
(function (root) {
  "use strict";
  const CAIRN = {
    titre: "Pierre après pierre",
    pierres: {
      un: "{n} pierre",
      plusieurs: "{n} pierres"
    },
    debut: "Le cairn commence ici",
    image: {
      un: "Un cairn de {n} pierre, au bord du sentier du hameau",
      plusieurs: "Un cairn de {n} pierres, au bord du sentier du hameau"
    },
    imageVide: "Le bord du sentier, là où le cairn se posera",
    jusquau: "Jusqu’au {jour}",
    fini: "Terminé le {jour}",
    regle: "Noter ta mesure pose une pierre, quel que soit le résultat.",
    geste: "{sport} : ta prochaine séance pose ta première pierre.",
    gesteNoter: "À noter : {champs}.",
    gesteTous: "Quel que soit le résultat, la pierre est la même.",
    autres: "Les autres lisent un mot, jamais ton chiffre sans ton accord.",
    pourToi: "Ce cairn est à toi, personne d’autre ne le voit.",
    finiPhrase: "Ce cairn reste plus bas dans la page quand un autre commence.",
    intro: "Pendant quatre semaines, chacun note une mesure de son sport. Chaque jour noté pose une pierre, quel que soit le résultat.",
    introCordee: "Avec {cordee}, chacun avance par rapport à soi.",
    introSeul: "Seul aussi, le cairn monte. Avec une Cordée, il monte à plusieurs.",
    commencer: "Commencer un cairn",
    recommencer: "Commencer un nouveau cairn",
    choisir: "Choisir ma mesure",
    rejoint: "Mesure choisie. Ta prochaine séance notée posera une pierre.",
    erreur: "Le cairn n’a pas répondu.",
    pasEncore: "Cette page n’est pas encore ouverte.",
    gens: "La mesure de chacun",
    etat: {
      notee: "Notée",
      egalee: "Égalée",
      amelioree: "Améliorée",
      choisie: "Choisie"
    },
    auRefuge: "Au refuge",
    partage: "Chiffre partagé avec toi : {valeur}",
    mesure: "{sport}, {mesure}",
    seance: "la séance",
    rangee: {
      detail: {
        un: "{n} pierre, jusqu’au {jour}",
        plusieurs: "{n} pierres, jusqu’au {jour}"
      },
      fini: {
        un: "{n} pierre, terminé",
        plusieurs: "{n} pierres, terminé"
      },
      rien: "Chacun son sport, chacun sa mesure, un seul cairn"
    },
    choix: {
      titre: "Ta mesure pour quatre semaines",
      phrase: "Prends ce que tu notes déjà. Aucun effort maximal n’est demandé.",
      sport: "Ton sport",
      mesures: "Ce que tu notes",
      seance: "Ma séance",
      seanceDetail: "Chaque jour d’entraînement pose sa pierre, sans chiffre.",
      garder: "Prendre cette mesure"
    },
    mienne: {
      titre: "Ta mesure",
      pour: "Ces chiffres restent pour toi.",
      montre: "Ton départ reste pour toi. Ta dernière mesure se lit chez les personnes choisies.",
      depart: "Ton départ : {valeur}, le milieu de trois séances",
      derniere: "Ta dernière mesure : {valeur}, {jour}",
      attend: {
        un: "Encore {n} séance comparable pour fixer ton départ. Elle pose sa pierre aussi.",
        plusieurs: "Encore {n} séances comparables pour fixer ton départ. Elles posent leur pierre aussi."
      },
      sansChiffre: "Ta séance suffit. Aucun chiffre n’est regardé.",
      partiel: "Ton journal n’est pas entier sur cet appareil. Ton départ se lira une fois en ligne.",
      noter: "À noter la prochaine fois : {champs}.",
      reseau: {
        un: "{n} séance attend le réseau. Sa pierre se posera ensuite.",
        plusieurs: "{n} séances attendent le réseau. Leurs pierres se poseront ensuite."
      },
      mots: "Les autres lisent un mot : notée, égalée ou améliorée. C’est le meilleur des quatre semaines."
    },
    montrer: {
      titre: "Montrer mon chiffre",
      phrase: "Personne par personne. Tu peux le retirer à tout moment.",
      personne: "Les personnes qui choisissent une mesure apparaîtront ici.",
      tous: "Le retirer à tout le monde",
      retire: "Ton chiffre n’est plus visible."
    },
    changer: {
      bouton: "Changer de mesure",
      phrase: "Ton départ et ton mot recommencent. Tes pierres restent."
    },
    quitter: {
      bouton: "Quitter ce cairn",
      titre: "Quitter ce cairn ?",
      phrase: "Tes pierres restent. Ta mesure et ton mot disparaissent de l’écran des autres.",
      oui: "Quitter",
      dit: "Tu as quitté le cairn. Tes pierres restent."
    },
    avant: {
      titre: "Les cairns d’avant",
      ligne: "Terminé en {mois}"
    },
    refus: {
      CAIRN_GONE: "Ce cairn vient de changer. Regarde où il en est.",
      CAIRN_PERSON_GONE: "Cette personne n’est plus dans ce cairn.",
      CAIRN_CLOSED: "Ce cairn est terminé.",
      CAIRN_INVALID: "Ce choix n’a pas été reconnu. Reprends-le."
    }
  };
  if (root.TITAN_TEXTES) root.TITAN_TEXTES.cairn = CAIRN;
  if (typeof module !== "undefined") module.exports = CAIRN;
})(typeof window === "undefined" ? globalThis : window);
