/* Fichier produit par tools/build-atlas-textes.mjs depuis mobile/src/i18n/messages/versions.ts. Ne pas le modifier à la main. */
(function (root) {
  "use strict";
  const VERSIONS = {
    ouvrir: "Le même lieu, chez ta Cordée",
    titre: "{lieu}, chez ta Cordée",
    qui: "Chez qui regarder",
    toi: "Toi",
    pareil: "Le même choix que toi.",
    autre: "Chez toi : « {choix} ».",
    tien: "Ton choix.",
    voit: "Ce que voit {nom}",
    tuVois: "Ce que tu vois",
    laisser: "Laisser un mot à {nom}",
    sans: "Aucun mot",
    visite: "{nom} ne voit pas ta visite. Un mot porte ton nom.",
    laisse: "{nom} lira ton mot ici.",
    retire: "Ton mot est retiré.",
    recus: "Les mots de ta Cordée",
    recu: "{nom} : « {mot} »",
    rien: "Aucune autre version à visiter pour l’instant.",
    montrer: "Montrer mes choix à ma Cordée",
    montrerAide: "Tes choix dans l’histoire de l’Atlas, et rien d’autre.",
    regle: {
      apres: "Personne ne voit un choix avant d’avoir fait le sien.",
      membres: "Une personne qui rejoint la Cordée les verra aussi.",
      arret: "Tu arrêtes quand tu veux. Les mots reçus s’effacent alors."
    },
    montre: "Ta Cordée peut visiter tes choix.",
    cache: "Tes choix ne se voient plus.",
    reseau: "Il faut du réseau pour visiter.",
    refus: {
      partie: "Cette version n’est plus là.",
      seul: "Rejoins une Cordée pour montrer tes choix.",
      doucement: "Attends un instant, puis réessaie.",
      autre: "Rien n’a changé. Réessaie dans un instant."
    },
    mot: {
      bien_ici: "On est bien ici",
      belle_vue: "Belle vue",
      belle_histoire: "Belle histoire",
      pas_pense: "Je n’y avais pas pensé",
      merci: "Merci pour la visite",
      bonne_route: "Bonne route"
    }
  };
  if (root.TITAN_TEXTES) root.TITAN_TEXTES.versions = VERSIONS;
  if (typeof module !== "undefined") module.exports = VERSIONS;
})(typeof window === "undefined" ? globalThis : window);
