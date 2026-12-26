/* TITAN · Mes modèles (mission N2, écrans HUMAN DESIGN III) : la liste, la page d'un modèle et son éditeur, en feuilles au-dessus de
   « Nouvelle séance ». Ce qui se garde passe par js/app/bibliotheque.js ; le format est dans js/core/structure.js. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { ecrire, texte } = UI;
  const t = (cle, v) => texte(`modeles.${cle}`, v);
  const N = () => root.TitanNouvelle, B = () => root.TitanBibliotheque, SS = () => root.TitanSaisieStructure, St = () => root.TitanStructure, S_ = () => root.TitanSports, V = () => root.TitanSaisie, C = () => root.TitanChoixExercice;
  const num = (v) => { const n = Number(String(v ?? "").replace(",", ".")); return String(v ?? "").trim() && Number.isFinite(n) ? n : null; };
  const virgule = (v) => (v === null || v === undefined ? "" : String(v).replace(".", ","));
  const TRANSITION = "transition", SPORTS_A_CHARGES = ["strength", "bodyweight"];
  const compte = () => root.state?.user?.id || "";
  const feuille = (o) => { const d = UI.feuille({ espace: "seance", ...o }); d.classList.add("titan", "modeles"); return d; };
  const visuel = (sport) => (sport === TRANSITION || !sport ? `<span class="sp">${UI.icone("timer")}</span>` : UI.sport({ icone: S_().iconOf(sport), famille: S_().familyOf(sport) }));
  const premier = (s) => s.parts.find((p) => p.sport !== TRANSITION)?.sport || "";
  /** Le refus en clair. */
  const direRefus = (non) => (non === "appareil" ? texte("saisie.brouillon.plein") : non === "plein" ? t("refus.plein", { n: B().etat().limits.templates }) : non === "pris" ? t("refus.pris") : non === "sansNom" ? t("refus.sansNom") : t("refus.vide"));

  /* ---------- La liste ---------- */
  function listeHtml() {
    const { templates } = B().etat();
    if (!templates.length) return UI.vide({ phrase: t("vide") });
    return `<ul class="liste-modeles">${templates.map((m) => `<li>${UI.rangee({ visuel: visuel(premier(m.structure)), titre: m.title, detail: N().direModele(m.structure), complement: B().enAttente(m.id) ? t("attente") : "", action: true, attrs: { "data-m": m.id } })}</li>`).join("")}</ul>`;
  }
  let liste = null, hote = null;
  /** commencer(id) : la saisie ouvre ce modèle. Ailleurs que sur /training, la page de la saisie prend le relais. */
  function ouvrir({ commencer = null } = {}) {
    hote = commencer;
    const d = liste = feuille({ titre: t("titre"), contenu: `<div data-liste>${listeHtml()}</div>`, pied: UI.bouton({ libelle: t("creer"), genre: "second", icone: "plus", attrs: { "data-creer": true, "aria-haspopup": "dialog" } }), surFermeture: () => { if (liste === d) liste = null; } });
    d.classList.add("pleine");
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (!(b instanceof HTMLElement) || b.closest("dialog") !== d) return;
      if (b.dataset.creer !== undefined) nouveau();
      else if (b.dataset.m) page(b.dataset.m);
    });
    void B().accorder();
    return d;
  }
  function nouveau() {
    const { templates, limits } = B().etat();
    if (templates.length >= limits.templates) return void UI.message({ texte: direRefus("plein") });
    N().tous({ choisir: (sport) => editer({ structure: { v: 1, parts: [{ sport, blocks: [] }] }, titre: "" }) });
  }

  /* ---------- La page d'un modèle ---------- */
  const bloc = (b) => `<li><span class="t-ligne">${ecrire(b.kind === "effort" ? N().direEffort(b) : b.name)}</span><span class="t-secondaire">${ecrire([b.kind === "effort" ? "" : SS().direBloc(b), SS().direRepos(b)].filter(Boolean).join(", "))}</span></li>`;
  const partie = (p, seule) => `<section class="partie-modele">${seule ? "" : `<h3 class="t-section">${visuel(p.sport)}<span>${ecrire(SS().nom(p.sport))}</span></h3>`}${p.plan ? `<p class="t-texte">${ecrire(SS().direMesures(p.plan))}</p>` : ""}${p.blocks?.length ? `<ul class="blocs">${p.blocks.map(bloc).join("")}</ul>` : ""}</section>`;
  const pageHtml = (m) => `<div class="page-modele">${B().enAttente(m.id) ? `<p class="t-secondaire">${ecrire(t("attente"))}</p>` : ""}${m.structure.parts.map((p) => partie(p, m.structure.parts.length === 1)).join("")}
    <div class="actions-modele">${[["modifier", "edit"], ["prevoir", "calendar"], ["dupliquer", "copy"]].map(([a, i]) => UI.rangee({ visuel: `<span class="sp">${UI.icone(i)}</span>`, titre: t(a), action: true, chevron: false, attrs: { "data-faire": a } })).join("")}${UI.rangee({ visuel: `<span class="sp">${UI.icone("trash")}</span>`, titre: t("supprimer"), action: true, chevron: false, attrs: { "data-faire": "supprimer" } })}</div></div>`;
  function page(id) {
    const m = B().modele(id);
    if (!m) return null;
    const d = feuille({ titre: m.title, contenu: pageHtml(m), pied: UI.bouton({ libelle: t("commencer"), seance: true, icone: "play", attrs: { "data-faire": "commencer" } }) });
    d.dataset.modele = id;
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-faire]") : null, la = B().modele(id);
      if (!(b instanceof HTMLElement) || !la) return;
      const quoi = b.dataset.faire;
      if (quoi === "commencer") { d.close(); liste?.close(); commencer(id); }
      else if (quoi === "modifier") editer({ id, structure: la.structure, titre: la.title, fini: () => { d.close(); page(id); } });
      else if (quoi === "prevoir") prevoir(la);
      else if (quoi === "dupliquer") { d.close(); dupliquer(la); }
      else if (quoi === "supprimer") {
        d.close();
        B().changer({ do: "template_remove", id });
        UI.message({ texte: t("supprime"), action: { libelle: texte("commun.annuler"), faire: () => { const non = B().changer({ do: "template", ...la }, { retour: true }); if (non) UI.message({ texte: direRefus(non) }); } } });
      }
    });
    return d;
  }
  function commencer(id) {
    if (hote) return hote(id);
    try { root.sessionStorage.setItem("titan_duplicate_session", JSON.stringify({ ownerId: compte(), modele: id })); } catch { /* la page s'ouvre sur le choix du sport */ }
    root.location.assign("/training");
  }
  /** Le Planning reconnaît un modèle à son sport et à son nom, écrit dans la note de la séance prévue. */
  function prevoir(m) {
    const seul = m.structure.parts.length === 1 ? m.structure.parts[0].plan : null, min = St().compter(m.structure).min;
    const q = new URLSearchParams({ seance: "demain", sport: premier(m.structure), note: m.title, ...(min ? { minutes: String(Math.round(min)) } : {}), ...(seul?.km ? { km: String(seul.km) } : {}) });
    root.location.assign(`/prevoir?${q}`);
  }
  function dupliquer(m) {
    const max = root.TitanModeles.TITRE, base = t("copie", { nom: m.title.slice(0, max - 12) }), noms = new Set(B().etat().templates.map((x) => St().cle(x.title)));
    let titre = base;
    for (let n = 2; noms.has(St().cle(titre)); n++) titre = `${base} ${n}`;
    const id = root.crypto.randomUUID(), non = B().changer({ do: "template", id, title: titre, structure: m.structure });
    if (non) UI.message({ texte: direRefus(non) }); else page(id);
  }

  /* ---------- L'éditeur ---------- */
  const cellules = (s) => ({ reps: virgule(s?.reps ?? s?.s), kg: virgule(s?.kg) });
  function enBloc(b) {
    if (b.kind === "effort") { const s = b.sets[0].plan || {}; return { kind: "effort", name: b.name, fois: String(b.sets.length), n: virgule(s.m || (s.s % 60 === 0 ? s.s / 60 : s.s)), unite: s.m ? "m" : s.s % 60 === 0 ? "min" : "s", rest: virgule(b.rest), avant: b }; }
    const egales = St().groupes(b).length <= 1;
    return { kind: b.kind, name: b.name, ex: b.ex || "", variant: b.variant || "", rest: virgule(b.rest), chaque: !egales, series: String(b.sets.length), ...cellules(b.sets[0].plan), sets: b.sets.map((s) => cellules(s.plan)) };
  }
  const enEdition = ({ id = "", titre = "", structure }) => ({ id: id || root.crypto.randomUUID(), titre, parts: structure.parts.map((p) => ({ sport: p.sport, ...SS().enChamps(p.plan), blocs: (p.blocks || []).map(enBloc) })) });
  function deBloc(b) {
    const rest = num(b.rest), commun = { kind: b.kind, name: b.name, ...(b.ex ? { ex: b.ex } : {}), ...(b.variant ? { variant: b.variant } : {}), ...(rest !== null ? { rest } : {}) };
    if (b.kind === "effort") { const n = num(b.n), fois = Math.min(St().MAX.sets, Math.round(num(b.fois) || 0)); return n > 0 && fois > 0 ? { ...commun, sets: Array.from({ length: fois }, () => ({ plan: b.unite === "m" ? { m: n } : { s: b.unite === "min" ? Math.round(n * 60) : n } })) } : null; }
    const cible = (c) => ({ plan: { ...(num(c.reps) > 0 ? { [b.kind === "hold" ? "s" : "reps"]: num(c.reps) } : {}), ...(num(c.kg) > 0 ? { kg: num(c.kg) } : {}) } });
    const sets = b.chaque ? b.sets.map(cible) : Array.from({ length: Math.max(1, Math.min(St().MAX.sets, Math.round(num(b.series) || 1))) }, () => cible(b));
    return { ...commun, sets };
  }
  /** Le premier exercice sans cible, { nom, champ } : il disparaîtrait du modèle, alors l'éditeur le demande. */
  function sansCible(E) {
    for (const [k, p] of E.parts.entries()) for (const [j, b] of p.blocs.entries()) {
      if (b.kind === "effort" ? deBloc(b) : !b.chaque ? num(b.reps) > 0 : b.sets.every((s) => num(s.reps) > 0)) continue;
      const i = b.chaque ? b.sets.findIndex((s) => !(num(s.reps) > 0)) : -1;
      return { nom: b.name, champ: `#e-${k}-${j}-${b.kind === "effort" ? (num(b.fois) > 0 ? "n" : "fois") : i < 0 ? "reps" : `${i}-reps`}` };
    }
    return null;
  }
  function deEdition(E) {
    const parts = E.parts.map((p) => {
      const forme = p.sport === TRANSITION ? "" : S_().formOf(p.sport), min = SS().minutes(p), plan = { ...(min ? { min } : {}), ...(forme === "distance" && num(p.distance) > 0 ? { km: num(p.distance) } : {}), ...(forme === "swim" && num(p.meters) > 0 ? { m: num(p.meters) } : {}) };
      return { sport: p.sport, ...(Object.keys(plan).length ? { plan } : {}), blocks: p.blocs.map(deBloc).filter(Boolean) };
    });
    const s = St().nettoyer({ v: St().VERSION, parts });
    // Un modèle d'un seul sport sans exercice ni cible ne dit rien.
    return s && (s.parts.length > 1 || s.parts[0].plan || s.parts[0].blocks?.length) ? s : null;
  }

  const petit = (id, libelle, valeur, k, unite = "", clavier = "numeric") => UI.champ({ id, libelle, valeur, unite, clavier, attrs: { "data-e": k, enterkeyhint: "next" } });
  const ordre = (nom, k, j, quoi) => `${j ? UI.boutonIcone({ icone: "up", nom: t("monter", { nom }), attrs: { "data-act": `monter-${quoi}`, "data-p": k, "data-j": j } }) : ""}${UI.boutonIcone({ icone: "trash", nom: t("retirerSport", { sport: nom }), attrs: { "data-act": `retirer-${quoi}`, "data-p": k, "data-j": j } })}`;
  function blocHtml(b, k, j) {
    const id = `e-${k}-${j}`, c = `parts.${k}.blocs.${j}.`, effort = b.kind === "effort", nom = effort ? t("effortNom") : b.name, maintien = b.kind === "hold";
    const repos = petit(`${id}-repos`, t("repos"), b.rest, `${c}rest`, "s");
    const tete = `<header><h4 class="t-ligne" tabindex="-1" id="${id}">${ecrire(nom)}</h4>${ordre(nom, k, j, "bloc")}</header>`;
    if (effort) return `<section class="bloc" aria-labelledby="${id}">${tete}<div class="mesures">${petit(`${id}-fois`, t("fois"), b.fois, `${c}fois`)}${petit(`${id}-n`, t("effortEn"), b.n, `${c}n`, b.unite, "decimal")}${repos}</div><div class="puces" role="group" aria-label="${UI.esc(t("effortEn"))}">${[["m", "metres"], ["s", "secondes"], ["min", "minutes"]].map(([u, l]) => UI.filtre({ libelle: t(l), actif: b.unite === u, attrs: { "data-unite": u, "data-p": k, "data-j": j } })).join("")}</div></section>`;
    const cases = (v, chemin, ident, n = "") => `${petit(`${ident}-reps`, n ? t("serieNumero", { n }) : texte(maintien ? "saisie.secondes" : "direct.repetitions"), v.reps, `${chemin}reps`, maintien ? "s" : n ? "×" : "")}${petit(`${ident}-kg`, t("charge"), v.kg, `${chemin}kg`, "kg", "decimal")}`;
    return `<section class="bloc" aria-labelledby="${id}">${tete}${b.chaque ? `<ol class="chaque">${b.sets.map((s, i) => `<li>${cases(s, `${c}sets.${i}.`, `${id}-${i}`, i + 1)}${b.sets.length > 1 ? UI.boutonIcone({ icone: "minus", nom: texte("saisie.retirerSerie", { n: i + 1 }), attrs: { "data-act": "retirer-serie", "data-p": k, "data-j": j, "data-s": i } }) : ""}</li>`).join("")}</ol><div class="mesures">${repos}</div>${UI.bouton({ libelle: texte("saisie.ajouterSerie"), genre: "texte", petit: true, icone: "plus", attrs: { "data-act": "ajouter-serie", "data-p": k, "data-j": j } })}`
      : `<div class="mesures">${petit(`${id}-series`, t("series"), b.series, `${c}series`)}${cases(b, c, id)}${repos}</div>${UI.bouton({ libelle: t("chaque"), genre: "texte", petit: true, attrs: { "data-act": "chaque", "data-p": k, "data-j": j } })}`}</section>`;
  }
  function partieHtml(p, k, plusieurs) {
    const transition = p.sport === TRANSITION, forme = transition ? "" : S_().formOf(p.sport), charges = SPORTS_A_CHARGES.includes(forme), nom = SS().nom(p.sport), id = `ep-${k}`;
    const distance = forme === "distance" ? petit(`${id}-km`, t("distance"), p.distance, `parts.${k}.distance`, "km", "decimal") : forme === "swim" ? petit(`${id}-m`, t("distance"), p.meters, `parts.${k}.meters`, "m") : "";
    return `<section class="partie" aria-labelledby="${id}"><header>${visuel(p.sport)}<h3 class="t-section" id="${id}" tabindex="-1">${ecrire(nom)}</h3>${plusieurs ? ordre(nom, k, k, "partie") : ""}</header>
      ${p.blocs.map((b, j) => blocHtml(b, k, j)).join("")}${transition ? "" : UI.bouton({ libelle: charges ? texte(forme === "bodyweight" ? "saisie.ajouterMouvement" : "saisie.ajouterExercice") : t("effort"), genre: "second", icone: "plus", attrs: { "data-act": charges ? "ajouter-exercice" : "ajouter-effort", "data-p": k, ...(charges ? { "aria-haspopup": "dialog" } : {}) } })}
      <div class="mesures">${distance}${V().duree({ S: p }, { libelle: t("duree"), prefixe: `parts.${k}.`, secondes: transition, toujours: transition })}</div></section>`;
  }
  const editeurHtml = (E) => `<form data-edition novalidate>${UI.champ({ id: "e-titre", libelle: t("nom"), taille: "texte", clavier: "text", valeur: E.titre, gris: t("nomExemple"), attrs: { "data-e": "titre", maxlength: 60, enterkeyhint: "done" } })}<p class="t-secondaire erreur-saisie" role="alert" data-erreur></p>
    <div class="parties">${E.parts.map((p, k) => partieHtml(p, k, E.parts.length > 1)).join("")}</div>
    <div class="duo">${UI.bouton({ libelle: texte("commun.sport"), genre: "second", icone: "plus", attrs: { "data-act": "ajouter-sport", "aria-haspopup": "dialog", "aria-label": t("ajouterSport") } })}${E.parts[E.parts.length - 1].sport === TRANSITION ? "" : UI.bouton({ libelle: t("transition"), genre: "second", icone: "plus", attrs: { "data-act": "ajouter-transition", "aria-label": t("ajouterTransition") } })}</div></form>`;

  function editer({ id = "", structure, titre = "", fini = null }) {
    const E = enEdition({ id, structure, titre }), d = feuille({ titre: titre || t("creer"), contenu: `<div data-corps></div>`, pied: UI.bouton({ libelle: t("enregistrer"), attrs: { "data-act": "enregistrer" } }) });
    d.classList.add("pleine", "editeur");
    const corps = d.querySelector("[data-corps]"), depart = JSON.stringify(E), change = () => JSON.stringify(E) !== depart;
    const dessiner = (cible = "") => { UI.redessiner(corps, editeurHtml(E)); const el = cible && corps.querySelector(cible); if (el instanceof HTMLElement) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: "nearest" }); } };
    dessiner(titre ? "" : "#e-titre");
    // L'erreur se dit sous le champ qu'elle désigne.
    const erreur = (message, cible = "#e-titre") => {
      const p = d.querySelector("[data-erreur]"), el = d.querySelector(cible);
      (el.closest(".mesures, .chaque > li") || el.closest(".champ-mesure")).after(p);
      p.textContent = UI.insecables(message);
      el.focus();
    };
    function enregistrer() {
      const manque = E.titre.trim() ? sansCible(E) : null;
      if (manque) return erreur(t("refus.sansCible", { nom: manque.nom.toLocaleLowerCase("fr") }), manque.champ);
      const s = deEdition(E), non = !E.titre.trim() ? "sansNom" : !s ? "vide" : B().changer({ do: "template", id: E.id, title: E.titre, structure: s });
      if (non) return erreur(direRefus(non));
      d.close();
      UI.message({ texte: t("garde") });
      fini ? fini() : page(E.id);
    }
    // Des changements non gardés : la croix, Échap et le retour posent d'abord la question.
    async function quitter() {
      const r = await UI.demander({ titre: t("quitter.titre"), oui: t("quitter.garder"), non: t("quitter.jeter"), espace: "seance" });
      if (!d.open) return;
      if (r) enregistrer(); else if (r === false) d.close();
    }
    d.addEventListener("cancel", (e) => { if (e.target === d && change()) { e.preventDefault(); void quitter(); } });
    d.addEventListener("click", (e) => { if (e.target instanceof Element && e.target.closest("dialog") === d && e.target.closest("[data-fermer]") && change()) { e.stopImmediatePropagation(); void quitter(); } }, { capture: true });
    d.addEventListener("submit", (e) => { e.preventDefault(); enregistrer(); });
    d.addEventListener("input", (e) => {
      const c = e.target, k = c instanceof HTMLInputElement ? c.dataset.e || c.dataset.k : "";
      if (!k) return;
      const pas = k.split("."), dernier = pas.pop(), objet = pas.reduce((o, x) => o[x], E);
      objet[dernier] = c.value;
      d.querySelector("[data-erreur]").textContent = "";
    });
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (!(b instanceof HTMLElement) || b.closest("dialog") !== d) return;
      const k = Number(b.dataset.p), j = Number(b.dataset.j), p = E.parts[k], bl = p?.blocs[j];
      const monter = (liste, i) => { [liste[i - 1], liste[i]] = [liste[i], liste[i - 1]]; };
      if (b.dataset.unite) { bl.unite = b.dataset.unite; return dessiner(`[data-unite="${bl.unite}"][data-p="${k}"][data-j="${j}"]`); }
      switch (b.dataset.act) {
        case "enregistrer": return enregistrer();
        case "ajouter-exercice": {
          const sport = p.sport;
          return void C().ouvrir({ corporel: S_().formOf(sport) === "bodyweight", noms: [...new Set((root.state?.history || []).flatMap((l) => (l.details?.exercises || []).map((x) => x.name)).filter(Boolean))].slice(0, 30), choisir: ({ name, ex, kind }) => {
            p.blocs.push({ kind: kind || (S_().formOf(sport) === "bodyweight" ? "bodyweight" : "weighted"), name, ex, variant: "", rest: "90", chaque: false, series: "3", reps: "", kg: "", sets: [] });
            dessiner(`#e-${k}-${p.blocs.length - 1}-series`);
          } });
        }
        case "ajouter-effort": p.blocs.push({ kind: "effort", name: t("effortNom"), fois: "", n: "", unite: "m", rest: "" }); return dessiner(`#e-${k}-${p.blocs.length - 1}-fois`);
        case "chaque": bl.sets = Array.from({ length: Math.max(1, Math.min(St().MAX.sets, Math.round(num(bl.series) || 1))) }, () => ({ reps: bl.reps, kg: bl.kg })); bl.chaque = true; return dessiner(`#e-${k}-${j}-0-reps`);
        case "ajouter-serie": if (bl.sets.length < St().MAX.sets) bl.sets.push({ ...bl.sets[bl.sets.length - 1] }); return dessiner(`#e-${k}-${j}-${bl.sets.length - 1}-reps`);
        case "retirer-serie": bl.sets.splice(Number(b.dataset.s), 1); return dessiner(`#e-${k}-${j}`);
        case "monter-bloc": monter(p.blocs, j); return dessiner(`#e-${k}-${j - 1}`);
        case "retirer-bloc": p.blocs.splice(j, 1); return dessiner(`#ep-${k}`);
        case "monter-partie": monter(E.parts, k); return dessiner(`#ep-${k - 1}`);
        case "retirer-partie": E.parts.splice(k, 1); return dessiner(`#ep-${Math.max(0, k - 1)}`);
        case "ajouter-sport": if (E.parts.length < St().MAX.parts) N().tous({ choisir: (sport) => { E.parts.push({ sport, ...SS().enChamps(null), blocs: [] }); dessiner(`#ep-${E.parts.length - 1}`); } }); return;
        case "ajouter-transition": if (E.parts.length < St().MAX.parts) E.parts.push({ sport: TRANSITION, ...SS().enChamps(null), blocs: [] }); return dessiner(`#ep-${E.parts.length - 1}`);
      }
    });
    return d;
  }

  /** « Garder comme modèle » : un nom, et c'est gardé. id : le modèle d'où vient la séance ; le même nom le met à jour. */
  function garder({ structure, titre = "", id = "", fini = () => {} }) {
    const d = feuille({ titre: t("garder"), contenu: `<form data-garder novalidate>${UI.champ({ id: "modele-nom", libelle: t("nom"), taille: "texte", clavier: "text", valeur: titre, gris: t("nomExemple"), attrs: { maxlength: 60, enterkeyhint: "done" } })}<p class="t-secondaire erreur-saisie" role="alert" data-erreur></p>${UI.bouton({ libelle: t("enregistrer"), envoi: true })}</form>` });
    const champ = d.querySelector("#modele-nom"), dire = (message) => { d.querySelector("[data-erreur]").textContent = UI.insecables(message); champ.focus(); };
    champ.focus();
    champ.addEventListener("input", () => { d.querySelector("[data-erreur]").textContent = ""; });
    d.addEventListener("submit", (e) => {
      e.preventDefault();
      const nom = champ.value.replace(/\s+/g, " ").trim(), origine = B().modele(id), garde = origine && St().cle(origine.title) === St().cle(nom) ? id : root.crypto.randomUUID();
      const non = !nom ? "sansNom" : !structure ? "vide" : B().changer({ do: "template", id: garde, title: nom, structure });
      if (non) return dire(direRefus(non));
      d.close();
      UI.message({ texte: t("garde") });
      fini({ id: garde, titre: nom });
    });
    return d;
  }

  const api = { ouvrir, page, editer, garder, listeHtml, pageHtml, enEdition, deEdition, sansCible, editeurHtml, direRefus };
  root.TitanMesModeles = api;
  if (typeof module !== "undefined") module.exports = api;
  root.addEventListener?.("titan:library-updated", () => { const zone = liste?.querySelector("[data-liste]"); if (zone) UI.redessiner(zone, listeHtml()); });
  root.addEventListener?.("titan:account-changing", () => { document.querySelectorAll("dialog.modeles[open]").forEach((d) => /** @type {HTMLDialogElement} */ (d).close()); });
})(typeof window === "undefined" ? globalThis : window);
