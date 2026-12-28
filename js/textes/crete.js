/* Fichier produit par tools/build-atlas-textes.mjs depuis mobile/src/i18n/messages/crete.ts. Ne pas le modifier à la main. */
(function (root) {
  "use strict";
  const CRETE = {
    semaine: "Semaine {n} sur {total}",
    semaines: {
      un: "{n} semaine",
      plusieurs: "{n} semaines"
    },
    numero: "Semaine {n}",
    dates: "Semaine {n}, du {debut} au {fin}",
    faites: {
      un: "{n} séance faite",
      plusieurs: "{n} séances faites"
    },
    prevues: {
      un: "{n} séance prévue",
      plusieurs: "{n} séances prévues"
    },
    encore: "{faites}, encore {reste}",
    avec: "{quoi} avec {coach}",
    complete: "{faites}, semaine complète",
    allegee: "{quoi}, semaine allégée",
    allegeeComplete: "{faites}, semaine allégée complète",
    aucune: "Aucune séance",
    rien: "Rien de prévu",
    legende: "Un sommet par semaine. Plus il y a de séances, plus il est haut. La neige marque une semaine complète."
  };
  if (root.TITAN_TEXTES) root.TITAN_TEXTES.crete = CRETE;
  if (typeof module !== "undefined") module.exports = CRETE;
})(typeof window === "undefined" ? globalThis : window);
