/* TITAN · Choisir un exercice (mission N2, écrans HUMAN DESIGN III) : les siens d'abord, puis la bibliothèque. Toucher une ligne la prend ;
   le bouton d'à côté montre le geste. Un nom qui n'existe nulle part se crée. La bibliothèque (js/core/exercices.js, js/core/exercices-fr.js,
   js/core/schemas.js) se charge à la première ouverture ; sans elle, on choisit parmi ses exercices ou on écrit un nom. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const t = (cle, v) => texte(`exercices.${cle}`, v);
  const N = () => root.TitanNouvelle, B = () => root.TitanBibliotheque, M = () => root.TitanModeles, L = () => root.TitanExercices, cle = (nom) => root.TitanStructure.cle(nom);
  const FICHIERS = { TitanExercices: "/js/core/exercices.js?v=1", TitanSchemas: "/js/core/schemas.js?v=1", TitanExercicesFr: "/js/core/exercices-fr.js?v=1" };
  const GENRES = ["weighted", "bodyweight", "hold"];
  const charger = () => N().charger(FICHIERS);
  const muscle = (m) => root.TITAN_TEXTES.exercices.muscles[m] || "", materiel = (m) => root.TITAN_TEXTES.exercices.materiels[m] || "";
  const feuille = (o) => { const d = UI.feuille({ espace: "seance", ...o }); d.classList.add("titan"); return d; };

  /** Une ligne de la liste : { id, nom, muscle, materiel, genre, consigne, schema, aMoi }. */
  const aMoi = (e) => ({ id: `mine:${e.id}`, nom: e.name, muscle: e.muscle, materiel: e.equipment, genre: e.kind, consigne: e.note, schema: "", aMoi: true });
  function lister(q, { noms = [], corporel = false, filtre = "" } = {}) {
    const dit = cle(q), siens = B().etat().exercises.map(aMoi), vus = new Set(siens.map((e) => cle(e.nom)));
    const journal = noms.filter((n) => !vus.has(cle(n)) && vus.add(cle(n))).map((n) => L()?.parNom(n) || { id: "", nom: n });
    const miens = [...siens, ...journal.map((e, i) => ({ ...e, nom: noms.find((n) => L()?.parNom(n) === e) || e.nom, i }))].filter((e) => (!filtre || e.muscle === filtre) && ` ${cle(e.nom)}`.includes(` ${dit}`));
    const pris = new Set(miens.map((e) => cle(e.nom)));
    // Un sport au poids du corps montre d'abord ce qui se fait sans charge ; une recherche ouvre tout.
    const reste = (L()?.chercher(q, { muscle: filtre }) || []).filter((e) => !pris.has(cle(e.nom)) && (!corporel || dit || e.genre !== "weighted"));
    return { miens, reste, connu: !dit || [...siens, ...journal].some((e) => cle(e.nom) === dit) || Boolean(L()?.parNom(q)) };
  }
  const rangee = (e) => `<li class="avec-info">${UI.rangee({ titre: e.nom, detail: [muscle(e.muscle), materiel(e.materiel)].filter(Boolean).join(", "), action: true, chevron: false, attrs: { "data-exercice": e.id || "", "data-nom": e.nom } })}${e.id ? UI.boutonIcone({ icone: "info", nom: t("voir", { nom: e.nom }), attrs: { "data-voir": e.id } }) : ""}</li>`;
  function resultats(q, o) {
    const { miens, reste, connu } = lister(q, o), section = (titre, liste) => (liste.length ? `<section><h3 class="t-secondaire lettre">${ecrire(titre)}</h3><ul>${liste.map(rangee).join("")}</ul></section>` : "");
    const creer = q.trim() && !connu ? UI.rangee({ visuel: `<span class="sp">${UI.icone("plus")}</span>`, titre: t("creer", { nom: q.trim() }), action: true, chevron: false, attrs: { "data-creer": q.trim() } }) : "";
    return `${creer}${section(t("miens"), miens)}${section(t("bibliotheque"), reste)}${miens.length || reste.length || creer ? "" : `<p class="t-secondaire">${ecrire(t("aucun"))}</p>`}`;
  }
  const trouver = (id) => { const m = id.startsWith("mine:") ? B().exercice(id) : null; return m ? aMoi(m) : L()?.parId(id) || null; };

  /** choisir reçoit { name, ex, kind } : le nom qui part au journal, l'identifiant quand il est connu, et ce qui se compte. */
  function ouvrir({ titre = t("choisir"), corporel = false, noms = [], choisir }) {
    let filtre = "";
    const champs = `<div class="recherche">${UI.icone("search")}<input type="search" data-recherche maxlength="80" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="${esc(t("chercher"))}" aria-label="${esc(t("chercher"))}"></div>`;
    const puces = () => M().MUSCLES.map((m) => UI.filtre({ libelle: muscle(m), actif: filtre === m, attrs: { "data-muscle": m } })).join("");
    const d = feuille({ titre, contenu: `${champs}<div class="puces filtres" role="group" aria-label="${esc(t("muscle"))}" data-filtres>${puces()}</div><div class="sports" data-resultats></div>` });
    d.classList.add("pleine");
    const champ = d.querySelector("[data-recherche]"), liste = d.querySelector("[data-resultats]");
    const dessiner = () => { liste.innerHTML = resultats(champ.value, { noms, corporel, filtre }); };
    dessiner();
    champ.focus();
    charger().then(() => { if (d.open) dessiner(); }, () => { if (d.open) UI.message({ texte: t("indisponible") }); });
    const prendre = (e) => {
      d.close();
      choisir({ name: e.nom, ex: e.id || "", kind: corporel && e.genre === "weighted" ? "bodyweight" : e.genre || "" });
    };
    const parBouton = (b) => trouver(b.dataset.exercice) || { id: "", nom: b.dataset.nom };
    champ.addEventListener("input", () => { dessiner(); d.scrollTop = 0; });
    champ.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); if (champ.value.trim()) liste.querySelector("button")?.click(); } });
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (!b || b.closest("dialog") !== d) return;
      if (b.dataset.muscle) { filtre = filtre === b.dataset.muscle ? "" : b.dataset.muscle; d.querySelector("[data-filtres]").innerHTML = puces(); d.querySelector(`[data-muscle="${b.dataset.muscle}"]`).focus(); dessiner(); }
      else if (b.dataset.creer) creer({ nom: b.dataset.creer, corporel, fini: prendre });
      else if (b.dataset.voir) fiche(b.dataset.voir, { ajouter: prendre, change: () => { if (d.open) dessiner(); } });
      else if (b.dataset.exercice !== undefined) prendre(parBouton(b));
    });
    return d;
  }

  /** Le geste, ce qu'il travaille, sa consigne. */
  function fiche(id, { ajouter = null, change = () => {} } = {}) {
    const e = trouver(id);
    if (!e) return null;
    const dessin = root.TitanSchemas?.svg(e.schema, { titre: t("schema", { nom: e.nom }) }) || "";
    const d = feuille({ titre: e.nom, contenu: `<div class="fiche-exercice">${dessin}<p class="t-secondaire">${ecrire([muscle(e.muscle), materiel(e.materiel)].filter(Boolean).join(", "))}</p>${e.consigne ? `<p class="t-texte">${ecrire(e.consigne)}</p>` : ""}${e.aMoi ? `${UI.bouton({ libelle: t("changer"), genre: "second", attrs: { "data-changer": true } })}${UI.bouton({ libelle: t("supprimer"), genre: "danger", attrs: { "data-supprimer": true } })}` : ""}</div>`, pied: ajouter ? UI.bouton({ libelle: t("ajouter"), attrs: { "data-prendre": true } }) : "" });
    d.addEventListener("click", (ev) => {
      const b = ev.target instanceof Element ? ev.target.closest("button") : null;
      if (!b) return;
      if (b.dataset.prendre !== undefined) { d.close(); ajouter(e); }
      else if (b.dataset.changer !== undefined) { d.close(); creer({ sien: B().exercice(id), fini: change }); }
      else if (b.dataset.supprimer !== undefined) {
        const avant = B().exercice(id);
        B().changer({ do: "exercise_remove", id: avant.id });
        d.close(); change();
        UI.message({ texte: t("supprime"), action: { libelle: texte("commun.annuler"), faire: () => { B().changer({ do: "exercise", ...avant }, { retour: true }); change(); } } });
      }
    });
    return d;
  }

  /** Un exercice à soi. sien : celui que l'on modifie. */
  function creer({ nom = "", sien = null, corporel = false, fini }) {
    const v = sien ? { ...sien } : { id: root.crypto.randomUUID(), name: nom, muscle: "corps", equipment: "autre", kind: corporel ? "bodyweight" : "weighted", note: "" };
    const choix = (titre, champ, options, dire) => `<div class="champ-choix" role="group" aria-label="${esc(titre)}"><span class="t-secondaire" aria-hidden="true">${ecrire(titre)}</span><div class="puces">${options.map((o) => UI.filtre({ libelle: dire(o), actif: v[champ] === o, attrs: { "data-champ": champ, "data-v": o } })).join("")}</div></div>`;
    const reglages = () => `${choix(t("muscle"), "muscle", M().MUSCLES, muscle)}${choix(t("materiel"), "equipment", M().MATERIEL, materiel)}${choix(t("compte"), "kind", GENRES, (g) => root.TITAN_TEXTES.exercices.comptes[g])}`;
    const d = feuille({ titre: sien ? sien.name : t("creerTitre"), contenu: `<form class="reglages-seance" data-creation novalidate>${UI.champ({ id: "ex-nom", libelle: t("nom"), taille: "texte", clavier: "text", valeur: v.name, attrs: { maxlength: 80, "data-texte": "name" } })}<p class="t-secondaire erreur-saisie" role="alert" data-erreur></p><div class="reglages-seance" data-reglages>${reglages()}</div>${UI.champ({ id: "ex-note", libelle: t("note"), taille: "texte", clavier: "text", valeur: v.note, attrs: { maxlength: 200, "data-texte": "note" } })}${UI.bouton({ libelle: sien ? texte("saisie.valider") : t("ajouter"), envoi: true })}</form>` });
    d.addEventListener("input", (e) => { const c = e.target; if (c instanceof HTMLInputElement && c.dataset.texte) { v[c.dataset.texte] = c.value; d.querySelector("[data-erreur]").textContent = ""; } });
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-champ]") : null;
      if (!(b instanceof HTMLElement)) return;
      v[b.dataset.champ] = b.dataset.v;
      d.querySelector("[data-reglages]").innerHTML = reglages();
      d.querySelector(`[data-champ="${b.dataset.champ}"][data-v="${b.dataset.v}"]`)?.focus();
    });
    d.addEventListener("submit", (e) => {
      e.preventDefault();
      const non = B().changer({ do: "exercise", ...v }), prendre = { id: `mine:${v.id}`, nom: v.name.replace(/\s+/g, " ").trim(), genre: v.kind };
      if (non && non !== "plein") {
        d.querySelector("[data-erreur]").textContent = UI.insecables(non === "pris" ? texte("modeles.refus.exercicePris") : non === "appareil" ? texte("saisie.brouillon.plein") : texte("modeles.refus.sansNom"));
        return d.querySelector("#ex-nom").focus();
      }
      d.close();
      // La liste à soi est pleine : le nom sert quand même pour cette séance, comme avant.
      fini(non ? { ...prendre, id: "" } : prendre);
      if (non) UI.message({ texte: texte("modeles.refus.exercicePlein", { n: B().etat().limits.exercises }) });
    });
    return d;
  }

  const api = { FICHIERS, charger, lister, resultats, ouvrir, fiche, creer };
  root.TitanChoixExercice = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
