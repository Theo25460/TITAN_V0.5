/* TITAN · La convalescence, règles sans interface (lot K). Une seule date vient du compte : « depuis ». Rien d'autre n'existe : ni ce qui fait mal, ni où.
   Le serveur décide de tout le reste (titan_convalescence_v1) ; ici, seulement ce que l'écran en déduit. Copie exacte dans l'application. */
(function (root) {
  "use strict";
  const JOUR = /^\d{4}-\d{2}-\d{2}$/, UN = 86400000;
  /** Les jours sans pièces au moins, comme SANS_PIECES des règles du village (tests/convalescence.test.mjs vérifie l'égalité). */
  const SANS_PIECES = 5;
  /** Des nouvelles après deux semaines, puis une fois par mois, jamais plus. */
  const NOUVELLES = Object.freeze({ premiere: 14, ensuite: 30 });

  const nombre = (jour) => Date.parse(`${jour}T00:00:00Z`) / UN, cle = (n) => new Date(n * UN).toISOString().slice(0, 10);
  const lisible = (jour) => (JOUR.test(String(jour || "")) && Number.isFinite(nombre(jour)) ? String(jour) : null);
  const lundi = (jour) => { const n = nombre(jour); return cle(n - ((n + 3) % 7)); };

  /** Les semaines de la convalescence s'ajoutent à celles que la personne a mises en pause : aucune ne compte comme manquée. Rend null si rien ne
      change. On ne garde que des semaines, comme pour toute pause : rien n'y dit pourquoi. */
  function pauses(deja, depuis, aujourdhui) {
    if (!lisible(depuis) || !lisible(aujourdhui)) return null;
    const la = new Set(deja || []), neuves = [];
    for (let n = Math.max(nombre(lundi(depuis)), nombre(lundi(aujourdhui)) - 51 * 7); n <= nombre(aujourdhui); n += 7) if (!la.has(cle(n))) neuves.push(cle(n));
    return neuves.length ? [...(deja || []), ...neuves].sort().slice(-52) : null;
  }
  /** Le jour où les pièces reviennent si la personne reprend aujourd'hui ; null : tout de suite. */
  function piecesLe(depuis, aujourdhui) {
    if (!lisible(depuis) || !lisible(aujourdhui)) return null;
    const n = nombre(depuis) + SANS_PIECES;
    return n > nombre(aujourdhui) ? cle(n) : null;
  }
  /** Les prochains jours où donner des nouvelles du village, après aujourd'hui. */
  function nouvelles(depuis, aujourdhui, combien = 3) {
    const jours = [];
    if (!lisible(depuis) || !lisible(aujourdhui)) return jours;
    for (let n = nombre(depuis) + NOUVELLES.premiere; jours.length < combien; n += NOUVELLES.ensuite) if (n > nombre(aujourdhui)) jours.push(cle(n));
    return jours;
  }

  const api = { SANS_PIECES, NOUVELLES, lisible, pauses, piecesLe, nouvelles };
  root.TitanConvalescenceRegles = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
