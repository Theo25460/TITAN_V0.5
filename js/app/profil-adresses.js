/* TITAN · Les anciennes adresses du Profil (L1, NAV-03). Un fragment (« #preferences ») n'arrive jamais au serveur : c'est la page
   Profil qui conduit au réglage demandé, avant d'afficher quoi que ce soit. Le retour de Garmin (?garmin=…) suit le même chemin. */
(function (root) {
  "use strict";
  const VERS = {
    "#preferences": "/reglages", "#notifications": "/reglages", "#reglages": "/reglages#confidentialite",
    "#sources": "/reglages#sources", "#sources-connectees": "/reglages#sources", "#cadence": "/reglages#cadence",
    "#compte": "/reglages#compte", "#abonnement": "/reglages#compte", "#aide": "/service",
    // L7 : le portrait et les cadres se choisissent dans Personnaliser.
    "#personnage": "/boutique",
    // Les insignes, les titres et les étapes sont au Carnet de l'aventure (L5).
    "#collection": "/adventure#carnet",
  };
  /** L'adresse d'aujourd'hui, ou une chaîne vide quand la réponse est restée dans le Profil. @param {{ hash: string, search: string }} l */
  function vers(l) {
    if (new URLSearchParams(l.search).has("garmin")) return `/reglages${l.search}`;
    return Object.hasOwn(VERS, l.hash) ? VERS[l.hash] : "";
  }
  if (typeof module !== "undefined") module.exports = { vers };
  if (typeof document === "undefined") return;
  const suivre = () => { const ou = vers(location); if (ou) location.replace(ou); };
  suivre();
  root.addEventListener("hashchange", suivre);
})(typeof window === "undefined" ? globalThis : window);
