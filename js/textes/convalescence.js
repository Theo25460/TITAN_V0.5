/* Fichier produit par tools/build-atlas-textes.mjs depuis mobile/src/i18n/messages/convalescence.ts. Ne pas le modifier à la main. */
(function (root) {
  "use strict";
  const CONVALESCENCE = {
    rangee: "Une blessure ?",
    auRepos: "Au repos",
    image: "Ton personnage, une jambe plâtrée et une béquille",
    phrase: "Ton personnage enfile un plâtre, et le village veille sur toi.",
    pieces: "Pas d’attaque et pas de pièces, pendant cinq jours au moins.",
    pendant: "Pas d’attaque et pas de pièces pour le moment.",
    sante: "Si la douleur dure, vois un professionnel de santé.",
    date: "TITAN garde la date de début, et rien d’autre. Personne d’autre ne la voit. Elle s’efface quand tu reprends.",
    commencer: "D’accord, je me repose",
    accord: "C’est une information de santé. En appuyant, tu acceptes que TITAN garde cette date.",
    commence: "C’est noté. Repose-toi bien.",
    ligne: "Tu te reposes",
    reprendre: "Je reprends",
    repris: "Te revoilà !",
    question: {
      titre: "Tu reprends ?",
      paye: "Ta séance est enregistrée. Si tu reprends, elle rapporte ses pièces.",
      attend: "Ta séance est enregistrée. Si tu reprends, tes pièces reviennent {jour}.",
      oui: "Oui, je reprends",
      non: "Pas encore"
    },
    retour: "Tes pièces reviennent {jour}.",
    echec: "Pas de réseau. Réessaie dans un moment.",
    reglage: {
      titre: "Ma date de convalescence",
      depuis: "Gardée depuis le {jour}. La retirer, c’est reprendre."
    },
    nouvelles: {
      titre: "Des nouvelles du village",
      corps: "Tout va bien ici. Passe quand tu veux."
    }
  };
  if (root.TITAN_TEXTES) root.TITAN_TEXTES.convalescence = CONVALESCENCE;
  if (typeof module !== "undefined") module.exports = CONVALESCENCE;
})(typeof window === "undefined" ? globalThis : window);
