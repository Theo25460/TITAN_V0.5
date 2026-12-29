/* TITAN · Balise allumée (HUMAN DESIGN III, lot L2, SEA-22 et AVE-07) : le même moment partout où une balise s'allume.
   Le relief du monde (tools/relief), la balise qui s'allume, deux phrases d'histoire, « Continuer ». 1,2 s, une fois ; un toucher l'abrège.
   Il ne montre que ce que le serveur a confirmé : l'appelant valide d'abord, puis demande ce moment. */
(function (root) {
  "use strict";
  const UI = () => root.TitanUI;
  const t = (cle, valeurs) => UI().texte(`balise.${cle}`, valeurs);
  const monde = (id) => (root.TitanCodex?.worlds || []).find((w) => w.id === id) || null;

  /** Les textes et l'image d'une balise, ou null si le monde ou la balise n'existe pas. */
  function contenu(id, index) {
    const w = monde(id), b = w?.chapters?.[index - 1], suivante = w?.chapters?.[index];
    if (!b) return null;
    return {
      titre: t("titre", { n: index }), monde: b.boss ? t("mondeFini", { nom: w.name }) : w.name, image: `/image/relief/${w.image}.webp`,
      histoire: b.boss ? w.ending : b.story, suivante: suivante ? t("suivante", { nom: suivante.name }) : "", insigne: t("insigne", { nom: b.title }), dessin: `${id}-${index}`,
    };
  }
  /** L'insigne gagné, dans la lumière de la balise. */
  const signe = (dessin) => `<div class="balise-signe" aria-hidden="true"><svg viewBox="0 0 220 220"><circle class="halo loin" cx="110" cy="110" r="106"/><circle class="halo" cx="110" cy="110" r="78"/></svg>${root.TitanCrest?.insigne(dessin, 160) || ""}</div>`;
  function ecran(c) {
    const { esc, ecrire, bouton } = UI();
    return `<div class="balise-paysage"><img src="${esc(c.image)}" alt="" width="1600" height="900" decoding="async">${signe(c.dessin)}</div>
      <div class="balise-texte"><h2 class="t-ouverture" id="balise-titre" tabindex="-1" autofocus>${ecrire(c.titre)}</h2><p class="t-secondaire">${ecrire(c.monde)}</p>
        <p class="t-texte">${ecrire([c.histoire, c.suivante].filter(Boolean).join(" "))}</p><p class="t-ligne">${ecrire(c.insigne)}</p>
        ${bouton({ libelle: t("continuer"), attrs: { "data-continuer": true } })}</div>`;
  }

  root.TitanBalise = Object.assign(root.TitanBalise || {}, { contenu, ecran });
  if (typeof module !== "undefined") module.exports = root.TitanBalise;
  if (typeof document === "undefined") return;

  /** Les images arrivent avant le moment : la balise ne s'allume pas sur un fond vide. */
  function preparer(id, index) {
    const c = contenu(id, index);
    if (!c) return;
    new Image().src = c.image;
    const gagne = new Image(), boite = document.createElement("template");
    boite.innerHTML = root.TitanCrest?.insigne(c.dessin, 160) || "";
    for (const nom of ["sizes", "srcset", "src"]) gagne.setAttribute(nom, boite.content.firstElementChild?.getAttribute(nom) || "");
  }
  /** suite() n'est appelée que par « Continuer ». Le retour, Échap et un changement de compte ferment seulement. */
  function montrer({ monde: id, index, suite = null }) {
    const c = contenu(id, index);
    if (!c || document.querySelector('[data-test="balise"][open]')) return null;
    const d = document.createElement("dialog");
    d.className = "titan balise";
    d.dataset.space = "aventure";
    d.dataset.test = "balise";
    d.setAttribute("aria-labelledby", "balise-titre");
    d.innerHTML = ecran(c);
    document.body.append(d);
    d.showModal();
    UI().suivreRetour(d);
    const fermer = () => { if (d.open) d.close(); };
    d.addEventListener("click", (e) => {
      d.getAnimations({ subtree: true }).forEach((a) => a.finish());
      if (!(/** @type {Element} */ (e.target).closest("[data-continuer]"))) return;
      fermer();
      suite?.();
    });
    root.addEventListener("titan:account-changing", fermer);
    d.addEventListener("close", () => { root.removeEventListener("titan:account-changing", fermer); d.remove(); });
    try { root.navigator.vibrate?.(30); } catch { /* vibration refusée par le téléphone */ }
    return d;
  }
  Object.assign(root.TitanBalise, { preparer, montrer });
})(typeof window === "undefined" ? globalThis : window);
