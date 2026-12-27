/* TITAN · Les grades et les insignes à l'écran. En relief (assets/insignes/*.webp) à partir de 44 px, à plat (assets/insignes/plats.svg)
   en dessous. Une image qui manque, hors ligne, laisse sa place au dessin à plat, gardé sur l'appareil avec les sept grades.
   Les dessins et leurs sources : design/insignes/LISEZ-MOI.md. Rien n'est gagné ici : le serveur et le journal le disent. */
(function (root) {
  "use strict";
  const DOSSIER = "/assets/insignes/", RANGS = ["eclaireur", "explorateur", "sentinelle", "gardien", "champion", "titan", "legende"];
  const nomDuRang = (id) => (root.TitanEffort?.RANKS || []).find((r) => r.id === id)?.name || id;
  function rankIdOf(niveau) {
    const id = (root.TitanEffort?.RANKS || []).filter((r) => (Number(niveau) || 1) >= r.level).pop()?.id;
    return RANGS.includes(id) ? id : RANGS[0];
  }
  const image = (nom, taille, dit, grande) => `<img class="crest" data-dessin="${nom}" src="${DOSSIER}${nom}-256.webp"${grande ? ` srcset="${DOSSIER}${nom}-256.webp 256w, ${DOSSIER}${nom}-512.webp 512w" sizes="${taille}px"` : ""} width="${taille}" height="${taille}" alt="${dit}" decoding="async" draggable="false">`;
  /** Le grade, en relief. nomme : le lecteur d'écran dit son nom ; sinon le nom est écrit à côté. */
  const grade = (id, taille, { nomme = false } = {}) => { const g = RANGS.includes(id) ? id : RANGS[0]; return image(`grade-${g}`, taille, nomme ? `Grade ${nomDuRang(g)}` : "", taille > 64); };
  /** Un insigne, en relief : son nom est toujours écrit à côté. cle : js/core/insignes.js. */
  const insigne = (cle, taille) => image(cle, taille, "", taille > 100);
  /** Le dessin à plat, pour 24 px ou un peu plus. eteint : pas encore gagné. */
  const signe = (nom, { eteint = false } = {}) => `<svg class="signe-plat${eteint ? " eteint" : ""}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="${DOSSIER}plats.svg#${nom}"/></svg>`;

  root.TitanCrest = { RANKS: RANGS, rankIdOf, grade, insigne, signe };
  if (!root.document?.addEventListener) return;
  // Une erreur d'image ne remonte pas : elle se prend à la descente.
  root.document.addEventListener("error", (e) => {
    const i = /** @type {HTMLElement} */ (e.target);
    if (i?.tagName !== "IMG" || !i.dataset.dessin) return;
    const boite = root.document.createElement("span");
    boite.innerHTML = signe(i.dataset.dessin);
    const s = /** @type {SVGElement} */ (boite.firstElementChild), nom = i.getAttribute("alt");
    s.classList.add("crest");
    s.style.width = s.style.height = `${i.getAttribute("width")}px`;
    if (nom) { s.removeAttribute("aria-hidden"); s.setAttribute("role", "img"); s.setAttribute("aria-label", nom); }
    i.replaceWith(s);
  }, true);
})(window);
