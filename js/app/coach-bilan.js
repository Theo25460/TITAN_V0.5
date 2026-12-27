/* TITAN · Les séances partagées sur une période, le bilan, le calendrier des propositions et le fichier CSV (HUMAN DESIGN III, lot L8).
   js/core/coach-analysis.js et coach-workspace.js comptent ; ici, on choisit une période, on lit et on montre. Rien n'est gardé après la
   fermeture. Le fichier revoit le partage deux fois auprès du serveur, avant et après la lecture des séances. */
(root => (root.TitanCoachModules ||= []).push((C) => {
  "use strict";
  const { T, F, UI, SP, lectures: L } = C, P = root.TitanCoachUI;
  const { esc, ecrire } = UI;
  const PERIODES = { mois: 29, trimestre: 83, annee: 365 };
  const W = () => root.TitanCoachWorkspace, R = () => root.TitanCoachReprise;

  /* ---------- Une séance partagée ---------- */
  const exercices = (l) => root.TitanInsights?.strength?.([l]) || [];
  const extras = (l) => { const x = l.details?.extras; return x?.grade_system ? [x.climbing_discipline, x.grade_system, x.belay, x.max_done].filter(Boolean).join(", ") : ""; };
  const aDire = (l) => Boolean(exercices(l).length || extras(l) || l.details?.note || l.details?.bio?.rpe);
  const seanceHtml = (l) => UI.rangee({ visuel: P.sport(l.sport), titre: SP().label(l.sport), detail: [P.majuscule(P.passe(l.date)), P.mesure(l), l.details?.note ? T(C.ici().cote === "coach" ? "bilan.avecNote" : "bilan.avecTaNote") : ""].filter(Boolean).join(", "), complement: R().effort(l) ? T("bilan.effortCourt", { n: F().number(R().effort(l), 1) }) : "", action: aDire(l), attrs: { "data-seance-partagee": l.id } });
  const toutesLues = (l) => [...(L.connu(l.id)?.semaines?.rows || []), ...(L.connu(l.id)?.periode?.rows || [])];
  C.gestes["data-seance-partagee"] = (b, id) => {
    const l = C.lien(), s = l && toutesLues(l).find((x) => x.id === id);
    if (!s) return;
    const ex = exercices(s);
    C.feuille({ titre: SP().label(s.sport), contenu: `${P.valeurs([[T("bilan.jour"), P.majuscule(P.jourLong(s.date))], [T("suivi.mesure"), P.mesure(s)], ...(R().effort(s) ? [[T("bilan.effort"), T("bilan.surDix", { n: F().number(R().effort(s), 1) })]] : [])].filter(([, v]) => v))}${ex.length ? P.liste(ex.map((e) => UI.rangee({ titre: e.name, detail: T("bilan.series", { n: e.sets }), complement: e.volume ? F().weight(e.volume) : "" }))) : ""}${extras(s) ? P.phrase(extras(s)) : ""}${s.details?.note ? P.texteLong(s.details.note, { "data-note": true }) : ""}${P.phrase(T("bilan.sansLieu"))}`, attrs: { "data-seance-detail": id } });
  };
  const listeSeances = (rows) => P.liste(rows.map(seanceHtml), { "data-seances-lues": true });

  /* ---------- Une période, et ce qu'elle contient ---------- */
  /** Dessine dans zone la période choisie. dessus(d, bornes) : ce que la page ajoute avant la liste (le bilan du coach). */
  function periodeDans(zone, l, { titre = "", dessus = null, choix = "mois" } = {}) {
    let quelle = choix, bornes = null, n = 0, enLecture = false;
    const j = C.job(), auj = C.borne();
    const depuis = (jours) => { const du = C.borne(Date.now() - jours * C.JOUR); return du < l.since_date ? l.since_date : du; };
    const vif = () => C.courant(j) && zone.isConnected;
    zone.innerHTML = `${titre ? `<h3 class="t-ligne">${ecrire(titre)}</h3>` : ""}<div class="puces" role="group" aria-label="${esc(T("bilan.periode"))}" data-periodes></div><form class="co-forme" data-period novalidate hidden><div class="cm-deux">${P.date({ id: "co-du", nom: "from", libelle: T("bilan.du"), max: auj })}${P.date({ id: "co-au", nom: "to", libelle: T("bilan.au"), max: auj })}</div>${UI.bouton({ libelle: T("bilan.appliquer"), genre: "second", envoi: true })}<p class="t-secondaire e" role="alert" data-erreur></p></form><div class="co-bloc" data-periode-contenu></div>`;
    const contenu = zone.querySelector("[data-periode-contenu]"), forme = zone.querySelector("form");
    const puces = () => { zone.querySelector("[data-periodes]").innerHTML = [...Object.keys(PERIODES), "autre"].map((k) => UI.filtre({ libelle: T(`bilan.periodes.${k}`), actif: quelle === k, attrs: { "data-periode": k } })).join(""); };
    function dessiner() {
      const d = L.connu(l.id), s = d?.bornes === bornes ? d?.periode : null;
      if (!s) { contenu.innerHTML = d?.pannes.periode ? P.panne(C.dire({ message: d.pannes.periode }), { "data-periode-relire": true }) : P.sablier(3); return; }
      contenu.innerHTML = `${dessus ? dessus(d, bornes) : ""}${P.phrase(T(s.total ? "bilan.combien" : "bilan.aucune", { n: s.total }), { role: "status", "data-combien": s.total })}${s.rows.length ? listeSeances(s.rows) : ""}${s.rows.length < s.total ? P.petit(T("bilan.suite"), { "data-more-sessions": true }, "texte") : ""}`;
    }
    async function lire(suite = false) {
      const ici = ++n;
      enLecture = true;
      if (!suite) dessiner();
      await L.periode(l, bornes, { suite, j });
      if (ici !== n) return;
      enLecture = false;
      if (vif()) dessiner();
    }
    /** La page a relu ses suivis. Au retour sur l'onglet, la période a quitté la mémoire : elle se relit. */
    zone.closest("dialog")?.addEventListener("titan:coach-redessine", () => {
      if (!vif() || enLecture || !bornes) return;
      const d = L.connu(l.id);
      if (d && d.bornes === bornes && (d.periode || d.pannes.periode)) dessiner(); else lire();
    });
    function choisir(k) {
      quelle = k; puces();
      forme.hidden = k !== "autre";
      if (k === "autre") { forme.querySelector('[name="from"]').value = bornes?.du || depuis(29); forme.querySelector('[name="to"]').value = bornes?.au || auj; return forme.querySelector('[name="from"]').focus(); }
      bornes = { du: depuis(PERIODES[k]), au: auj };
      zone.dispatchEvent(new CustomEvent("titan:periode", { bubbles: true }));
      return lire();
    }
    zone.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-periode], [data-more-sessions], [data-periode-relire]") : null;
      if (!(b instanceof HTMLButtonElement) || b.disabled || !vif()) return;
      if (b.dataset.periode) { choisir(b.dataset.periode); zone.querySelector(`[data-periode="${quelle}"]`)?.focus({ preventScroll: true }); if (quelle === "autre") forme.querySelector('[name="from"]').focus(); return; }
      b.disabled = true;
      lire(b.hasAttribute("data-more-sessions"));
    });
    forme.addEventListener("submit", (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!vif()) return;
      const f = new FormData(forme), du = String(f.get("from")), au = String(f.get("to"));
      const faute = !du || !au || du > au || au > auj || (Date.parse(au) - Date.parse(du)) / C.JOUR > 366;
      forme.querySelector("[data-erreur]").textContent = faute ? T("bilan.periodeFausse") : "";
      if (faute) return;
      bornes = { du, au };
      zone.dispatchEvent(new CustomEvent("titan:periode", { bubbles: true }));
      lire();
    });
    puces();
    choisir(quelle);
    return { dessiner, bornes: () => bornes };
  }

  /* ---------- Le bilan ---------- */
  const duree = (m) => (m === null ? T("bilan.inconnue") : m === 0 ? "0 min" : F().duration(m));
  const signe = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");
  const renseignees = (a) => T("bilan.renseignees", { n: a.measuredSessions, de: a.sessions });
  const seances = (n) => T("bilan.seances", { n });
  function comparaison(d, b) {
    const c = root.TitanCoachAnalysis?.compare({ sessions: d.periode, assignments: d.taches, from: b.du, to: b.au });
    if (!c?.available) return `<p class="t-secondaire" data-ca-comparison-unavailable>${ecrire(T(c?.reason === "incomplete" ? "bilan.toutLire" : "bilan.quatorze"))}</p>`;
    const dureeDe = (a) => (a.sessions === 0 ? "0 min" : duree(a.minutes)), change = (n) => (n === null ? T("bilan.incompletes") : n === 0 ? "0 min" : `${n > 0 ? "+" : "−"}${F().duration(Math.abs(n))}`);
    const taux = (a) => (a.adherencePercent === null ? T("bilan.sansPrevu") : T("bilan.taux", { p: a.adherencePercent, n: a.completed, de: a.due })), colonnes = [T("bilan.avant"), T("bilan.derniers"), T("bilan.difference")];
    return `<div class="co-bloc" data-ca-comparison><h3 class="t-ligne">${ecrire(T("bilan.comparer"))}</h3>${P.phrase(T("bilan.deuxPeriodes", { a: P.jour(c.previous.from), b: P.jour(c.previous.to), c: P.jour(c.current.from), d: P.jour(c.current.to) }))}
      ${P.tableau({ titre: T("bilan.comparer"), cache: true, colonnes: [T("bilan.mesure"), ...colonnes], lignes: [
        { cases: [T("bilan.mesures.seances"), { dit: c.previous.sessions, attrs: { "data-ca-previous-sessions": true } }, { dit: c.current.sessions, attrs: { "data-ca-current-sessions": true } }, { dit: signe(c.delta.sessions), attrs: { "data-ca-session-delta": true } }] },
        { cases: [T("bilan.mesures.jours"), c.previous.activeDays, c.current.activeDays, signe(c.delta.activeDays)] },
        { cases: [T("bilan.mesures.duree"), { dit: dureeDe(c.previous), note: renseignees(c.previous) }, { dit: dureeDe(c.current), note: renseignees(c.current) }, change(c.delta.minutes)] },
        { cases: [T("bilan.mesures.prevu"), taux(c.previous), taux(c.current), c.delta.adherencePoints === null ? T("bilan.sansCompare") : T("bilan.points", { n: Math.abs(c.delta.adherencePoints), signe: signe(c.delta.adherencePoints) })] }] })}
      ${c.sports.length ? P.tableau({ titre: T("bilan.parSport"), colonnes: [T("seance.sport"), ...colonnes], attrs: { "data-ca-sport-trends": true }, lignes: c.sports.map((s) => ({ cases: [s.sport === "unknown" ? T("bilan.sansSport") : SP().label(s.sport), { dit: seances(s.previous.sessions), note: dureeDe(s.previous) }, { dit: seances(s.current.sessions), note: dureeDe(s.current) }, { dit: signe(s.delta.sessions), note: change(s.delta.minutes) }] })) }) : ""}</div>`;
  }
  /** L'effort moyen des séances où il est noté et partagé : rien tant que toute la période n'est pas lue. */
  function effortMoyen(d, a) {
    const f = a.sessionComplete && R().faits({ rows: d.periode.rows }).find((x) => x.quoi === "effort");
    return f ? `<div data-ca-effort><dt class="t-secondaire">${ecrire(T("bilan.effortMoyen"))}</dt><dd>${UI.chiffre({ valeur: F().number(f.moyenne, 1), unite: T("bilan.dix"), taille: "moyen" })}</dd></div>` : "";
  }
  function analyse(d, b) {
    if (C.ici().cote !== "coach" || !C.drapeau("screens.coachanalysis") || !d?.periode) return "";
    if (!d.taches) return d.pannes.taches ? P.panne(T("seances.panne"), { "data-relire": "taches" }) : "";
    const a = root.TitanCoachAnalysis?.analyse({ sessions: d.periode, assignments: d.taches, from: b.du, to: b.au });
    if (!a?.available) return "";
    const partiel = !a.sessionComplete || !a.assignmentComplete;
    return `<div class="co-bloc" data-co-analysis>${partiel ? P.phrase(T("bilan.partiel", { n: a.sessions, de: a.sessionTotal ?? "?", p: a.assignmentLoaded, sur: a.assignmentTotal ?? "?" }), { "data-ca-partial": true }) : ""}
      <dl class="co-chiffres"><div><dt class="t-secondaire">${ecrire(T("bilan.mesures.seances"))}</dt><dd data-ca-sessions>${UI.chiffre({ valeur: a.sessions, taille: "moyen" })}</dd></div><div><dt class="t-secondaire">${ecrire(T("bilan.mesures.duree"))}</dt><dd data-ca-minutes>${UI.chiffre({ valeur: duree(a.minutes), taille: "moyen" })}</dd></div><div><dt class="t-secondaire">${ecrire(T("bilan.mesures.jours"))}</dt><dd>${UI.chiffre({ valeur: a.activeDays, taille: "moyen" })}</dd></div>${effortMoyen(d, a)}</dl>
      ${a.missingDuration ? P.phrase(T("bilan.sansDuree", { n: a.missingDuration })) : ""}
      ${a.sports.length ? P.tableau({ titre: T("bilan.sports"), colonnes: [T("seance.sport"), T("bilan.mesures.seances"), T("bilan.mesures.duree")], attrs: { "data-ca-sports": true }, lignes: a.sports.map((s) => ({ cases: [s.sport === "unknown" ? T("bilan.sansSport") : SP().label(s.sport), s.sessions, { dit: duree(s.minutes), note: s.measuredSessions < s.sessions ? T("bilan.renseignees", { n: s.measuredSessions, de: s.sessions }) : "" }] })) }) : ""}
      <div class="co-bloc"><h3 class="t-ligne">${ecrire(T("bilan.mesures.prevu"))}</h3><p class="t-texte" data-ca-adherence>${ecrire(!a.assignmentComplete ? T("bilan.prevuPartiel") : a.due ? T("bilan.prevuFait", { p: a.adherencePercent, n: a.completed, de: a.due }) : T("bilan.prevuRien"))}</p>${d.taches.rows.length < d.taches.total ? P.petit(T("bilan.lirePropositions"), { "data-taches-suite": true }, "texte") : ""}${P.phrase(T("bilan.prevuAide"))}</div>
      ${comparaison(d, b)}</div>`;
  }
  function ouvrirBilan() {
    const l = C.lien();
    if (!l || l.paused) return;
    const d = C.feuille({ titre: T("bilan.titre", { nom: C.autre(l) }), large: true, contenu: '<div class="co-bloc" data-bilan></div>', pied: `${C.rapports.bouton(l)}${C.reprise.motPossible() ? UI.bouton({ libelle: T("mot.bilan"), attrs: { "data-mot-bilan": true, "aria-haspopup": "dialog" } }) : ""}${C.drapeau("screens.coachexport") ? '<div data-co-export></div>' : ""}`, surFermeture: () => annuler(), attrs: { "data-feuille-bilan": l.id } });
    if (!d) return;
    const p = periodeDans(d.querySelector("[data-bilan]"), l, { dessus: analyse });
    d.addEventListener("titan:periode", () => { annuler(); dessinerFichier(); });
    // Le sportif vient de changer son partage, ou le suivi n'est plus là : ce bilan ne vaut plus.
    d.addEventListener("titan:coach-redessine", () => { if (C.lien()?.id !== l.id || C.lien()?.revision !== l.revision) d.close(); });
    d.addEventListener("click", async (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-taches-suite], [data-co-export-csv]") : null;
      if (!(b instanceof HTMLButtonElement) || b.disabled) return;
      if (b.hasAttribute("data-co-export-csv")) return void exporter(d, l, p.bornes());
      b.disabled = true;
      await L.taches(l, { suite: true });
      if (d.open) p.dessiner();
    });
    dessinerFichier();
  }
  C.gestes["data-bilan-ouvrir"] = ouvrirBilan;

  /* ---------- Le fichier des séances partagées ---------- */
  let numero = 0, tache = null, dit = "", refus = "";
  function annuler() { ++numero; tache = null; dit = refus = ""; }
  C.vider.push(annuler);
  function dessinerFichier() {
    const zone = document.querySelector("dialog [data-co-export]");
    if (zone) zone.innerHTML = C.drapeau("screens.coachexport") ? `${UI.bouton({ libelle: T("fichier.bouton"), genre: "second", icone: "download", inactif: Boolean(tache), attrs: { "data-co-export-csv": true } })}<p class="t-secondaire" role="status" data-export-status>${ecrire(dit)}</p><p class="t-secondaire e" role="alert" data-export-error>${ecrire(refus)}</p>${P.phrase(T("fichier.aide"))}` : "";
  }
  async function exporter(d, lienVu, b) {
    if (C.ici().cote !== "coach" || !C.drapeau("screens.coachexport") || tache || !b) return;
    const j = C.job(), l = { ...lienVu }, id = ++numero;
    tache = id; dit = T("fichier.verification"); refus = "";
    const vif = () => tache === id && numero === id && C.courant(j) && d.open && C.drapeau("screens.coachexport") && C.lien()?.id === l.id && C.lien()?.revision === l.revision;
    const voir = () => { if (!vif()) throw Error("EXPORT_CANCELLED"); };
    const avancer = (m) => { voir(); dit = m; dessinerFichier(); };
    const verifier = (s) => {
      const f = s?.links?.find((x) => x.id === l.id);
      if (s?.owner !== j.owner || !f || f.revoked_at || f.coach_id !== j.owner || ["athlete_id", "revision", "since_date", "sport", "share_details", "share_notes"].some((k) => f[k] !== l[k])) throw Error("SHARING_UNAVAILABLE");
    };
    dessinerFichier();
    try {
      verifier(await C.rpc("snapshot", {}, j)); voir();
      let enveloppe = null; const rows = [];
      for (let p = 0; p < 100; p++) {
        avancer(T("fichier.lecture", { n: rows.length }));
        const r = await C.rpc("sessions", { link_id: l.id, from_date: b.du, to_date: b.au, offset: rows.length }, j); voir();
        if (r?.owner !== j.owner || r.link_id !== l.id || r.revision !== l.revision || !Array.isArray(r.rows) || r.rows.length > 100 || !Number.isSafeInteger(r.total) || r.total < 0 || r.total > 10000 || r.from_date < l.since_date) throw Error("EXPORT_INVALID");
        if (enveloppe && ["total", "from_date", "to_date"].some((k) => r[k] !== enveloppe[k])) throw Error("EXPORT_INVALID");
        enveloppe = r; rows.push(...r.rows);
        if (rows.length > r.total || (!r.rows.length && rows.length < r.total)) throw Error("EXPORT_INVALID");
        if (rows.length === r.total) break;
      }
      const f = W()?.csv({ sessions: { ...enveloppe, rows }, owner: j.owner, linkId: l.id, revision: l.revision, from: b.du, to: b.au });
      if (!f?.available) throw Error("EXPORT_INVALID");
      avancer(T("fichier.derniere")); verifier(await C.rpc("snapshot", {}, j)); voir();
      const url = URL.createObjectURL(new Blob([f.text], { type: "text/csv;charset=utf-8" })), a = document.createElement("a");
      a.href = url; a.download = `titan-coach-${f.from}-${f.to}.csv`;
      try { document.body.append(a); a.click(); } finally { a.remove(); URL.revokeObjectURL(url); }
      dit = T("fichier.faites", { n: f.count });
    } catch (e) {
      if (vif()) { dit = ""; refus = T(e.message === "SHARING_UNAVAILABLE" ? "fichier.partage" : "fichier.non"); }
    } finally { if (tache === id) { tache = null; dessinerFichier(); } }
  }

  /* ---------- Le calendrier des propositions ---------- */
  function ouvrirCalendrier() {
    const l = C.lien();
    if (!l || !C.drapeau("screens.coachcalendar")) return;
    let mois = F().dateKey(new Date()).slice(0, 7), statut = "";
    const d = C.feuille({ titre: T("calendrier.titre"), large: true, contenu: '<div class="co-bloc" data-co-calendar></div>' });
    if (!d) return;
    const zone = d.querySelector("[data-co-calendar]");
    const dessiner = () => {
      const t = L.connu(l.id)?.taches, c = t && W()?.calendar({ assignments: t, month: mois, status: statut });
      if (!c?.available) { zone.innerHTML = P.sablier(2); return; }
      const nom = P.majuscule(new Date(`${mois}-01T12:00:00`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })), ici = F().dateKey(new Date()).slice(0, 7);
      UI.poser(zone, `<div class="co-mois" role="group" aria-label="${esc(T("calendrier.changer"))}">${UI.boutonIcone({ icone: "chevronLeft", nom: T("calendrier.avant"), attrs: { "data-calendar-move": "-1", disabled: !W().shiftMonth(mois, -1) } })}<p class="t-ligne" aria-live="polite">${ecrire(nom)}</p>${UI.boutonIcone({ icone: "chevron", nom: T("calendrier.apres"), attrs: { "data-calendar-move": "1", disabled: !W().shiftMonth(mois, 1) } })}${mois === ici ? "" : P.petit(T("calendrier.ceMois"), { "data-calendar-today": true }, "texte")}</div>
        <div class="puces" role="group" aria-label="${esc(T("calendrier.filtrer"))}">${["", "proposed", "accepted", "completed", "declined", "cancelled"].map((k) => UI.filtre({ libelle: T(k ? `calendrier.vues.${k}` : "calendrier.vues.tout"), actif: statut === k, attrs: { "data-calendar-status": k } })).join("")}</div>
        ${c.complete ? "" : `${P.phrase(T("calendrier.partiel", { n: c.loaded, de: c.total ?? "?" }), { "data-calendar-partiel": true })}${P.petit(T("bilan.lirePropositions"), { "data-calendar-suite": true }, "texte")}`}
        ${c.days.length ? c.days.map((x) => `<section class="co-jour" data-calendar-day><h3 class="t-ligne">${ecrire(P.majuscule(P.jourLong(x.date)))}</h3>${P.liste(x.rows.map((t2) => UI.rangee({ visuel: P.sport(t2.sport), titre: t2.title || T("seance.une"), detail: C.mon.etatDe(t2), attrs: { "data-calendar-task": t2.id } })))}</section>`).join("") : P.phrase(T("calendrier.rien"))}`);
    };
    d.addEventListener("click", async (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-calendar-move], [data-calendar-today], [data-calendar-status], [data-calendar-suite]") : null;
      if (!(b instanceof HTMLButtonElement) || b.disabled || !C.vivante()) return;
      if (b.hasAttribute("data-calendar-move")) mois = W().shiftMonth(mois, Number(b.dataset.calendarMove)) || mois;
      else if (b.hasAttribute("data-calendar-today")) mois = F().dateKey(new Date()).slice(0, 7);
      else if (b.hasAttribute("data-calendar-status")) statut = b.dataset.calendarStatus;
      else { b.disabled = true; await L.taches(l, { suite: true }); if (!d.open) return; }
      dessiner();
    });
    d.addEventListener("titan:coach-redessine", dessiner);
    dessiner();
  }
  C.gestes["data-calendrier"] = ouvrirCalendrier;

  C.periodeDans = periodeDans;
  C.bilan = { listeSeances, annuler };
}))(window);
