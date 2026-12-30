/* Le seul lien du jeu avec TITAN, le même sur le site (un cadre isolé) et dans l'application (une vue web isolée). Le jeu s'en sert, il ne le change pas.
   TitanPont.dire(type, corps) ; TitanPont.entendre((message) => …). Contrat : js/core/village-messages.js. */
(function () {
  "use strict";
  const SIGNE = "titan-village", VERSION = 1, APPLI = window.ReactNativeWebView, PAGE = location.origin;
  let oreille = () => {};
  const recevoir = (m) => { if (m && m.titan === SIGNE && m.version === VERSION) oreille(m); };
  // Sur le site, seule la page qui porte le cadre parle, et rien d'autre ne l'entend. Dans l'application, seul le code natif appelle « recevoir ».
  if (!APPLI) addEventListener("message", (e) => { if (e.source === parent && parent !== window && e.origin === PAGE) recevoir(e.data); });
  window.TitanPont = Object.freeze({
    ...(APPLI && { recevoir }),
    entendre(f) { oreille = f; },
    dire(type, corps = {}) {
      const m = { titan: SIGNE, version: VERSION, type, ...corps };
      if (APPLI) APPLI.postMessage(JSON.stringify(m)); else parent.postMessage(m, PAGE);
    },
  });
})();
