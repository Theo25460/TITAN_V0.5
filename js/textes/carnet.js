/* TITAN · Les mots du Carnet scellé dans les Réglages (mission F21) : l'enregistrer, le réimporter. Ce fichier se charge avec js/app/carnet.js.
   Exactitude : le sceau dit d'où vient le fichier et qu'il n'a pas changé ; jamais que la séance a eu lieu. Le sceau se vérifie sur l'appareil. */
(function (root) {
  "use strict";
  const CARNET = {
    titre: "Mon carnet",
    intro: "Tes séances dans un fichier à toi. Il se lit même sans TITAN.",
    dedans: "Ce qu’il contient",
    contient: [
      "Tes séances, avec leurs exercices et leurs corrections.",
      "Tes notes, telles que tu les as écrites.",
      "Ton nom affiché, ton niveau et ton aventure.",
    ],
    absents: "Il ne contient aucun tracé GPS. Il ne dit rien de tes amis, ton coach ou tes messages.",
    relire: "Une note peut nommer un lieu ou une personne. Relis tes notes avant de partager ton carnet.",
    sante: "Avec mes mesures de santé",
    santeDetail: "Fréquence cardiaque et douleurs",
    sceau: "Le sceau",
    prouve: "TITAN scelle ton carnet. Le sceau prouve qu’il vient de TITAN et n’a pas changé. Il ne prouve pas qu’une séance a eu lieu.",
    sansSceau: {
      cle: "TITAN ne scelle pas encore les carnets. Le tien se lira normalement, sans sceau.",
      horsLigne: "Sans connexion, ton carnet ne sera pas scellé. Il se lira normalement.",
      invite: "Sans compte, ton carnet ne sera pas scellé. Il se lira normalement.",
    },
    appareil: "Il contiendra seulement les séances gardées sur cet appareil.",
    enregistrer: "Enregistrer mon carnet",
    enCours: "Préparation du carnet…",
    fait: { scelle: "Carnet enregistré et scellé", libre: "Carnet enregistré, sans sceau" },
    faitDetail: { un: "{n} séance", plusieurs: "{n} séances" },
    faitAppareil: "Il contient seulement les séances de cet appareil.",
    refus: {
      sceau: "TITAN n’a pas pu sceller ton carnet. Réessaie, ou enregistre-le sans sceau.",
      gros: "Ton carnet est trop gros pour être scellé. Tu peux l’enregistrer sans sceau.",
      panne: "Ton carnet n’a pas pu être préparé. Réessaie.",
    },
    sans: "Enregistrer sans sceau",
    encore: "Réessayer",
    lire: "Lire un carnet",
    lireDetail: "Sans compte, sur cet appareil",
    garder: "Garder la page de lecture",
    garderDetail: "Un fichier qui s’ouvre même en avion",

    import: {
      etat: {
        scelle: "Carnet intact, scellé le {le}.",
        libre: "Carnet non scellé.",
        cle_inconnue: "Sceau non reconnu par cette version de TITAN.",
        cle_retiree: "Sceau qui n’est plus garanti.",
      },
      avant: {
        reviennent: { un: "{nb} séance va revenir.", plusieurs: "{nb} séances vont revenir." },
        aucune: "Aucune séance ne revient aujourd’hui.",
        la: { un: "{nb} est déjà dans ton journal.", plusieurs: "{nb} sont déjà dans ton journal." },
      },
      apres: {
        reviennent: { un: "{nb} séance est revenue.", plusieurs: "{nb} séances sont revenues." },
        aucune: "Aucune séance n’est revenue.",
        la: { un: "{nb} y était déjà.", plusieurs: "{nb} y étaient déjà." },
      },
      attend: { un: "{nb} attend le {le}.", plusieurs: "{nb} attendent le {le}." },
      attendEncore: { un: "{nb} attend encore.", plusieurs: "{nb} attendent encore." },
      reste: { un: "{nb} reste de côté.", plusieurs: "{nb} restent de côté." },
      gain: "Ces séances reviennent sans XP, sans crédit et sans rang.",
      attendPourquoi: "Les séances de moins de 30 jours attendent. Ce délai garde les classements justes. Rouvre ce fichier à cette date.",
      attendPret: "Leur délai est passé. Rouvre ce fichier pour les reprendre.",
      reprendre: { un: "Reprendre {nb} séance", plusieurs: "Reprendre {nb} séances" },
      avance: { un: "{nb} séance sur {total}", plusieurs: "{nb} séances sur {total}" },
      journal: "Voir mon journal",
      detail: "Voir le détail",
      groupes: { reviennent: "Vont revenir", la: "Déjà dans ton journal", attendent: "En attente", reste: "De côté" },
      sorts: { added: "Revenue", linked: "Déjà dans ton journal", duplicate: "Déjà dans ton journal", recent: "En attente", skipped: "De côté" },
      filtres: { toutes: "Toutes", added: "Revenues", linked: "Associées", duplicate: "Déjà là", skipped: "En attente ou de côté" },
      retire: "Cet import a été retiré.",
      reouvrir: "Pour reprendre, choisis à nouveau ce fichier.",
      sansMarque: "Ce carnet ne dit pas de quel compte il vient. Enregistres-en un nouveau : il le dira.",
      ailleurs: "Ce carnet vient d’un autre compte.",
      confirmer: "Ces séances sont les miennes",
      repris: "date, sport, valeur, durée, ressenti, note, exercices et mesures.",
      reprisSimple: "date, sport, valeur, durée, ressenti et note.",
      laisse: "corrections, aventure, niveau et XP.",
      laisseSimple: "exercices, mesures, corrections, aventure, niveau et XP.",
      sante: "Tes mesures de santé restent dans le fichier. Pour les reprendre, accepte-les dans Confidentialité.",
      limite: "Limite du jour atteinte : {max} séances par jour. Rouvre ce fichier demain. Rien ne sera doublé.",
      lire: "Lire ce carnet",
    },
  };
  if (root.TITAN_TEXTES) root.TITAN_TEXTES.carnetScelle = CARNET;
  if (typeof module !== "undefined") module.exports = CARNET;
})(typeof window === "undefined" ? globalThis : window);
