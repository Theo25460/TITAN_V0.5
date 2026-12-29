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

  /** Un objectif en cours, en grand : son sport, où il en est, sa barre, ce qu'il reste. Toute la carte s'ouvre. */
  function carteHtml(o) {
    const g = o.objectif, e = o.etat, SP = root.TitanSports, sport = Boolean(g.sport && root.SPORTS_CONFIG?.[g.sport]), F = root.TitanFormat;
    const [, nombre, unite] = g.metric === "minutes" ? [] : valeur(g.metric, e.valeur).match(/^(.*?)(?:\s(\D+))?$/) || [], cible = g.metric === "distance" ? F.number(e.cible, 2) : valeur(g.metric, e.cible);
    const signe = `<span class="sp"${sport ? ` data-famille="${UI.famille(SP.familyOf(g.sport))}"` : ""}>${UI.icone(sport ? SP.iconOf(g.sport) : g.metric === "minutes" ? "clock" : g.metric === "days" ? "calendar" : "target")}</span>`;
    return `<a class="oj-carte" href="/objectifs?objectif=${encodeURIComponent(g.id)}" data-objectif="${esc(g.id)}">${signe}<span class="t-ligne">${ecrire(g.title)}</span>
      ${UI.chiffre({ valeur: nombre || valeur(g.metric, e.valeur), unite: T("sur", { unite: g.metric === "distance" ? unite || "km" : "", cible }).trim(), taille: "grand" })}${UI.barre({ valeur: e.valeur, max: e.cible, nom: g.title })}<span class="t-secondaire">${ecrire(reste(e, { seul: true }))}</span></a>`;
  }

  const api = { valeur, reste, resteConcret, rangeeHtml, carteHtml };
  root.TitanObjectif = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
