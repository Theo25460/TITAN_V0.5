/* TITAN · L'image du cairn (F15), séparée de sa règle : js/core/cairn.js compte les pierres, ce fichier dit quels morceaux d'image les montrent. Le
   hameau au bord du sentier est un fond sans pierre ; une planche porte dix pierres, la suivante repart du cairn déjà monté. Deux images par visite.
   Les places viennent de js/core/cairn-calques.js, écrit avec les images par tools/atlas-3d/cairn_planches.py. Sans lui, l'écran se lit sans image.
   Pur : ni page, ni réseau. Copie exacte dans l'application (mobile/scripts/sync-web-core.mjs). */
(function (root) {
  "use strict";
  const PAR_PLANCHE = 10;
  /** L'heure où le jour commence et celle où le soir tombe, dans chaque saison : les mêmes que le hameau. */
  const HEURES = Object.freeze({ hiver: [8, 16], printemps: [7, 18], ete: [6, 19], automne: [7, 17] }), SAISONS = ["hiver", "printemps", "ete", "automne"];
  /** L'hémisphère, d'après l'heure d'été du téléphone : au sud, elle tombe en janvier. Sans heure d'été, on suppose le nord. */
  const auSud = (annee) => new Date(annee, 0, 1).getTimezoneOffset() < new Date(annee, 6, 1).getTimezoneOffset();
  /** « jour », « soir » ou « hiver ». L'hiver garde sa neige à toute heure.
      @param {Date} [date] @param {{ sud?: boolean }} [o] */
  function lumiere(date = new Date(), { sud = auSud(date.getFullYear()) } = {}) {
    const saison = SAISONS[(Math.floor(((date.getMonth() + 1) % 12) / 3) + (sud ? 2 : 0)) % 4], h = date.getHours();
    return saison === "hiver" ? "hiver" : h >= HEURES[saison][0] && h < HEURES[saison][1] ? "jour" : "soir";
  }
  const entier = (n) => Math.max(0, Math.floor(Number(n) || 0));

  /** Les morceaux à poser sur le fond, du premier au dernier : { largeur, hauteur, fond, planche: { fichier, l, h } | null, morceaux: [{ pierre, x, y, l, h, dx, dy, socle }] },
      en points de l'image ; dx et dy : la place du morceau dans sa planche ; socle : le cairn déjà monté, d'un bloc. Au-delà de la dernière pierre dessinée, le cairn garde sa plus grande forme :
      le nombre écrit reste le vrai. null : ces images ne sont pas là.
      @param {number} pierres @param {string} [lum] @param {any} [calques] */
  function plan(pierres, lum = "jour", calques = root.TitanCairnCalques) {
    const l = calques?.[lum] ? lum : "jour", planches = calques?.[l];
    if (!planches) return null;
    const n = Math.min(entier(pierres), calques.max), k = Math.floor(n / PAR_PLANCHE), p = planches[k];
    const morceaux = n && p ? p.slice(2).filter((m) => m[0] <= n).map(([pierre, x, y, largeur, hauteur, dx, dy]) => ({ pierre, x, y, l: largeur, h: hauteur, dx, dy, socle: k > 0 && pierre === k * PAR_PLANCHE })) : [];
    return { largeur: calques.largeur, hauteur: calques.hauteur, fond: `${l}-fond`, planche: morceaux.length ? { fichier: `${l}-${k}`, l: p[0], h: p[1] } : null, morceaux };
  }

  const api = { PAR_PLANCHE, lumiere, plan };
  root.TitanCairnImage = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
