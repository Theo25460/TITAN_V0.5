/* TITAN · Comparer deux versions d'un programme (HUMAN DESIGN III, lot L4 : PLA-01). La dernière étape de l'éditeur de programme : les
   nombres du planning actuel à côté des deux versions, chaque semaine à régler, une version à choisir, et de quoi annuler ce choix.
   Adresses : /prevoir?comparer=nouveau[&de=<programme>], ?comparer=<id>. js/core/block-scenario.js calcule, applique et annule. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, G = root.TitanProgramme;
  const { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`comparer.${cle}`, v);
  const F = () => root.TitanFormat, D = () => root.TitanData, N = () => root.TitanNouvelle, W = () => root.TitanWeekPlan, V = () => root.TitanPrevoir, BS = () => root.TitanBlockScenario, TB = () => root.TitanTrainingBlock;
  const VERSIONS = ["a", "b"], DUREES = [2, 3, 4, 6, 8], adresse = (id) => `/prevoir?comparer=${encodeURIComponent(id)}`;
  const majuscule = (s) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1), nomJour = (i) => majuscule(W().DAY_NAMES[i]);
  const duree = (x) => (x.sessions ? (x.minutes ? F().duration(x.minutes) : T("sansDuree", { n: x.unknown })) : T("aucune"));

  const REFUS = { WEEK_STARTED: "FINI", UNDO_CLOSED: "FINI", BAD_FROM: "FINI", BAD_START: "DEBUT", LIMIT: "LIMITE", TITLE_REQUIRED: "NOM", BASE_CHANGED: "CHANGE", CHANGED_SINCE: "CHANGE", OUTSIDE_BLOCK: "CHANGE", BLOCK_OVERLAP: "OCCUPE", APPLIED: "CHOISIE", ALREADY_APPLIED: "CHOISIE" };
  const faute = (e) => T(`erreurs.${REFUS[String(e?.message || "").replace("SCENARIO_", "")] || "NON"}`);

  /* ---------- Les vues ---------- */
  function nouvelleHtml(v, { faute: dit = "" } = {}) {
    return `<form class="pr-nouveau" novalidate><p class="t-corps">${ecrire(T("phrase"))}</p>
      <section class="pr-question" aria-labelledby="cp-q1"><h2 class="t-ligne" id="cp-q1">${ecrire(T("duree"))}</h2><div data-duree>${UI.choix({ nom: T("duree"), actif: String(v.count), options: DUREES.map((n) => ({ id: String(n), libelle: String(n) })) })}</div></section>
      ${UI.champ({ id: "cp-debut", libelle: T("debut"), valeur: v.start, type: "date", taille: "texte", clavier: "" })}
      ${UI.champ({ id: "cp-a", libelle: T("nomA"), valeur: v.a, gris: T("noms.a"), taille: "texte", clavier: "", attrs: { maxlength: 40, autocomplete: "off" } })}${UI.champ({ id: "cp-b", libelle: T("nomB"), valeur: v.b, gris: T("noms.b"), taille: "texte", clavier: "", attrs: { maxlength: 40, autocomplete: "off" } })}
      <p class="pv-erreur" data-erreur role="alert">${dit ? ecrire(dit) : ""}</p>${UI.bouton({ libelle: T("commencer"), envoi: true, attrs: { "data-commencer": true } })}</form>`;
  }

  function tableauHtml(c) {
    const p = c.plans, cols = ["active", "a", "b"], cellules = (lire) => cols.map((k) => `<td>${ecrire(String(lire(k)))}</td>`).join("");
    const ligne = (nom, lire, sport = "") => `<tr${sport ? "" : ' class="somme"'}><th scope="row">${sport ? UI.sport({ icone: root.TitanSports.iconOf(sport), famille: root.TitanSports.familyOf(sport) }) : ""}<span>${ecrire(nom)}</span></th>${cellules(lire)}</tr>`;
    return `<table class="pr-tableau"><thead><tr><td></td>${[T("actuel"), p.a.name, p.b.name].map((n) => `<th scope="col">${ecrire(n)}</th>`).join("")}</tr></thead><tbody>${c.rows.map((r) => ligne(N().nomCourt(r.sport), (k) => duree(r[k]), r.sport)).join("")}${ligne(T("total"), (k) => duree(p[k]))}${ligne(T("libres"), (k) => p[k].free)}${c.milestones.length ? ligne(T("deplacees"), (k) => (k === "active" ? 0 : c.moved[k])) : ""}${c.conflicts.active || c.conflicts.a || c.conflicts.b ? ligne(T("pris"), (k) => c.conflicts[k]) : ""}</tbody></table>`;
  }
  /** c : TitanBlockScenario.compare(). version : celle qu'on règle, « a » ou « b ». */
  function pageHtml(c, { version }) {
    const p = c.plans[version], choix = c.applied && !c.applied.undone ? c.applied : null, J = G.jourMois, passees = c.observed;
    const moyenne = passees?.weeks && passees.minutes ? Math.round(passees.minutes / passees.weeks) : 0;
    const semaines = p.weeks.map((w, i) => {
      const dispo = c.availability[i], pris = dispo.days ? dispo.days.filter((x) => !x).length : 0;
      return UI.rangee({ titre: T("semaine", { jour: J(w.week) }), detail: [w.sessions ? T("seances", { n: w.sessions }) : texte("programme.repos"), dispo.pause ? T("pause") : pris ? T("joursPris", { n: pris }) : ""].filter(Boolean).join(", "), complement: w.minutes ? F().duration(w.minutes) : "", action: !choix && w.week >= c.open, attrs: { "data-semaine": i, "aria-haspopup": choix || w.week < c.open ? null : "dialog" } });
    }).join("");
    const etapes = c.milestones.map((m) => UI.rangee({ visuel: G.signe("flag"), titre: m.title, detail: m[version] ? T("semaine", { jour: J(m[version]) }) : T("sansSemaine"), action: !choix, attrs: { "data-etape": m.id, "aria-haspopup": choix ? null : "dialog" } })).join("");
    const etat = choix ? `<div class="lig cp-choix">${G.signe("check")}<span class="c"><span class="t-ligne">${ecrire(T("choisie", { nom: choix.name }))}</span><span class="t-secondaire">${ecrire(T("depuis", { jour: J(choix.from) }))}</span></span>${UI.bouton({ libelle: texte("commun.annuler"), genre: "second", petit: true, attrs: { "data-annuler": true, "aria-label": T("annuler") } })}</div>`
      : c.applied?.undone ? `<div class="lig cp-choix"><span class="c"><span class="t-ligne">${ecrire(T("annulee"))}</span><span class="t-secondaire">${ecrire(T("annuleeDetail"))}</span></span></div>` : "";
    return `${etat}<div class="cp-nombres">${tableauHtml(c)}${moyenne ? `<p class="t-secondaire">${ecrire(T("recent", { n: passees.weeks, duree: F().duration(moyenne) }))}</p>` : ""}</div>
      <section class="pr-section cp-version" aria-label="${esc(p.name)}">${UI.segments({ nom: T("versions"), actif: version, vues: VERSIONS.map((k) => ({ id: k, libelle: c.plans[k].name })) })}<div>${semaines}</div>${etapes ? `<h2 class="t-ligne">${ecrire(T("etapes"))}</h2><div>${etapes}</div>` : ""}</section>
      ${choix ? "" : `<div class="pr-fin">${p.same ? `<p class="t-secondaire">${ecrire(T("pareille"))}</p>` : ""}${UI.bouton({ libelle: T("choisir", { nom: p.name }), inactif: p.same, attrs: { "data-choisir": version } })}${c.conflicts[version] ? UI.bouton({ libelle: T("adapter"), genre: "second", attrs: { "data-adapter": true } }) : ""}</div>`}`;
  }
  /** Ce que le choix va faire, en une à trois phrases. pv : l'aperçu de js/core/block-scenario.js. */
  function apercu(pv) {
    const change = pv.weeks.filter((w) => w.applies && w.changed), perdues = pv.exceptions.filter((e) => e.state === "gone").length;
    return [change.length ? texte("programme.changent", { n: change.length, jour: G.jourMois(change[0].week) }) : texte("programme.rien"), perdues ? T("perdues", { n: perdues }) : ""].filter(Boolean).map((x) => `<p class="t-texte">${ecrire(x)}</p>`);
  }
  /** Dans le Planning, sous une semaine que la version choisie remplit. suivi : TitanBlockScenario.followUp(). */
  const suiviHtml = (f) => (f && !f.undone ? UI.rangee({ visuel: G.signe("chart"), titre: T("choisie", { nom: f.name }), detail: f.title, href: adresse(f.id), attrs: { "data-suivi": true } }) : "");

  const api = { nouvelleHtml, pageHtml, apercu, suiviHtml, faute };
  root.TitanComparer = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  /* ---------- La page ---------- */
  const zone = document.getElementById("prevoir"), h1 = document.querySelector(".asc-page-head h1"), outils = document.querySelector("[data-outils]"), retour = document.querySelector("[data-retour]");
  const q = new URLSearchParams(location.search);
  if (!zone || !q.has("comparer")) return;
  let id = q.get("comparer") === "nouveau" ? "" : q.get("comparer") || "", version = "a", c = null, n = null, vus = "", occupe = false, panne = false;
  const aujourdhui = () => F().dateKey(new Date()), compte = () => D()?.owner(), prevu = () => root.state?.user?.schedule || {};
  const courant = (x) => Boolean(x) && c === x && x.compte === compte() && x.data === D() && x.epoque === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
  const feuilles = G.atelier(() => courant(c)), { ouvrir } = feuilles, o = () => ({ today: aujourdhui(), at: new Date().toISOString(), pauses: D().cadenceSettings().pauses });
  const lire = () => { try { const x = D().scenarioCompare(id); return BS().list(prevu()).some((s) => s.id === id) ? x : null; } catch { return null; } };
  function oublier() {
    c = null; n = null;
    feuilles.fermer();
    zone.setAttribute("aria-busy", "true");
    zone.innerHTML = UI.squelette({ nombre: 4 });
    if (outils) outils.innerHTML = "";
  }
  function adopter() {
    if (courant(c)) return c;
    oublier();
    if (!compte() || root.titanAccountTransition?.active) return null;
    c = { compte: compte(), data: D(), epoque: root.titanAccountTransition?.epoch };
    // Une comparaison appartient au compte d'avant : le nouveau retrouve son planning.
    if (vus && vus !== c.compte) { location.replace("/prevoir"); return null; }
    vus = c.compte;
    return c;
  }
  const programme = () => { try { return q.get("de") ? TB().view(prevu(), [], q.get("de"), { today: aujourdhui() }) : null; } catch { return null; } };
  function depart() {
    const premier = TB().firstOpen(prevu(), aujourdhui()), p = programme(), start = p && p.start > premier ? p.start : premier;
    const reste = p && G.ouvert(p) ? W().daysBetween(start, p.end) / 7 : 4;
    return { count: DUREES.filter((x) => x <= Math.max(2, Math.ceil(reste))).pop() || 2, start, a: "", b: "" };
  }
  function dessiner() {
    if (!adopter()) return;
    if (!String(c.compte).startsWith("guest_") && root.titanCloudHistoryLoadedAt === null && !D().logs().length) {
      // Le carnet ne vient pas : la phrase et « Réessayer », à la place d'un squelette sans fin.
      if (panne || !navigator.onLine) { UI.poser(zone, root.TitanPlanning.panneHtml(false)); zone.removeAttribute("aria-busy"); }
      return;
    }
    let titre = T("titre"), dos = q.get("de") ? `/prevoir?programme=${encodeURIComponent(q.get("de"))}` : "/prevoir", outil = "";
    if (id) {
      const x = lire();
      if (!x) { UI.message({ texte: T("disparue") }); id = ""; history.replaceState(history.state, "", "/prevoir?comparer=nouveau"); return dessiner(); }
      titre = x.title;
      if (x.base) dos = `/prevoir?programme=${encodeURIComponent(x.base)}`;
      if (x.applied && !x.applied.undone) version = x.applied.variant;
      outil = UI.boutonIcone({ icone: "more", nom: T("menu"), attrs: { "data-menu": true, "aria-haspopup": "dialog" } });
      UI.poser(zone, pageHtml(x, { version }));
    } else {
      n = n || depart();
      if (!zone.querySelector("form")) UI.poser(zone, nouvelleHtml(n));
    }
    if (h1) h1.innerHTML = ecrire(titre);
    retour?.setAttribute("href", dos);
    if (outils) UI.poser(outils, outil);
    zone.dataset.vue = "programme";
    zone.removeAttribute("aria-busy");
  }
  /** Écrit ce que rend js/core/block-scenario.js ; un refus se dit et rien ne change. */
  function garder(faire, fait = "") {
    let r;
    try { r = faire(prevu()); D().scenarioSave(r.schedule); } catch (e) { UI.message({ texte: faute(e) }); return null; }
    if (fait) UI.message({ texte: fait });
    dessiner();
    return r;
  }
  function commencer() {
    const f = zone.querySelector("form"), jour = G.valeur(f, "cp-debut"), premier = TB().firstOpen(prevu(), aujourdhui()), lundi = /^\d{4}-\d{2}-\d{2}$/.test(jour) ? W().weekOf(jour) : "";
    if (!lundi || W().addDays(lundi, 6) < premier) return G.marquer(f, "cp-debut", T("erreurs.DEBUT"));
    const start = lundi < premier ? premier : lundi, p = programme();
    let r;
    try { r = BS().create(prevu(), { title: p?.title || T("titreSeul", { jour: G.jourMois(aujourdhui()) }), count: n.count, start, names: { a: G.valeur(f, "cp-a") || T("noms.a"), b: G.valeur(f, "cp-b") || T("noms.b") } }, o()); } catch (e) { return G.marquer(f, "cp-debut", faute(e)); }
    D().scenarioSave(r.schedule);
    id = r.scenario.id; version = "a"; n = null;
    history.replaceState(history.state, "", adresse(id));
    dessiner(); scrollTo(0, 0);
  }

  /** Une semaine d'une version : ses sept jours, à changer un par un, pour elle seule ou pour toutes ; et les jours pris. */
  function semaine(x, i) {
    let toutes = false;
    const jours = () => lire()?.plans[version].weeks[i].days || [], lue = (d) => { const m = root.TitanPrevision.lireMesure(d); return [N().nomCourt(d.sport), m.km ? F().distance(m.km) : "", d.minutes ? F().duration(d.minutes) : "", m.note].filter(Boolean).join(", "); };
    const rangs = () => jours().map((d, j) => UI.rangee({ visuel: d ? G.visuel(d.sport) : G.signe("plus"), titre: nomJour(j), detail: d ? lue(d) : texte("programme.repos"), action: true, attrs: { "data-jour": j } })).join("");
    ouvrir({
      titre: T("semaine", { jour: G.jourMois(x.weeks[i]) }),
      contenu: `<p class="t-secondaire">${ecrire(x.plans[version].name)}</p><div data-jours>${rangs()}</div>${UI.interrupteur({ libelle: T("toutes"), detail: T("toutesDetail"), attrs: { "data-toutes": true } })}${UI.rangee({ visuel: G.signe("calendar"), titre: T("disponibles"), action: true, attrs: { "data-pris": true, "aria-haspopup": "dialog" } })}`,
      surClic: (b, d) => {
        toutes = d.querySelector("[data-toutes]")?.checked;
        if (b.hasAttribute("data-pris")) { d.addEventListener("close", () => requestAnimationFrame(() => { if (courant(c)) pris(lire(), i); }), { once: true }); return d.close(); }
        if (!b.dataset.jour) return;
        const j = Number(b.dataset.jour), avant = jours()[j], m = avant ? root.TitanPrevision.lireMesure(avant) : null;
        V().ouvrir({ titre: nomJour(j), sansJour: true, sansRepetition: true, retirable: Boolean(avant), ...(avant ? { sport: avant.sport, minutes: avant.minutes, km: m.km, note: m.note } : {}), surChoix: (v) => {
          if (!garder((s) => BS().setDay(s, id, { variant: version, week: toutes ? "all" : i, day: j, value: v ? { sport: v.sport, ...root.TitanPrevision.ecrireMesure(v) } : null }, o())) || !d.open) return;
          d.querySelector("[data-jours]").innerHTML = rangs();
          /** @type {HTMLElement | null} */ (d.querySelector(`[data-jour="${j}"]`))?.focus();
        } });
      },
    });
  }
  /** Les jours où la personne ne peut pas, ou une semaine de pause. */
  function pris(x, i) {
    if (!x) return;
    const a = x.availability[i], libres = a.days ? [...a.days] : Array(7).fill(true);
    const jours = () => W().DAY_NAMES.map((nom, j) => `<button type="button" class="puce${libres[j] ? "" : " on"}" aria-pressed="${!libres[j]}" data-pris-jour="${j}"><span aria-hidden="true">${esc(majuscule(nom).slice(0, 3))}</span><span class="hors-ecran">${esc(nom)}</span></button>`).join("");
    const finir = (d) => { const pause = d.querySelector("[data-pause]").checked; d.close(); garder((s) => BS().setAvailability(s, id, { week: i, days: libres, pause }, o()), T("gardee")); };
    ouvrir({
      titre: T("disponibles"),
      contenu: `<p class="t-secondaire">${ecrire(T("disponiblesAide"))}</p><div class="puces" data-jours>${jours()}</div>${UI.interrupteur({ libelle: T("semainePause"), coche: a.pause, attrs: { "data-pause": true } })}`,
      pied: UI.bouton({ libelle: texte("programme.enregistrer"), attrs: { "data-valider": true } }),
      surClic: (b, d) => {
        if (b.hasAttribute("data-valider")) return finir(d);
        if (!b.dataset.prisJour) return;
        const j = Number(b.dataset.prisJour);
        libres[j] = !libres[j];
        b.classList.toggle("on", !libres[j]); b.setAttribute("aria-pressed", String(!libres[j]));
      },
    });
  }
  async function etape(x, quoi) {
    const m = x.milestones.find((y) => y.id === quoi), ici = c;
    const r = await UI.choisir({ titre: T("etapeSemaine"), actif: m[version] ? String(x.weeks.indexOf(m[version])) : "", espace: "planning", options: x.weeks.map((w, i) => ({ id: String(i), libelle: T("semaine", { jour: G.jourMois(w) }) })) });
    if (r !== null && courant(ici)) garder((s) => BS().placeMilestone(s, id, { variant: version, milestone: quoi, week: Number(r) }, o()), T("gardee"));
  }
  /** Montre ce que le choix, ou son annulation, va faire ; puis l'écrit. */
  async function confirmer(faire, { titre, oui, fait }) {
    if (occupe) return;
    const ici = c;
    let vu;
    try { vu = faire(prevu()); } catch (e) { return UI.message({ texte: faute(e) }); }
    occupe = true;
    try { if (await UI.demander({ titre, details: apercu(vu.preview).join(""), oui, espace: "planning" }) && courant(ici)) garder(faire, fait); } finally { occupe = false; }
  }
  async function choisir(x) {
    const ici = c, possibles = x.weeks.filter((w) => w >= x.open), nom = x.plans[version].name;
    if (!possibles.length) return UI.message({ texte: T("erreurs.FINI") });
    const from = possibles.length === 1 ? possibles[0] : await UI.choisir({ titre: T("choisirDepuis"), actif: "", espace: "planning", options: possibles.map((w) => ({ id: w, libelle: majuscule(G.jourMois(w)) })) });
    if (!from || !courant(ici)) return;
    await confirmer((s) => BS().apply(s, D().logs(), id, { variant: version, from }, o()), { titre: T("choisir", { nom }), oui: T("choisir", { nom }), fait: T("appliquee") });
  }
  async function menu(x) {
    const ici = c, a = x.plans.a.name, b = x.plans.b.name, libre = !x.applied || x.applied.undone;
    const r = await UI.choisir({ titre: x.title, actif: "", espace: "planning", options: [{ id: "nom-a", libelle: T("renommer", { nom: a }) }, { id: "nom-b", libelle: T("renommer", { nom: b }) }, ...(libre ? [{ id: "ab", libelle: T("copier", { de: a, vers: b }) }, { id: "ba", libelle: T("copier", { de: b, vers: a }) }, { id: "retirer", libelle: T("retirer") }] : [])] });
    if (!r || !courant(ici)) return;
    if (r === "ab" || r === "ba") return void garder((s) => BS().copyVariant(s, id, { from: r[0], to: r[1] }, o()), T("copiee"));
    if (r === "retirer") {
      if (!(await UI.demander({ titre: T("retirerTitre"), phrase: T("retirerTexte"), oui: texte("programme.oter"), danger: true, espace: "planning" })) || !courant(ici)) return;
      let res;
      try { res = BS().discard(prevu(), id, o()); } catch (e) { return UI.message({ texte: faute(e) }); }
      D().scenarioSave(res.schedule);
      return location.assign(x.base ? `/prevoir?programme=${encodeURIComponent(x.base)}` : "/prevoir?programmes");
    }
    const k = r.slice(-1), finir = (d) => { const nom = G.valeur(d, "cp-nom"); if (!nom) return G.marquer(d, "cp-nom", T("erreurs.NOM")); d.close(); garder((s) => BS().rename(s, id, { variant: k, name: nom }, o()), T("gardee")); };
    ouvrir({
      titre: T("renommer", { nom: x.plans[k].name }), contenu: `<form class="pr-forme" novalidate>${UI.champ({ id: "cp-nom", libelle: texte("programme.nom"), valeur: x.plans[k].name, taille: "texte", clavier: "", attrs: { maxlength: 40, autocomplete: "off" } })}<p class="pv-erreur" data-erreur role="alert"></p></form>`,
      pied: UI.bouton({ libelle: texte("programme.enregistrer"), attrs: { "data-valider": true } }), surClic: (e, d) => { if (e.hasAttribute("data-valider")) finir(d); }, surEnvoi: finir,
    });
  }

  zone.addEventListener("titan:vue", (e) => { version = /** @type {CustomEvent} */ (e).detail.vue === "b" ? "b" : "a"; if (id && adopter()) { dessiner(); /** @type {HTMLElement | null} */ (zone.querySelector(`[data-vue="${version}"]`))?.focus(); } });
  zone.addEventListener("titan:choix", (e) => { if (n) n.count = Number(/** @type {CustomEvent} */ (e).detail.choix); });
  zone.addEventListener("submit", (e) => { e.preventDefault(); if (adopter() && !id) commencer(); });
  document.addEventListener("click", (e) => {
    const b = e.target instanceof Element ? e.target.closest("[data-relire], [data-semaine], [data-etape], [data-choisir], [data-adapter], [data-annuler], [data-menu]") : null;
    if (!(b instanceof HTMLButtonElement) || !(zone.contains(b) || outils?.contains(b)) || !adopter()) return;
    if ("relire" in b.dataset) { panne = false; oublier(); return void root.syncWithSupabase?.().catch(() => {}); }
    if (!id) return;
    const x = lire(), d = b.dataset;
    if (!x) return dessiner();
    if (d.semaine) return semaine(x, Number(d.semaine));
    if (d.etape) return void etape(x, d.etape);
    if ("choisir" in d) return void choisir(x);
    if ("adapter" in d) return void garder((s) => BS().fit(s, id, { variant: version, week: "all" }, o()), T("adaptee"));
    if ("annuler" in d) return void confirmer((s) => BS().undo(s, D().logs(), id, o()), { titre: T("annulerTitre"), oui: T("annuler"), fait: T("annulee") });
    if ("menu" in d) return void menu(x);
  });
  root.addEventListener("titan:account-changing", oublier);
  root.addEventListener("titan:history-error", () => { panne = true; });
  for (const ev of ["titan:account-changed", "titan:history-updated", "titan:history-error", "pageshow"]) root.addEventListener(ev, () => dessiner());
  document.addEventListener("visibilitychange", () => { if (!document.hidden) dessiner(); });
  const partir = () => { root.TitanSports?.ensure?.(); dessiner(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(partir, 0)); else setTimeout(partir, 0);
})(typeof window === "undefined" ? globalThis : window);
