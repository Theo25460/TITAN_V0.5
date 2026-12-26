/* TITAN · Les mots du laboratoire sur le site (mission N7, écrans HUMAN DESIGN III) : les textes français, les formats du site et les dessins.
   Ce qui se dit de chaque réponse est dans js/core/laboratoire-mots.js, commun avec l'application. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, V = root.TitanProgres;
  const F = () => root.TitanFormat, S = () => root.TitanSports, G = () => root.TitanGraphiquesLabo;
  const cles = (cle) => cle.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), root.TITAN_TEXTES.laboratoire);
  const h = {
    T: (cle, v) => UI.texte(`laboratoire.${cle}`, v), existe: (cle) => cles(cle) !== undefined, aucune: UI.texte("commun.aucuneMesure"),
    nombre: (v, d) => F().number(v, d), duree: (n) => F().duration(n), valeur: V.valeur, minuscule: V.minuscule,
    jour: (t, forme) => t.toLocaleDateString("fr-FR", forme).replace(/^1(?= |$)/, "1er"),
    accents: (mot) => root.TITAN_TEXTES.accents[mot] || String(mot), muscle: (m) => root.TITAN_TEXTES.exercices.muscles[m] || m, sport: (id) => S().label(id),
  };
  const M = root.TitanLaboMotsCommuns.creer(h);

  /** La phrase au-dessus du dessin est la question : le lecteur d'écran l'entend avec chaque valeur. */
  function dessiner(r, { niveau = 2, tableau = true, phrase = M.question(r), legende = "", now, cycles } = {}) {
    const m = M.modele(r, { now, cycles });
    if (!m) return "";
    const commun = { phrase, detail: legende, niveau, tableau, famille: r.sport ? S().familyOf(r.sport) : "" };
    if (m.forme === "parts") return UI.parts({ ...commun, lignes: m.lignes.map((l) => ({ ...l, famille: commun.famille || "mobilite" })) });
    if (m.forme === "barres") return UI.barres({ ...commun, ...m, enCours: false });
    if (m.forme === "ligne") return UI.ligne({ ...commun, ...m });
    return G()[m.forme]({ ...commun, ...m });
  }

  root.TitanLaboMots = { ...M, h, dessiner };
  if (typeof module !== "undefined") module.exports = root.TitanLaboMots;
})(typeof window === "undefined" ? globalThis : window);
