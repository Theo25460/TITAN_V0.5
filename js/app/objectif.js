/* TITAN · Écrire un objectif (HUMAN DESIGN III, lot L4 : ACC-21, PLA-09) : ce qui est fait, ce qu'il reste, en combien de séances. Les nombres
   viennent de js/core/accueil.js et de js/sport-insights.js ; l'Accueil, le Planning et la page de l'objectif écrivent la même phrase. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`objectifs.${cle}`, v);
  const F = () => root.TitanFormat;
  // Rien de fait est un vrai nombre ici : « 0 km », pas le tiret d'une mesure inconnue.
  const ECRITURES = { distance: (v) => (v > 0 ? F().distance(v) : `0 ${T("unites.distance")}`), minutes: (v) => (v > 0 ? F().duration(v) : `0 ${T("unites.minutes")}`), days: (v) => T("jours", { n: v }), sessions: (v) => T("seances", { n: v }) };
  /** « 72 km », « 3 h 20 », « 6 jours », « 8 séances » */
  const valeur = (mesure, v) => (ECRITURES[mesure] || ((n) => F().number(n)))(v);

  /** « 72 km, encore 28 en 8 jours ». L'unité n'est écrite qu'une fois quand elle suit le nombre. seul : sans ce qui est fait. */
  function reste(e, { seul = false } = {}) {
    const jours = T("jours", { n: e.jours }), dernier = e.jours <= 1;
    if (seul) return T(dernier ? "resteSeulDernier" : "resteSeul", { reste: valeur(e.mesure, e.reste), jours });
    const court = e.mesure === "distance" ? F().number(e.reste, e.reste < 10 ? 1 : 0) : e.mesure === "minutes" ? F().duration(e.reste) : F().number(e.reste);
    return T(dernier ? "resteDernier" : "reste", { fait: valeur(e.mesure, e.valeur), reste: court, jours });
  }

  /** « Encore 28 km en 8 jours : 3 séances comme d'habitude. » */
  const resteConcret = (e) => (e.seances ? T("concret", { reste: reste(e, { seul: true }), seances: T("seances", { n: e.seances }) }) : `${reste(e, { seul: true })}.`);

  /** Un objectif en une rangée : son nom, sa barre, ce qu'il reste. phrase : une autre phrase que « 72 km, encore 28 en 8 jours ». */
  const rangeeHtml = (o, phrase = reste(o.etat)) => `<a class="lig oj-rangee" href="/objectifs?objectif=${encodeURIComponent(o.objectif.id)}" data-objectif="${esc(o.objectif.id)}"><span class="c"><span class="t-ligne">${ecrire(o.objectif.title)}</span>${UI.barre({ valeur: o.etat.valeur, max: o.etat.cible, nom: o.objectif.title })}<span class="t-secondaire">${ecrire(phrase)}</span></span>${UI.icone("chevron", "fin")}</a>`;

  const api = { valeur, reste, resteConcret, rangeeHtml };
  root.TitanObjectif = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
