/* TITAN · Les pas du jour et leur objectif (HUMAN DESIGN III, lot L4). Ils se lisent dans Progrès, mesure « Pas » (js/app/statistiques.js).
   Les pas viennent de l'activité quotidienne du compte (titan_daily_activity_v1) : la source est choisie dans Réglages, le site ne lit aucun
   capteur. Un jour sans nombre n'est jamais un zéro. L'objectif est facultatif et ne quitte pas cet appareil. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { ecrire, texte } = UI;
  const T = (cle, v) => texte(`progres.pasDuJour.${cle}`, v);
  const F = () => root.TitanFormat, S = () => root.TitanSteps;

  const cle = (compte) => `titan_steps_goal_${compte}`;
  function objectif(compte) { try { return S().goalOf(localStorage.getItem(cle(compte))); } catch { return null; } }
  function garder(compte, valeur) {
    try { if (valeur) localStorage.setItem(cle(compte), String(valeur)); else localStorage.removeItem(cle(compte)); } catch { /* un objectif facultatif */ }
  }

  /** Aujourd'hui, la source et l'heure ; puis l'objectif. Rien sans aucun jour compté. @param {any[]} jours la réponse du serveur */
  function html(jours, { compte, now = new Date() }) {
    const aujourdhui = F().dateKey(now), r = S().summarize(jours, { today: aujourdhui, goal: objectif(compte) }), jour = r.today;
    const maj = r.lastUpdate ? new Date(r.lastUpdate) : null, recu = maj && !Number.isNaN(maj.getTime()) ? maj : null;
    const dernier = jour || (recu ? [...jours].sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))[0] : null);
    const source = S().sourceName(dernier?.sources?.[0]), nom = source.charAt(0).toLocaleUpperCase("fr-FR") + source.slice(1);
    const quand = !recu ? "" : F().dateKey(recu) === aujourdhui ? T("heure", { heure: F().time(recu) }) : T("jour", { jour: recu.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) });
    return `${UI.rangee({ titre: jour ? T("aujourdhui", { n: F().number(jour.steps) }) : T("pasEncore"), detail: dernier ? [nom, quand].filter(Boolean).join(", ") : "", attrs: { "data-pas-jour": true } })}
      ${UI.rangee({ titre: r.goal ? T("objectif", { n: F().number(r.goal) }) : T("choisir"), detail: r.goalPercent !== null ? T("part", { n: r.goalPercent }) : "", action: true, attrs: { "data-pas-objectif": true, "aria-haspopup": "dialog" } })}`;
  }

  /** La feuille : un nombre, rien d'autre. `permis` : le compte est toujours celui qui l'a ouverte. */
  function regler({ compte, permis, surChange }) {
    const actuel = objectif(compte);
    const d = UI.feuille({ titre: T("titre"), contenu: `<form novalidate data-pas-forme></form>`, pied: `<div class="${actuel ? "duo" : ""}">${actuel ? UI.bouton({ libelle: T("retirer"), genre: "second", attrs: { "data-retirer": true } }) : ""}${UI.bouton({ libelle: T("enregistrer"), attrs: { "data-enregistrer": true } })}</div>` });
    const forme = /** @type {HTMLFormElement} */ (d.querySelector("form"));
    const champ = (valeur, erreur = "") => { forme.innerHTML = UI.champ({ id: "pas-objectif", libelle: T("parJour"), valeur, unite: T("unite"), clavier: "numeric", erreur, attrs: { maxlength: 7 } }); return /** @type {HTMLInputElement} */ (forme.querySelector("input")); };
    champ(actuel ? String(actuel) : "");
    const finir = (valeur) => { if (permis()) garder(compte, valeur); d.close(); surChange(); };
    const enregistrer = () => {
      const ecrit = /** @type {HTMLInputElement} */ (forme.querySelector("input")).value, n = S().goalOf(ecrit.replace(/\s/g, ""));
      if (!n) return champ(ecrit, T("bornes")).focus();
      finir(n);
    };
    forme.addEventListener("submit", (e) => { e.preventDefault(); enregistrer(); });
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-enregistrer], [data-retirer]") : null;
      if (b) b.hasAttribute("data-retirer") ? finir(null) : enregistrer();
    });
    return d;
  }

  const api = { objectif, html, regler };
  root.TitanPas = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
