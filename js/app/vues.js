/* TITAN · Mes vues (HUMAN DESIGN III, lot L3) : un réglage de Comparer ou de Bilan, gardé sous un nom. Jamais un résultat : il se
   recalcule à l'ouverture. Dix au plus, avec TITAN+ ; sans TITAN+, elles se lisent et se suppriment encore. Le contrat des réponses
   est dans js/core/analysis-views.js. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, A = root.TitanAnalyses;
  const { ecrire, texte } = UI;
  const T = (cle, v) => texte(`vuesGardees.${cle}`, v);
  const R = () => root.TitanAnalysisViews;
  const phrases = () => ({ invite: T("compte"), horsLigne: T("horsLigne") });

  /** La liste, vérifiée ; null si rien ne peut être demandé ou si le compte a changé. */
  async function lire(arret) {
    if (A.empeche(phrases())) return null;
    const c = A.contexte(), j = await A.appeler("titan_analysis_views", { p_id: null }, arret);
    if (!A.encore(c)) return null;
    if (!R().validList(j, c.owner, null)) throw new Error("REPONSE");
    return j;
  }
  const ERREURS = { VIEW_NAME_TAKEN: "pris", VIEW_LIMIT: "limite", VIEW_VERSION_CONFLICT: "ailleurs", VIEW_NOT_FOUND: "ailleurs", PREMIUM_REQUIRED: "plus" };
  const raison = (e) => Object.entries(ERREURS).find(([code]) => String(e?.message || "").includes(code))?.[1] || (A.absente(e) ? "erreur" : "perdu");
  /** Écrire, avec l'accusé vérifié. Rend « fait », ou la raison du refus ; null si le compte a changé entre-temps. */
  async function ecrireVue(p) {
    if (A.empeche(phrases())) return "horsLigne";
    const c = A.contexte();
    try {
      const recu = await A.appeler("titan_mutate_analysis_view", p);
      if (!A.encore(c)) return null;
      return R().validReceipt(recu, c.owner, p) ? "fait" : "perdu";
    } catch (e) { return A.encore(c) ? raison(e) : null; }
  }

  /** Un nom et un bouton. La même demande repart après une réponse perdue : la vue n'est jamais écrite deux fois. */
  function nommer({ titre, valeur, bouton, envoyer }) {
    const d = UI.feuille({ titre, contenu: `<form novalidate>${UI.champ({ id: "nom-vue", libelle: T("nom"), valeur, taille: "texte", clavier: "text", attrs: { maxlength: 80, autocomplete: "off", enterkeyhint: "done" } })}<p class="t-texte" role="alert" data-panne></p>${UI.bouton({ libelle: bouton, envoi: true })}</form>` });
    const form = d.querySelector("form"), champ = /** @type {HTMLInputElement} */ (d.querySelector("input")), envoi = /** @type {HTMLButtonElement} */ (form.querySelector("[type=submit]")), panne = d.querySelector("[data-panne]");
    let occupe = false;
    champ.focus(); champ.select();
    const fautif = (phrase) => {
      champ.setAttribute("aria-invalid", "true"); champ.setAttribute("aria-describedby", "nom-vue-erreur"); champ.closest(".champ").classList.add("e");
      let p = d.querySelector("#nom-vue-erreur");
      if (!p) { p = document.createElement("p"); p.id = "nom-vue-erreur"; p.className = "erreur t-secondaire"; p.setAttribute("role", "alert"); champ.closest(".champ-mesure").append(p); }
      p.textContent = UI.insecables(phrase);
      champ.focus();
    };
    const juste = () => { champ.removeAttribute("aria-invalid"); champ.removeAttribute("aria-describedby"); champ.closest(".champ").classList.remove("e"); d.querySelector("#nom-vue-erreur")?.remove(); panne.textContent = ""; };
    champ.addEventListener("input", juste);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (occupe) return;
      const nom = R().name(champ.value);
      if (!nom) return fautif(T("nomErreur"));
      juste();
      occupe = true; d.setAttribute("aria-busy", "true"); envoi.setAttribute("aria-disabled", "true");
      const suite = await envoyer(nom);
      occupe = false; d.removeAttribute("aria-busy"); envoi.removeAttribute("aria-disabled");
      if (suite === null || !d.open) return;
      if (suite === "fait" || suite === "ailleurs") return d.close();
      if (suite === "pris") fautif(T("pris")); else panne.textContent = UI.insecables(T(suite));
    });
    return d;
  }

  function garder(genre, options, surChangement = () => {}) {
    const p = { p_action: "save", p_id: root.crypto.randomUUID(), p_expected_revision: 0, p_kind: genre, p_options: structuredClone(options) };
    nommer({ titre: T("garder"), valeur: A.decrire(genre, options), bouton: T("garderCourt"), envoyer: async (nom) => {
      const suite = await ecrireVue({ ...p, p_name: nom });
      if (suite === "fait") { A.suivre("analysis_view_created", { kind: genre }); surChangement({ kind: genre, options }); }
      return suite;
    } });
  }

  /** surOuverture : ce qui se ferme quand une vue s'ouvre. surChangement : après une vue renommée ou supprimée. */
  function ouvrir({ surOuverture = () => {}, surChangement = () => {} } = {}) {
    const arret = new AbortController();
    let liste = null;
    const d = UI.feuille({ titre: T("titre"), contenu: '<div data-liste aria-busy="true"></div>', surFermeture: () => arret.abort() });
    const zone = /** @type {HTMLElement} */ (d.querySelector("[data-liste]"));
    root.addEventListener("titan:account-changing", A.toutFermer, { signal: arret.signal });

    function peindre() {
      if (!liste.views.length && !liste.available) { zone.innerHTML = `<p class="t-texte">${ecrire(T("offre"))}</p>${UI.bouton({ libelle: texte("analyses.voirPlus"), genre: "second", href: "/titan-plus#concret" })}`; return; }
      if (!liste.views.length) { zone.innerHTML = `<p class="t-texte">${ecrire(T("vide"))}</p><p class="t-secondaire">${ecrire(T("videAide"))}</p>`; return; }
      zone.innerHTML = `${liste.available ? "" : `<p class="t-secondaire">${ecrire(T("conservees"))}</p>`}${liste.views.map((v) => {
        const detail = A.decrire(v.kind, v.options);
        return `<div class="vue" data-vue="${UI.esc(v.id)}">${UI.rangee({ titre: v.name, detail: detail === v.name ? "" : detail, action: liste.available, chevron: false, attrs: { "data-ouvrir": true } })}${UI.boutonIcone({ icone: "more", nom: T("options", { nom: v.name }), attrs: { "data-options": true, "aria-haspopup": "dialog" } })}</div>`;
      }).join("")}`;
    }
    async function relire() {
      try {
        const j = await lire(arret);
        if (!d.open) return;
        const bloque = j ? null : A.empeche(phrases());
        if (j) { liste = j; peindre(); }
        else if (bloque) zone.innerHTML = `<p class="t-texte" role="alert">${ecrire(bloque.phrase)}</p>${bloque.bouton ? UI.bouton(bloque.bouton) : ""}`;
      } catch { if (d.open) zone.innerHTML = `<p class="t-texte" role="alert">${ecrire(T("erreur"))}</p>${UI.bouton({ libelle: texte("commun.reessayer"), genre: "second", attrs: { "data-relire": true } })}`; }
      zone.setAttribute("aria-busy", "false");
    }
    /** Le focus revient sur la vue, sinon sur sa voisine, sinon sur le titre. */
    const revenir = (id, rang) => /** @type {HTMLElement | null} */ (d.querySelector(`[data-vue="${id}"] [data-options]`) || d.querySelectorAll("[data-vue] [data-options]")[Math.min(rang, liste.views.length - 1)] || d.querySelector("h2"))?.focus({ preventScroll: true });

    async function supprimer(v, rang) {
      if (!(await UI.demander({ titre: T("supprimerTitre", { nom: v.name }), oui: T("supprimerOui"), danger: true })) || !d.open) return;
      zone.setAttribute("aria-busy", "true");
      const suite = await ecrireVue({ p_action: "delete", p_id: v.id, p_expected_revision: v.revision });
      if (suite === null || !d.open) return;
      if (suite === "fait") { A.suivre("analysis_view_deleted", { kind: v.kind }); surChangement(); }
      await relire();
      if (!d.open) return;
      // La réponse perdue d'une suppression : la liste relue dit si la vue est encore là.
      const partie = suite === "fait" || (suite === "perdu" && liste && !liste.views.some((x) => x.id === v.id));
      UI.message({ texte: T(partie ? "supprimee" : suite === "perdu" ? "erreur" : suite) });
      if (liste) revenir(v.id, rang);
    }
    function renommer(v, rang) {
      nommer({ titre: T("renommer"), valeur: v.name, bouton: T("enregistrer"), envoyer: async (nom) => {
        const suite = await ecrireVue({ p_action: "save", p_id: v.id, p_expected_revision: v.revision, p_name: nom, p_kind: v.kind, p_options: v.options });
        if (suite !== "fait" && suite !== "ailleurs") return suite;
        if (suite === "fait") { A.suivre("analysis_view_renamed", { kind: v.kind }); surChangement(); }
        await relire();
        UI.message({ texte: T(suite === "fait" ? "renommee" : "ailleurs") });
        setTimeout(() => { if (d.open && liste) revenir(v.id, rang); }, 0);
        return suite;
      } });
    }
    function options(v, rang) {
      let geste = null;
      const f = UI.feuille({ titre: v.name, contenu: `${liste.available ? UI.rangee({ visuel: UI.icone("edit"), titre: T("renommer"), action: true, chevron: false, attrs: { "data-geste": "renommer" } }) : ""}${UI.rangee({ visuel: UI.icone("trash"), titre: T("supprimer"), action: true, chevron: false, attrs: { "data-geste": "supprimer" } })}`,
        surFermeture: () => { if (geste === "renommer") renommer(v, rang); else if (geste === "supprimer") supprimer(v, rang); } });
      f.addEventListener("click", (e) => { const b = e.target instanceof Element ? e.target.closest("[data-geste]") : null; if (b instanceof HTMLElement) { geste = b.dataset.geste; f.close(); } });
    }
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-ouvrir], [data-options], [data-relire]") : null;
      if (!(b instanceof HTMLElement)) return;
      if ("relire" in b.dataset) { zone.setAttribute("aria-busy", "true"); relire(); return; }
      const id = /** @type {HTMLElement} */ (b.closest("[data-vue]")).dataset.vue, rang = liste.views.findIndex((v) => v.id === id), v = liste.views[rang];
      if (!v) return;
      if ("options" in b.dataset) return options(v, rang);
      if (!liste.available) return;
      A.suivre("analysis_view_opened", { kind: v.kind });
      d.close(); surOuverture();
      A.ouvrir(v.kind, structuredClone(v.options));
    });
    relire();
    return d;
  }

  root.TitanVues = { lire, garder, ouvrir };
})(window);
