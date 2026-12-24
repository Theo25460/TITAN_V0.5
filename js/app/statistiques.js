/* TITAN · Progrès, Statistiques (HUMAN DESIGN III, lot L3 : PRO-02 à PRO-15, PRO-30, PRO-37). Trois réponses, quatre totaux, et le
   reste à un toucher : Comparer et Bilan (TITAN+), les autres mesures, partager une période. Les nombres viennent de
   js/core/reponses.js, les phrases et les courbes de js/app/progres.js. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, V = root.TitanProgres, R = root.TitanReponses;
  const { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`progres.${cle}`, v);
  const F = () => root.TitanFormat, SP = () => root.TitanSports, D = () => root.TitanData, P = () => root.TitanProgress;
  const logs = () => root.state?.history || [];
  const compte = () => root.state?.user?.id || "";
  const demande = new URLSearchParams(location.search);
  const PAGES = ["pas", "discipline", "moments"];
  const mesure = PAGES.includes(demande.get("mesure")) || R.MESURES.includes(demande.get("mesure")) ? demande.get("mesure") : "";

  const page = document.getElementById("contenu"), zone = document.getElementById("statistiques");
  /** @type {any} */
  let filtre = null, proprietaire = null, faits = null;

  /* ---------- Le filtre ---------- */
  /** L'adresse choisit une fois, puis redevient simple : la suite est gardée par compte. */
  function lire() {
    if (proprietaire === compte() && filtre) return;
    const premiere = proprietaire === null;
    proprietaire = compte();
    filtre = V.lireFiltre(compte(), premiere ? location.search : "");
    if (!premiere || !(demande.has("sport") || demande.has("periode"))) return;
    V.garderFiltre(compte(), filtre);
    demande.delete("sport"); demande.delete("periode");
    history.replaceState(history.state, "", `${location.pathname}${demande.size ? `?${demande}` : ""}${location.hash}`);
  }
  function changer(choix) {
    filtre = V.garderFiltre(compte(), choix);
    rendre();
  }
  function choisir(quoi) {
    const sport = quoi === "sport";
    const options = sport
      ? [{ id: "", libelle: T("tousSports"), visuel: UI.sport({ icone: "layers" }) }, ...R.sports(logs()).map((s) => ({ id: s.sport, libelle: s.nom, visuel: UI.sport({ icone: SP().iconOf(s.sport), famille: s.famille }) }))]
      : R.PERIODES.map((id) => ({ id, libelle: T(`periodes.${id}`) }));
    const d = UI.feuille({ titre: T(sport ? "choisirSport" : "choisirPeriode"), contenu: UI.choix({ nom: T(sport ? "choisirSport" : "choisirPeriode"), options, actif: sport ? filtre.sport || "" : filtre.periode, liste: true }),
      surFermeture: () => zone.querySelector(`[data-filtre="${quoi}"]`)?.focus({ preventScroll: true }) });
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-choix]") : null;
      if (!(b instanceof HTMLElement)) return;
      changer(sport ? { sport: b.dataset.choix || null } : { periode: b.dataset.choix });
      d.close();
    });
  }

  /* ---------- L'écran ---------- */
  /** Seulement quand les séances de cet appareil ne sont pas toutes là : sinon, silence. */
  function couverture() {
    const c = root.TitanHistoryWindow?.describe?.(root.titanHistoryCoverageOf?.(compte()), { online: navigator.onLine, loading: root.titanHistoryLoading === true });
    return c && c.state !== "complete" ? UI.bandeau({ texte: T("partielle"), attrs: { "data-coverage": c.state } }) : "";
  }
  function ecran() {
    faits = R.construire(logs(), { ...filtre, now: new Date() });
    if (!R.sports(logs()).length) return couverture() + V.vide(faits);
    const etiquettes = V.etiquettes(filtre);
    if (!faits.reponses.length) return `${couverture()}${etiquettes}${V.vide(faits)}`;
    const plus = (cle, attr) => `<button type="button" class="bt c" aria-haspopup="dialog" ${attr}>${ecrire(T(cle))} <span class="repere-plus">${ecrire(T("titanPlus"))}</span></button>`;
    return `${couverture()}${etiquettes}<div class="pg-courbes">${V.courbes(faits, { tableau: false })}</div>
      <section class="pg-totaux" aria-label="${esc(T("totaux"))}">${V.totaux(faits, V.totauxChoisis(faits, V.lireTotaux(compte())))}${UI.boutonIcone({ icone: "settings", nom: T("choisirTotaux"), attrs: { "data-choisir-totaux": true, "aria-haspopup": "dialog" } })}</section>
      <div class="pg-suite">${plus("comparer", "data-comparer")}${plus("bilan", "data-bilan")}${UI.bouton({ libelle: T("autres"), genre: "second", attrs: { "data-autres": true, "aria-haspopup": "dialog" } })}</div>`;
  }
  function rendre() {
    if (!zone || !root.state?.user) return;
    lire();
    const actif = document.activeElement, garde = actif && zone.contains(actif) ? ["data-filtre", "data-valeurs", "data-comparer", "data-bilan", "data-autres", "data-choisir-totaux"].map((a) => (actif.hasAttribute(a) ? `[${a}${actif.getAttribute(a) ? `="${actif.getAttribute(a)}"` : ""}]` : "")).find(Boolean) : "";
    zone.innerHTML = mesure ? pageMesure() : ecran();
    zone.setAttribute("aria-busy", "false");
    if (garde) zone.querySelector(garde)?.focus({ preventScroll: true });
  }

  const valeurs = (id) => {
    const r = faits?.reponses.find((x) => x.id === id);
    if (r) UI.feuille({ titre: V.phrase(r, faits).titre, contenu: V.tableau(r, faits) });
  };

  function choisirTotaux() {
    const pris = new Set(V.totauxChoisis(faits, V.lireTotaux(compte())));
    const liste = () => V.TOTAUX.map((id) => UI.interrupteur({ libelle: T(`nomTotal.${id}`), coche: pris.has(id), inactif: pris.size > 3 && !pris.has(id), attrs: { "data-un-total": id, role: "checkbox" } })).join("");
    const d = UI.feuille({ titre: T("choisirTotaux"), contenu: `<p class="t-secondaire">${ecrire(T("quatreChiffres"))}</p><div data-liste>${liste()}</div>` });
    d.addEventListener("change", (e) => {
      const c = /** @type {HTMLInputElement} */ (e.target), id = c.dataset.unTotal;
      if (!id) return;
      if (c.checked) pris.add(id); else pris.delete(id);
      for (const x of d.querySelectorAll("[data-un-total]")) /** @type {HTMLInputElement} */ (x).disabled = pris.size > 3 && !pris.has(/** @type {HTMLElement} */ (x).dataset.unTotal);
      V.garderTotaux(compte(), [...pris]);
      rendre();
    });
  }

  function autres() {
    const plus = [{ id: "pas" }, ...(root.TitanDisciplineAnalysisView ? [{ id: "discipline" }] : []), { id: "moments" }];
    UI.feuille({ titre: T("autres"), contenu: `<nav aria-label="${esc(T("autres"))}">${V.autresMesures(logs(), { ...filtre, now: new Date(), plus })}</nav>` });
  }

  /* ---------- La page d'une mesure ---------- */
  function tete() {
    if (!mesure) {
      const outils = page.querySelector("[data-outils]");
      if (outils) outils.innerHTML = UI.boutonIcone({ icone: "share", nom: T("partager"), attrs: { "data-partager": true, "aria-haspopup": "dialog" } });
      return;
    }
    page.dataset.vue = "mesure";
    page.querySelector("header").classList.add("fille");
    page.querySelector("h1").textContent = T(`mesure.${mesure}`);
    page.querySelector("header").insertAdjacentHTML("afterbegin", UI.boutonIcone({ icone: "chevronLeft", nom: T("retour"), href: "/stats", attrs: { "data-retour": true } }));
    document.title = `${T(`mesure.${mesure}`)}, Progrès — TITAN`;
  }
  function pageMesure() {
    if (mesure === "pas") return pagePas();
    if (mesure === "discipline") return root.TitanDisciplineAnalysisView?.html() || UI.vide({ phrase: T("momentsVide") });
    if (mesure === "moments") return pageMoments();
    const m = R.mesure(logs(), mesure, { ...filtre, now: new Date() }), f = { ...filtre, ...m, famille: filtre.sport ? SP().familyOf(filtre.sport) : null, forme: null };
    const corps = m.valeurs.some((v) => v > 0) ? `${V.dessin(m, f, { tableau: false })}${V.tableau(m, f)}` : UI.vide({ phrase: T("mesureVide", { periode: T(`surPeriode.${filtre.periode}`) }) });
    return `${couverture()}${V.etiquettes(filtre)}<section class="reponse">${corps}</section>`;
  }
  function pageMoments() {
    const liste = root.TitanCareer.build(logs(), { range: "all" }).milestones;
    if (!liste.length) return UI.vide({ phrase: T("momentsVide") });
    return `<ol class="pg-moments">${liste.map((m) => `<li class="pg-moment" data-moment><span class="t-ligne">${ecrire(m.title)}</span><time class="t-secondaire" datetime="${esc(F().dateKey(m.date))}">${ecrire(F().relativeDay(m.date))}</time></li>`).join("")}</ol>`;
  }

  /* Les pas : un nombre par jour, celui que le serveur garde. 400 jours au plus par demande. */
  const JOURS = 399;
  let pas = { etat: "", jours: [], pour: "" };
  const invite = () => D().isGuest();
  async function lirePas() {
    const pour = compte(), client = root.titanClient, epoque = root.titanAccountTransition?.epoch;
    if (invite() || !client || (pas.pour === pour && pas.etat)) return;
    pas = { etat: "lecture", jours: [], pour };
    const actuel = () => pour === compte() && client === root.titanClient && epoque === root.titanAccountTransition?.epoch;
    let jours = null;
    try {
      const { data, error } = await client.rpc("titan_daily_activity_v1", { p_from: F().dateKey(F().addDays(new Date(), -JOURS)), p_to: F().dateKey(new Date()) });
      if (!error && Array.isArray(data)) jours = data.filter((d) => Number(d.steps) > 0).map((d) => ({ jour: new Date(`${d.day}T12:00:00`), pas: Number(d.steps) }));
    } catch { /* dit à l'écran */ }
    if (!actuel()) return;
    pas = { etat: jours ? "lu" : "erreur", jours: jours || [], pour };
    rendre();
  }
  function pagePas() {
    const etiquettes = `<div class="puces">${UI.filtre({ libelle: T(`periodes.${filtre.periode}`), choix: true, attrs: { "data-filtre": "periode" } })}</div>`;
    const source = UI.bouton({ libelle: T("pasSource"), genre: "second", href: "/reglages#sources" });
    if (invite()) return UI.vide({ phrase: T("pasCompte"), bouton: { libelle: texte("import.creer"), href: "/login?mode=signup&next=%2Fstats%3Fmesure%3Dpas" } });
    if (pas.etat === "erreur") return `${etiquettes}<p class="t-texte" role="alert">${ecrire(T("pasErreur"))}</p>`;
    if (pas.etat !== "lu") { lirePas(); return `${etiquettes}${UI.squelette()}`; }
    // Les mêmes périodes que les séances ; chaque barre est la moyenne des jours qui ont un nombre.
    const m = R.mesure(logs(), "seances", { periode: filtre.periode, now: new Date() }), tranches = m.tranches.filter((t) => t.fin.getTime() > Date.now() - JOURS * 86400000);
    const par = tranches.map((t) => pas.jours.filter((j) => j.jour >= t.debut && j.jour < t.fin).map((j) => j.pas)), tous = par.flat();
    if (!tous.length) return `${etiquettes}${UI.vide({ phrase: T("pasRien"), bouton: { libelle: T("pasSource"), genre: "second", href: "/reglages#sources" } })}`;
    const moyenne = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0), format = (v) => T("pasUnite", { n: F().number(v) });
    const f = { ...m, tranches }, valeursPas = par.map(moyenne), phrase = T("pasMoyenne", { n: F().number(moyenne(tous)) }), noms = V.libelles(f);
    return `${etiquettes}<section class="reponse">${UI.barres({ phrase, valeurs: valeursPas, libelles: noms, reperes: V.reperes(f), moyenne: moyenne(tous), format, tableau: false })}
      <p class="t-secondaire">${ecrire(T("pasTotal", { n: F().number(tous.reduce((a, b) => a + b, 0)), jour: tranches[0].debut.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) }))}</p>
      ${V.lignesValeurs(phrase, noms.map((nom, k) => [nom, valeursPas[k] ? format(valeursPas[k]) : T("rien")]).reverse())}</section>${source}`;
  }

  /* ---------- Partager une période : la semaine, le mois ou l'année, avec ses chiffres ---------- */
  const PERIODES = [["week", "vueSemaine"], ["month", "vueMois"], ["year", "vueAnnee"]];
  const LOIN = { week: 520, month: 24, year: 10 };
  const rapport = (periode, recul) => root.TitanMonthReport.build(logs(), { period: periode, offset: recul, minutesOf: (l) => P().minutesOf(l), label: (s) => SP().label(s),
    recordsOf: (de, a) => P().newRecords(logs(), de, a).filter((r) => r.kind !== "duration") });
  function partager(depart = "week", decalage = 0) {
    const etat = { periode: depart, recul: decalage };
    const nom = (m) => (etat.periode === "week" && !etat.recul ? T("cetteSemaine") : etat.periode === "week" ? T("semaineDu", { jour: m.from.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) }) : m.label);
    const contenu = () => {
      const m = rapport(etat.periode, etat.recul), au = new Date(m.to.getTime() - 1);
      const distance = m.distanceKm ? [["distance", F().distance(m.distanceKm)]] : [];
      const chiffres = [[T("total.seances", { n: m.sessions }), F().number(m.sessions)], [T("total.jours", { n: m.activeDays }), F().number(m.activeDays)], [T("total.temps"), V.valeur("min", m.minutes)], ...distance.map(([k, v]) => [T(`total.${k}`), v])];
      const sports = m.sports.slice(0, 5).map((s) => UI.rangee({ visuel: UI.sport({ icone: SP().iconOf(s.sport), famille: SP().familyOf(s.sport) }), titre: s.label, detail: T("seances", { n: s.sessions }), complement: s.distanceKm ? F().distance(s.distanceKm) : V.valeur("min", s.minutes) })).join("");
      const records = m.records.map((r) => UI.rangee({ visuel: UI.icone("star"), titre: r.label, detail: SP().label(r.sport), complement: F().recordValue(r.unit, r.value) })).join("");
      return `${UI.segments({ nom: T("partager"), vues: PERIODES.map(([id, cle]) => ({ id, libelle: T(cle) })), actif: etat.periode })}
        <div class="pg-periode">${UI.boutonIcone({ icone: "chevron", nom: T("avant"), attrs: { "data-recul": 1 } })}<h3 class="t-section">${ecrire(nom(m))}</h3>${etat.recul ? UI.boutonIcone({ icone: "chevron", nom: T("apres"), attrs: { "data-recul": -1 } }) : '<span class="ib" aria-hidden="true"></span>'}</div>
        ${m.sessions ? `<dl class="totaux">${chiffres.map(([titre, v]) => `<div><dd class="n t-chiffre">${ecrire(v)}</dd><dt class="t-secondaire">${ecrire(titre)}</dt></div>`).join("")}</dl>${sports}${records ? `<h4 class="t-ligne">${ecrire(T("records"))}</h4>${records}` : ""}
        ${UI.rangee({ titre: T("voirSeances", { n: m.sessions }), href: `/journal?du=${F().dateKey(m.from)}&au=${F().dateKey(au)}` })}` : `<p class="t-texte">${ecrire(T("sansSeance"))}</p>`}`;
    };
    const d = UI.feuille({ titre: T("partager"), contenu: `<div data-corps>${contenu()}</div>`, pied: UI.bouton({ libelle: T("partagerImage"), icone: "share", attrs: { "data-image": true } }) });
    const refaire = (quoi) => { d.querySelector("[data-corps]").innerHTML = contenu(); /** @type {HTMLElement | null} */ (d.querySelector(quoi) || d.querySelector("[data-recul]"))?.focus({ preventScroll: true }); };
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-recul], [data-vue], [data-image]") : null;
      if (!(b instanceof HTMLElement)) return;
      if (b.dataset.vue) { etat.periode = b.dataset.vue; etat.recul = 0; refaire(`[data-vue="${etat.periode}"]`); }
      else if (b.dataset.recul) { etat.recul = Math.min(LOIN[etat.periode], Math.max(0, etat.recul + Number(b.dataset.recul))); refaire(`[data-recul="${b.dataset.recul}"]`); }
      else image(etat.periode, rapport(etat.periode, etat.recul), nom);
    });
  }
  function image(periode, m, nom) {
    const parJour = Array.from({ length: 7 }, () => 0);
    if (periode === "week") for (const l of P().activeLogs(logs())) { const t = new Date(l.date); if (t >= m.from && t < m.to) parJour[(t.getDay() + 6) % 7] += P().minutesOf(l).minutes || 0; }
    root.TitanCard?.open({ kind: "week", eyebrow: nom(m), title: root.TitanMonthReport.describe(m, { duration: (x) => F().duration(x) }).title, detail: "",
      stats: [["Jours actifs", String(m.activeDays)], ["Temps", m.minutes ? F().duration(m.minutes) : "—"], m.distanceKm ? ["Distance", F().distance(m.distanceKm)] : ["Séances", String(m.sessions)]],
      ...(periode === "week" ? { days: parJour } : {}), name: root.TitanCard.userName(), filename: { week: "titan-semaine", month: "titan-mois", year: "titan-annee" }[periode] });
  }

  /* ---------- Départ ---------- */
  /** Les anciennes adresses ouvrent ce qu'elles montraient : ?semaine=, ?mois=, ?annee=, #da-title, #analyses, #bilans. */
  function adresses() {
    for (const [cle, periode] of [["semaine", "week"], ["mois", "month"], ["annee", "year"]]) {
      const n = Number(demande.get(cle));
      if (Number.isInteger(n) && n > 0) return partager(periode, Math.min(LOIN[periode], n));
    }
    if (["#da-title", "#analyse-discipline"].includes(location.hash)) location.replace(V.adresseMesure("discipline"));
    if (location.hash === "#analyses") root.TitanComparer?.ouvrir();
    if (location.hash === "#bilans") root.TitanBilan?.ouvrir();
  }
  let parti = false;
  function partir() {
    if (!zone || !root.state?.user) return;
    if (!parti) {
      parti = true;
      SP().ensure();
      tete();
      root.TitanDisciplineAnalysisView?.bind(zone, rendre);
      page.addEventListener("click", (e) => {
        const b = e.target instanceof Element ? e.target.closest("[data-filtre], [data-valeurs], [data-choisir-totaux], [data-autres], [data-comparer], [data-bilan], [data-partager], [data-periode]") : null;
        if (!(b instanceof HTMLElement)) return;
        const d = b.dataset;
        if (d.filtre) choisir(d.filtre);
        else if (d.valeurs) valeurs(d.valeurs);
        else if (d.periode) changer({ periode: d.periode });
        else if ("choisirTotaux" in d) choisirTotaux();
        else if ("autres" in d) autres();
        else if ("comparer" in d) root.TitanComparer?.ouvrir();
        else if ("bilan" in d) root.TitanBilan?.ouvrir();
        else partager();
      });
      root.TitanAnalytics?.track("weekly_recap_viewed");
      rendre();
      adresses();
      return;
    }
    rendre();
  }
  let attend = false;
  const plusTard = () => { if (attend) return; attend = true; requestAnimationFrame(() => { attend = false; partir(); }); };
  for (const ev of ["titan:history-updated", "titan:account-changed", "online", "offline"]) root.addEventListener(ev, plusTard);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(partir, 0)); else setTimeout(partir, 0);
})(window);
