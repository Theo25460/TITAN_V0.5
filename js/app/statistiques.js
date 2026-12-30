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
  const PAGES = ["pas", "discipline", "moments", "laboratoire"];
  const mesure = PAGES.includes(demande.get("mesure")) || R.MESURES.includes(demande.get("mesure")) ? demande.get("mesure") : "";

  const page = document.getElementById("contenu"), zone = document.getElementById("statistiques");
  /** @type {any} */
  let filtre = null, proprietaire = null, faits = null;
  /** Entre deux comptes, puis jusqu'à l'arrivée des séances du suivant : rien à l'écran. panne : elles ne sont pas arrivées. */
  let attend = false, panne = false;
  /** Ce que la page montre déjà n'est pas réécrit : le bouton sous le doigt reste le même quand le carnet donne une nouvelle. */
  let ecrit = "";
  function poser(html) { if (html !== ecrit) zone.innerHTML = ecrit = html; }
  function effacer() {
    attend = true; panne = false; filtre = null; faits = null; pas = { ...SANS_PAS };
    for (const d of [...document.querySelectorAll("dialog[open]")].reverse()) /** @type {HTMLDialogElement} */ (d).close();
    if (zone) { poser(UI.ouverture(zone)); zone.setAttribute("aria-busy", "true"); }
  }
  /** Rien n'est encore arrivé dans ce compte : ni « première courbe », ni total. */
  const inconnu = () => mesure !== "pas" && !logs().length && !D().isGuest() && !root.titanCloudHistoryLoadedAt;

  /* ---------- Le filtre ---------- */
  /** L'adresse choisit une fois, puis redevient simple : la suite est gardée par compte. */
  function lire() {
    if (proprietaire === compte() && filtre) return;
    const premiere = proprietaire === null;
    proprietaire = compte();
    // Le laboratoire garde le sport dans son adresse : chaque sport y a son écran, sans toucher au filtre des Statistiques.
    filtre = V.lireFiltre(compte(), premiere && mesure !== "laboratoire" ? location.search : "");
    if (!premiere || mesure === "laboratoire" || !(demande.has("sport") || demande.has("periode"))) return;
    V.garderFiltre(compte(), filtre);
    demande.delete("sport"); demande.delete("periode");
    history.replaceState(history.state, "", `${location.pathname}${demande.size ? `?${demande}` : ""}${location.hash}`);
  }
  function changer(choix) {
    filtre = V.garderFiltre(compte(), choix);
    rendre();
  }
  async function choisir(quoi) {
    const sport = quoi === "sport";
    const choix = await UI.choisir({ titre: T(sport ? "choisirSport" : "choisirPeriode"), actif: sport ? filtre.sport || "" : filtre.periode,
      options: sport ? V.optionsSport(logs()) : R.PERIODES.map((id) => ({ id, libelle: T(`periodes.${id}`) })) });
    if (choix !== null) changer(sport ? { sport: choix || null } : { periode: choix });
    /** @type {HTMLElement | null} */ (zone.querySelector(`[data-filtre="${quoi}"]`))?.focus({ preventScroll: true });
  }

  /* ---------- L'écran ---------- */
  /** ABO-04 : les totaux disent aussi ce qu'ils étaient sur autant de semaines d'avant, sans rien ouvrir. Les séances sont déjà là : aucune
      demande de plus. Un carnet encore incomplet sur l'appareil ne se compare pas. 4 semaines : pour chaque compte (F38). 12 et 26 : TITAN+. */
  function totaux() {
    const abonne = root.state.user.is_elite === true, lue = root.TitanData.isGuest() ? null : R.comparaison(logs(), { ...filtre, now: new Date() }), libre = lue?.semaines === root.TitanReports.FREE_WEEKS, c = abonne || libre ? lue : null;
    const face = c && root.TitanHistoryWindow?.covers?.(root.titanHistoryCoverageOf?.(compte()), c.debut.getTime()) !== false ? c : null, vus = face ? { ...faits, totaux: face.recent } : faits;
    const titre = face ? `<h2 class="t-ligne">${ecrire(T("avantTitre", { n: face.semaines }))}</h2>${libre ? "" : `<span class="repere-plus">${ecrire(T("titanPlus"))}</span>`}` : "";
    return `<section class="pg-totaux"${face ? " data-avant" : ""} aria-label="${esc(T("totaux"))}">${titre}${V.totaux(vus, V.totauxChoisis(vus, V.lireTotaux(compte())), face?.avant)}${UI.boutonIcone({ icone: "settings", nom: T("choisirTotaux"), attrs: { "data-choisir-totaux": true, "aria-haspopup": "dialog" } })}</section>`;
  }
  function ecran() {
    faits = R.construire(logs(), { ...filtre, now: new Date() });
    if (!R.sports(logs()).length) return V.couverture() + V.vide(faits);
    const etiquettes = V.etiquettes(filtre);
    if (!faits.reponses.length) return `${V.couverture()}${etiquettes}${V.vide(faits)}`;
    // Un abonné n'a pas besoin qu'on lui dise ce qui vient de TITAN+.
    const abonne = root.state.user.is_elite === true, ouvre = (cle, attr, libre = false) => `<button type="button" class="bt c" aria-haspopup="dialog" ${attr}><span>${ecrire(T(cle))}</span>${abonne || libre ? "" : `<span class="repere-plus">${ecrire(T("titanPlus"))}</span>`}</button>`;
    return `${V.couverture()}${etiquettes}${totaux()}${V.estimees(faits.estimees)}
      <div class="pg-courbes">${V.courbes(faits, { tableau: false })}</div>
      <div class="pg-suite">${ouvre("comparer", "data-comparer", true)}${ouvre("bilan", "data-bilan")}${UI.bouton({ libelle: T("autres"), genre: "second", attrs: { "data-autres": true, "aria-haspopup": "dialog" } })}</div>`;
  }
  function rendre() {
    if (!zone || !root.state?.user) return;
    if (root.titanAccountTransition?.active) return effacer();
    if (attend) return;
    lire();
    if (inconnu()) {
      const absentes = panne || !navigator.onLine;
      poser(absentes ? `<p class="t-texte" role="status">${ecrire(T("nonArrivees"))}</p>` : UI.squelette());
      return zone.setAttribute("aria-busy", String(!absentes));
    }
    const actif = document.activeElement, garde = actif && zone.contains(actif) ? ["data-filtre", "data-valeurs", "data-comparer", "data-bilan", "data-autres", "data-choisir-totaux", "data-reglage", "data-reessayer", "data-labo"].map((a) => (actif.hasAttribute(a) ? `[${a}${actif.getAttribute(a) ? `="${actif.getAttribute(a)}"` : ""}]` : "")).find(Boolean) : "";
    poser(mesure ? pageMesure() : ecran());
    zone.setAttribute("aria-busy", "false");
    partage();
    if (garde) zone.querySelector(garde)?.focus({ preventScroll: true });
    periodeDemandee();
  }

  const valeurs = (id) => {
    const r = faits?.reponses.find((x) => x.id === id);
    if (r) UI.feuille({ titre: V.phrase(r, faits).titre, contenu: V.tableau(r, faits) });
  };

  function choisirTotaux() {
    const pour = compte(), pris = new Set(V.totauxChoisis(faits, V.lireTotaux(pour)));
    const liste = () => V.TOTAUX.map((id) => UI.interrupteur({ libelle: T(`nomTotal.${id}`), coche: pris.has(id), inactif: pris.size > 3 && !pris.has(id), attrs: { "data-un-total": id, role: "checkbox" } })).join("");
    const d = UI.feuille({ titre: T("choisirTotaux"), contenu: `<p class="t-secondaire">${ecrire(T("quatreChiffres"))}</p><div data-liste>${liste()}</div>` });
    d.addEventListener("change", (e) => {
      const c = /** @type {HTMLInputElement} */ (e.target), id = c.dataset.unTotal;
      if (!id) return;
      if (pour !== compte()) return d.close();
      if (c.checked) pris.add(id); else pris.delete(id);
      for (const x of d.querySelectorAll("[data-un-total]")) /** @type {HTMLInputElement} */ (x).disabled = pris.size > 3 && !pris.has(/** @type {HTMLElement} */ (x).dataset.unTotal);
      V.garderTotaux(pour, [...pris]);
      rendre();
    });
  }

  function autres() {
    const plus = [...(laboOuvert() ? [{ id: "laboratoire" }] : []), { id: "pas" }, ...(root.TitanDiscipline ? [{ id: "discipline" }] : []), { id: "moments" }];
    UI.feuille({ titre: T("autres"), contenu: `<nav aria-label="${esc(T("autres"))}">${V.autresMesures(logs(), { ...filtre, now: new Date(), plus })}</nav>` });
  }

  /* ---------- La page d'une mesure ---------- */
  /** Sans séance, il n'y a rien à partager. L'en-tête s'écrit avant l'arrivée des séances : l'icône se montre avec elles. */
  function partage() { const b = page?.querySelector("[data-outils] [data-partager]"); if (b) b.hidden = !R.sports(logs()).length; }
  function tete() {
    if (!mesure) {
      V.entete(page, null);
      const outils = page.querySelector("[data-outils]");
      if (outils) outils.innerHTML = UI.boutonIcone({ icone: "share", nom: T("partager"), attrs: { "data-partager": true, "aria-haspopup": "dialog" } });
      return partage();
    }
    if (mesure === "laboratoire") return V.entete(page, { vue: "laboratoire", titre: T("mesure.laboratoire"), retour: "/stats" });
    V.entete(page, { vue: "mesure", titre: T(`mesure.${mesure}`), retour: "/stats" });
    document.title = `${T(`mesure.${mesure}`)}, Progrès — TITAN`;
  }
  function pageMesure() {
    if (mesure === "pas") return pagePas();
    if (mesure === "discipline") return V.couverture() + (root.TitanDiscipline?.html() || UI.vide({ phrase: T("momentsVide") }));
    if (mesure === "moments") return pageMoments();
    if (mesure === "laboratoire") return pageLaboratoire();
    const m = R.mesure(logs(), mesure, { ...filtre, now: new Date() }), f = { ...filtre, ...m, famille: filtre.sport ? SP().familyOf(filtre.sport) : null, forme: null };
    const corps = m.valeurs.some((v) => v > 0) ? `${V.dessin(m, f, { tableau: false })}${V.tableau(m, f)}` : UI.vide({ phrase: T("mesureVide", { periode: T(`surPeriode.${filtre.periode}`) }) });
    return `${V.couverture()}${V.etiquettes(filtre)}<section class="reponse">${V.estimees(m.estimees)}${corps}</section>`;
  }
  function pageMoments() {
    const liste = root.TitanCareer.build(logs(), { range: "all" }).milestones;
    if (!liste.length) return UI.vide({ phrase: T("momentsVide") });
    /* L'insigne de l'étape, s'il existe ; sinon le signe de ce qu'elle compte. */
    const SIGNES = { sessions: "flag", hours: "clock", elevation: "mountain" };
    const visuel = (id) => { const cle = root.TitanInsignes.cle(id); return cle ? root.TitanCrest.insigne(cle, 44) : `<span class="sp">${UI.icone(SIGNES[id.split(":")[0]] || "route")}</span>`; };
    return `<ol class="pg-moments">${liste.map((m) => `<li class="pg-moment" data-moment="${esc(m.id)}">${visuel(m.id)}<span class="t-ligne">${ecrire(m.title)}</span><time class="t-secondaire" datetime="${esc(F().dateKey(m.date))}">${ecrire(F().relativeDay(m.date))}</time></li>`).join("")}</ol>`;
  }

  /* Le laboratoire (N7) : ses fichiers n'arrivent qu'avec lui. Son drapeau est fermé par défaut. */
  const laboOuvert = () => root.titanFlags?.enabled?.("screens.laboratoire", false) === true;
  const LABO = { TitanOffres: "/js/core/offres.js?v=1", TitanTrace: "/js/core/trace.js?v=1", TitanGpsEngine: "/js/core/gps-engine.js?v=1", TitanExercices: "/js/core/exercices.js?v=1", TitanExercicesFr: "/js/core/exercices-fr.js?v=1", TitanModeles: "/js/core/modeles.js?v=1", TitanBibliotheque: "/js/app/bibliotheque.js?v=1",
    TitanResumeTrace: "/js/core/resume-trace.js?v=1", TitanLaboratoire: "/js/core/laboratoire.js?v=1", TitanTextesLabo: "/js/textes/laboratoire.js?v=1", TitanGraphiquesLabo: "/js/ui/graphiques-labo.js?v=1", TitanLaboMotsCommuns: "/js/core/laboratoire-mots.js?v=1", TitanLaboMots: "/js/app/laboratoire-mots.js?v=1", TitanLaboDonnees: "/js/app/laboratoire-donnees.js?v=1", TitanLabo: "/js/app/laboratoire.js?v=1" };
  /** « » : rien demandé ; « attend » : drapeau ou fichiers en route ; « ferme » : le compte n'y a pas droit ; « rate » : un fichier manque. */
  let labo = "";
  async function chargerLabo() {
    labo = "attend";
    if (!laboOuvert()) await root.titanFlags?.refresh?.();
    if (!laboOuvert()) { labo = "ferme"; return rendre(); }
    try {
      await Promise.all([root.TitanNouvelle.charger(LABO), root.TitanNouvelle.style("/css/titan/laboratoire.css?v=1")]);
      root.TitanLabo.brancher(page, plusTard);
      labo = "pret";
    } catch { labo = "rate"; }
    rendre();
  }
  function pageLaboratoire() {
    if (labo === "pret") return laboOuvert() ? root.TitanLabo.html() : UI.vide({ phrase: T("laboFerme"), bouton: { libelle: T("titre"), genre: "second", href: "/stats" } });
    if (labo === "ferme" && !laboOuvert()) return UI.vide({ phrase: T("laboFerme"), bouton: { libelle: T("titre"), genre: "second", href: "/stats" } });
    if (labo === "rate") return UI.vide({ phrase: T("laboRate"), bouton: { libelle: texte("commun.reessayer"), genre: "second", attrs: { "data-reessayer": true } } });
    if (labo !== "attend") void chargerLabo();
    return UI.squelette();
  }

  /* Les pas : un nombre par jour, celui que le serveur garde. 400 jours au plus par demande. */
  const JOURS = 399;
  const SANS_PAS = { etat: "", jours: [], bruts: [], pour: "", a: 0 };
  let pas = { ...SANS_PAS };
  const invite = () => D().isGuest();
  /** relire : le même compte revient sur la page ; les nombres en place restent jusqu'à la réponse, et si elle manque. */
  async function lirePas(relire = false) {
    const pour = compte(), client = root.titanClient, epoque = root.titanAccountTransition?.epoch;
    if (invite() || !client || (!relire && pas.pour === pour && pas.etat)) return;
    if (!relire) pas = { ...SANS_PAS, etat: "lecture", pour };
    pas.a = Date.now();
    const actuel = () => pour === compte() && client === root.titanClient && epoque === root.titanAccountTransition?.epoch;
    let jours = null, bruts = [];
    try {
      const { data, error } = await client.rpc("titan_daily_activity_v1", { p_from: F().dateKey(F().addDays(new Date(), -JOURS)), p_to: F().dateKey(new Date()) });
      if (!error && Array.isArray(data)) jours = (bruts = data).filter((d) => Number(d.steps) > 0).map((d) => ({ jour: new Date(`${d.day}T12:00:00`), pas: Number(d.steps) }));
    } catch { /* dit à l'écran */ }
    if (!actuel() || (relire && !jours)) return;
    pas = { ...pas, etat: jours ? "lu" : "erreur", jours: jours || [], bruts, pour };
    rendre();
  }
  function pagePas() {
    // Les pas lus pour un autre compte ne se montrent pas, même un instant.
    if (pas.pour !== compte()) pas = { ...SANS_PAS };
    const etiquettes = `<div class="puces">${UI.filtre({ libelle: T(`periodes.${filtre.periode}`), choix: true, attrs: { "data-filtre": "periode" } })}</div>`;
    const source = UI.bouton({ libelle: T("pasSource"), genre: "second", href: "/reglages#sources" });
    if (invite()) return UI.vide({ phrase: T("pasCompte"), bouton: { libelle: texte("reglages.creer"), href: "/login?mode=signup&next=%2Fstats%3Fmesure%3Dpas" } });
    if (pas.etat === "erreur") return `${etiquettes}<p class="t-texte" role="alert">${ecrire(T("pasErreur"))}</p>${UI.bouton({ libelle: texte("commun.reessayer"), genre: "second", attrs: { "data-reessayer": true } })}`;
    if (pas.etat !== "lu") { lirePas(); return `${etiquettes}${UI.squelette()}`; }
    // Les mêmes périodes que les séances ; chaque barre est la moyenne des jours qui ont un nombre.
    const m = R.mesure(logs(), "seances", { periode: filtre.periode, now: new Date() }), tranches = m.tranches.filter((t) => t.fin.getTime() > Date.now() - JOURS * 86400000);
    const par = tranches.map((t) => pas.jours.filter((j) => j.jour >= t.debut && j.jour < t.fin).map((j) => j.pas)), tous = par.flat();
    if (!tous.length) return `${etiquettes}${UI.vide({ phrase: T("pasRien"), bouton: { libelle: T("pasSource"), genre: "second", href: "/reglages#sources" } })}`;
    const moyenne = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0), format = (v) => T("pasUnite", { n: F().number(v) });
    const f = { ...m, tranches }, valeursPas = par.map(moyenne), phrase = T("pasMoyenne", { n: F().number(moyenne(tous)) }), noms = V.libelles(f);
    return `${etiquettes}<section class="reponse">${UI.barres({ phrase, valeurs: valeursPas, libelles: noms, reperes: V.reperes(f), moyenne: moyenne(tous), format, tableau: false })}
      <p class="t-secondaire">${ecrire(T("pasTotal", { n: tous.length, pas: F().number(tous.reduce((a, b) => a + b, 0)) }))}</p>
      <div class="pg-pas">${root.TitanPas.html(pas.bruts, { compte: compte() })}</div>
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
      const m = rapport(etat.periode, etat.recul), liste = { du: F().dateKey(m.from), au: F().dateKey(new Date(m.to.getTime() - 1)), comptees: m.sessions };
      const distance = m.distanceKm ? [["distance", F().distance(m.distanceKm)]] : [];
      const chiffres = [["", T("total.seances", { n: m.sessions }), F().number(m.sessions)], ["", T("total.jours", { n: m.activeDays }), F().number(m.activeDays)], ["", T("total.temps"), V.valeur("min", m.minutes)], ...distance.map(([k, v]) => ["", T(`total.${k}`), v])];
      const sports = m.sports.slice(0, 5).map((s) => UI.rangee({ visuel: UI.sport({ icone: SP().iconOf(s.sport), famille: SP().familyOf(s.sport) }), titre: s.label, detail: T("seances", { n: s.sessions }), complement: s.distanceKm ? F().distance(s.distanceKm) : V.valeur("min", s.minutes) })).join("");
      // Cinq lignes au plus, sous le vrai compte. Une première marque n'a rien battu : elle a son propre titre.
      const marques = (qui, liste, n) => (n ? `<h4 class="t-ligne" data-records="${qui}">${ecrire(T(qui, { n }))}</h4>${liste.map((r) => UI.rangee({ visuel: UI.icone("star"), titre: r.label, detail: SP().label(r.sport), complement: F().recordValue(r.unit, r.value), attrs: { "data-record": qui } })).join("")}` : "");
      const records = marques("battus", m.records, m.recordCount) + marques("premieres", m.firsts, m.firstCount);
      return `${UI.segments({ nom: T("partager"), vues: PERIODES.map(([id, cle]) => ({ id, libelle: T(cle) })), actif: etat.periode })}
        <div class="pg-periode">${UI.boutonIcone({ icone: "chevron", nom: T("avant"), attrs: { "data-recul": 1 } })}<h3 class="t-section">${ecrire(nom(m))}</h3>${etat.recul ? UI.boutonIcone({ icone: "chevron", nom: T("apres"), attrs: { "data-recul": -1 } }) : '<span class="ib" aria-hidden="true"></span>'}</div>
        ${m.sessions ? `${V.chiffres(chiffres)}${V.estimees(m.estimatedMinutes)}${sports}${records}
        ${V.versListe(liste)}` : `<p class="t-texte">${ecrire(T("sansSeance"))}</p>`}`;
    };
    const fin = new AbortController();
    const d = UI.feuille({ titre: T("partager"), surFermeture: () => fin.abort(), contenu: `<div data-corps>${contenu()}</div>`, pied: UI.bouton({ libelle: T("partagerImage"), icone: "share", attrs: { "data-image": true } }) });
    /** Redessine ; le curseur reste sur la commande touchée, ou sur celle qui la remplace. Sans commande touchée, il ne bouge pas. */
    const refaire = (quoi) => { d.querySelector("[data-corps]").innerHTML = contenu(); if (quoi) /** @type {HTMLElement | null} */ (d.querySelector(quoi) || d.querySelector("[data-recul]"))?.focus({ preventScroll: true }); };
    // L'onglet change d'un toucher ou d'une flèche du clavier (js/ui/commandes.js).
    d.addEventListener("titan:vue", (e) => { etat.periode = /** @type {CustomEvent} */ (e).detail.vue; etat.recul = 0; refaire(`[data-vue="${etat.periode}"]`); });
    root.addEventListener("titan:history-updated", () => {
      const actif = document.activeElement, tenu = actif instanceof HTMLElement && d.querySelector("[data-corps]").contains(actif) ? actif.dataset : {};
      refaire(tenu.vue ? `[data-vue="${tenu.vue}"]` : tenu.recul ? `[data-recul="${tenu.recul}"]` : actif instanceof HTMLAnchorElement && d.contains(actif) ? "[data-corps] a" : "");
    }, { signal: fin.signal });
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-recul], [data-image]") : null;
      if (!(b instanceof HTMLElement)) return;
      if (b.dataset.recul) { etat.recul = Math.min(LOIN[etat.periode], Math.max(0, etat.recul + Number(b.dataset.recul))); refaire(`[data-recul="${b.dataset.recul}"]`); }
      else image(etat.periode, rapport(etat.periode, etat.recul), nom);
    });
  }
  function image(periode, m, nom) {
    const parJour = Array.from({ length: 7 }, () => 0);
    if (periode === "week") for (const l of P().activeLogs(logs())) { const t = root.TitanTraining.at(l); if (t >= m.from && t < m.to) parJour[(t.getDay() + 6) % 7] += P().minutesOf(l).minutes || 0; }
    root.TitanCard?.open({ kind: "week", eyebrow: nom(m), title: root.TitanMonthReport.describe(m, { duration: (x) => F().duration(x) }).title, detail: m.estimatedMinutes ? T("estimees", { duree: F().duration(m.estimatedMinutes) }) : "",
      stats: [["Jours actifs", String(m.activeDays)], ["Temps", m.minutes ? F().duration(m.minutes) : "—"], m.distanceKm ? ["Distance", F().distance(m.distanceKm)] : ["Séances", String(m.sessions)]],
      ...(periode === "week" ? { days: parJour } : {}), name: root.TitanCard.userName(), filename: { week: "titan-semaine", month: "titan-mois", year: "titan-annee" }[periode] });
  }

  /* ---------- Départ ---------- */
  /** Les anciennes adresses ouvrent ce qu'elles montraient. ?semaine=, ?mois=, ?annee= attendent les séances, puis quittent l'adresse. */
  function periodeDemandee() {
    for (const [cle, periode] of [["semaine", "week"], ["mois", "month"], ["annee", "year"]]) {
      const n = Number(demande.get(cle));
      if (!demande.has(cle)) continue;
      demande.delete(cle);
      history.replaceState(history.state, "", `${location.pathname}${demande.size ? `?${demande}` : ""}${location.hash}`);
      if (Number.isInteger(n) && n > 0) return partager(periode, Math.min(LOIN[periode], n));
    }
  }
  /** Et leurs ancres : #da-title, #analyses, #bilans, #vues. */
  /** ?comparer=12&avec=running#analyses : la comparaison que l'offre TITAN+ a montrée (js/app/titan-plus.js), la même, déjà réglée. */
  function comparaisonDemandee() {
    const weeks = Number(demande.get("comparer")), sport = demande.get("avec");
    if (!demande.has("comparer")) return null;
    demande.delete("comparer"); demande.delete("avec");
    history.replaceState(history.state, "", `${location.pathname}${demande.size ? `?${demande}` : ""}${location.hash}`);
    return [4, 12, 26].includes(weeks) && (!sport || root.TitanSports?.conf(sport)) ? { weeks, sport: sport || null } : null;
  }
  function adresses() {
    if (["#da-title", "#analyse-discipline"].includes(location.hash)) location.replace(V.adresseMesure("discipline"));
    if (location.hash === "#analyses") root.TitanComparer?.ouvrir(comparaisonDemandee());
    if (location.hash === "#bilans") root.TitanBilan?.ouvrir();
    if (location.hash === "#vues") root.TitanVues?.ouvrir();
  }
  let parti = false;
  function partir() {
    if (!zone || !root.state?.user) return;
    if (!parti) {
      parti = true;
      SP().ensure();
      tete();
      root.TitanDiscipline?.bind(zone, rendre);
      page.addEventListener("click", (e) => {
        const b = e.target instanceof Element ? e.target.closest("[data-filtre], [data-valeurs], [data-choisir-totaux], [data-autres], [data-comparer], [data-bilan], [data-partager], [data-periode], [data-reessayer], [data-pas-objectif]") : null;
        if (!(b instanceof HTMLElement)) return;
        const d = b.dataset;
        if (d.filtre) choisir(d.filtre);
        else if (d.valeurs) valeurs(d.valeurs);
        else if ("reessayer" in d) reprendrePas();
        else if ("pasObjectif" in d) {
          const pour = compte(), epoque = root.titanAccountTransition?.epoch;
          root.TitanPas.regler({ compte: pour, permis: () => pour === compte() && epoque === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active, surChange: () => { if (pour !== compte()) return; rendre(); /** @type {HTMLElement | null} */ (zone.querySelector("[data-pas-objectif]"))?.focus({ preventScroll: true }); } });
        }
        else if (d.periode) changer({ periode: d.periode });
        else if ("choisirTotaux" in d) choisirTotaux();
        else if ("autres" in d) autres();
        else if ("comparer" in d) root.TitanComparer?.ouvrir();
        else if ("bilan" in d) root.TitanBilan?.ouvrir();
        else partager();
      });
      root.TitanAnalytics?.track("progress_opened");
      rendre();
      adresses();
      return;
    }
    rendre();
  }
  let prevu = false;
  const plusTard = () => { if (prevu) return; prevu = true; requestAnimationFrame(() => { prevu = false; partir(); }); };
  // Le téléphone a pu envoyer de nouveaux pas pendant que la page était cachée : une relecture par minute au plus.
  if (mesure === "pas") document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && pas.etat === "lu" && pas.pour === compte() && Date.now() - pas.a > 60000) void lirePas(true); });
  const reprendrePas = () => { if (labo === "rate") labo = ""; if (pas.etat === "erreur") pas = { ...SANS_PAS }; plusTard(); };
  for (const ev of ["titan:account-changing", "titan:account-changed"]) root.addEventListener(ev, effacer);
  if (mesure === "laboratoire") root.addEventListener("titan:flags-updated", () => { if (labo === "ferme") labo = ""; plusTard(); });
  // Les pas ne dépendent pas des séances : ils se lisent dès que le compte est là, même si les séances tardent ou n'arrivent jamais.
  if (mesure === "pas") root.addEventListener("titan:account-changed", () => { attend = false; plusTard(); });
  root.addEventListener("titan:history-updated", () => { attend = false; panne = false; plusTard(); });
  root.addEventListener("titan:history-error", () => { attend = false; panne = true; plusTard(); });
  root.addEventListener("online", reprendrePas);
  root.addEventListener("offline", plusTard);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(partir, 0)); else setTimeout(partir, 0);
})(window);
