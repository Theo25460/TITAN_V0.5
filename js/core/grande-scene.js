/* TITAN · Le chef d'orchestre de la fin de séance (F23). Après une séance, une seule grande scène, trois secondes au plus, toujours passable ;
   tout le reste tient en une ligne chacun. L'ordre est fixe : un sommet atteint, une étape du personnage, une trouvaille, le hameau.
   Un écran propose ce qui est arrivé ; ici se décide ce qui se voit en grand. Pur : ni page, ni mémoire. Copie exacte dans l'application. */
(function (root) {
  "use strict";
  const ORDRE = ["sommet", "personnage", "trouvaille", "hameau"];
  /** Ce que dure une grande scène, au plus. Le mouvement réduit la montre déjà posée. */
  const DUREE_MS = 3000;
  /** candidats : { sommet, personnage, trouvaille, hameau }, absents ou null s'il ne s'est rien passé. */
  function choisir(candidats) {
    const la = ORDRE.filter((quoi) => candidats?.[quoi]).map((quoi) => ({ quoi, donnee: candidats[quoi] }));
    return { grande: la[0] || null, lignes: la.slice(1) };
  }
  root.TitanGrandeScene = { ORDRE, DUREE_MS, choisir };
  if (typeof module !== "undefined") module.exports = root.TitanGrandeScene;
})(typeof window === "undefined" ? globalThis : window);
