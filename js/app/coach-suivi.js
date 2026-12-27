/* TITAN · Le suivi des séances proposées, les retours et la revue de la semaine (HUMAN DESIGN III, lot L8). Trois parties derrière leurs
   drapeaux (screens.coach_followup, coach_feedback, coach_review) : fermées, elles n'existent pas, ni appel ni place vide. Ouvertes,
   elles se lisent dans la page du sportif et sous le tableau. js/core/coach-followup.js, coach-feedback.js et coach-review.js décident ;
   ici, on montre et on envoie. Rien n'écrit dans le journal du sportif. */
(root => (root.TitanCoachModules ||= []).push((C) => {
  "use strict";
  const { T, F, UI, lectures: L } = C, P = root.TitanCoachUI;
  const { esc, ecrire } = UI;
  const FU = () => root.TitanCoachFollowup, FB = () => root.TitanCoachFeedback, RV = () => root.TitanCoachReview;
  const FN = "titan_coach_followup_v1", FBN = "titan_coach_feedback_v1", RVN = "titan_coach_review_v1";
  const suiviOuvert = () => C.drapeau("screens.coach_followup") && !!FU();
  const retoursOuverts = () => C.drapeau("screens.coach_feedback") && !!FB();
  const revueOuverte = () => C.drapeau("screens.coach_review") && !!RV();
  const coach = () => C.ici().cote === "coach";
  const nomDe = (r) => r.athlete_name || T("personne");
  const dans60 = () => F().dateKey(F().addDays(new Date(), 366));

  /* ---------- Ce que les trois parties montrent pareil ---------- */
  const datesHtml = (v) => P.valeurs(v.dates.map((d) => [d.label, d.text, { "data-date": d.key }]));
  /** Ce qui change : l'élément, la version en vigueur, la version proposée. */
  const changesHtml = (changes, { titre = T("suivi.change"), avant = T("suivi.enVigueur"), apres = T("suivi.propose"), attrs = { "data-co-diff": true }, champ = false } = {}) => (changes.length
    ? P.tableau({ titre, colonnes: [T("suivi.element"), ...(avant ? [avant] : []), apres], attrs, lignes: changes.map((c) => ({ attrs: champ ? { "data-field": c.field } : {}, cases: [c.label, ...(avant ? [c.before] : []), c.after] })) }) : "");
  const seanceHtml = ({ title = "", sport, planned_date: jour, instructions = "" }) => P.valeurs([...(title ? [[T("seance.nom"), title]] : []), [T("seance.sport"), P.nomSport(sport)], [T("seance.jour"), P.jourLong(jour)], ...(instructions ? [[T("seance.consignes"), instructions, { class: "co-consignes" }]] : [])]);
  const partie = (titre, contenu, attrs = {}) => `<section class="co-bloc"${UI.attributs(attrs)}><h3 class="t-ligne">${ecrire(titre)}</h3>${contenu}</section>`;

  /* ---------- Le suivi d'une proposition ---------- */
  let file = null, fileErreur = "", filtreFile = "", filtreLien = "", serieFile = 0, entiere = [];
  C.vider.push(() => { ++serieFile; file = null; fileErreur = filtreFile = filtreLien = ""; entiere = []; });
  const ligneSuivi = (id) => { for (const l of C.mesLiens()) { const r = L.connu(l.id)?.suivi?.get(id); if (r) return r; } return file?.rows?.find((r) => r.id === id) || null; };
  /** suite : la page de propositions qui commence là. Le serveur en donne cent à la fois, des deux côtés dans le même ordre. */
  async function lireSuivi(l, { force = false, suite = 0, j = C.job() } = {}) {
    if (!suiviOuvert()) return;
    const d = L.de(l);
    if (d.suivi && !force && !suite) return;
    const r = await C.rpc("list", { link_id: l.id, offset: suite }, j, FN).catch(() => null);
    if (!C.courant(j) || L.connu(l.id) !== d) return;
    const lus = r?.link_id === l.id ? (r.rows || []).map((x) => [x.id, x]) : null;
    if (suite) { if (lus) d.suivi = new Map([...(d.suivi || []), ...lus]); } else d.suivi = lus && new Map(lus);
  }
  /** « Voir les précédentes » : les propositions d'avant, et leur suivi. */
  const suivantes = (l) => { const suite = L.de(l).taches?.rows.length || 0; return Promise.all([L.taches(l, { suite: true }), lireSuivi(l, { suite })]); };
  async function lireFile({ j = C.job() } = {}) {
    const n = ++serieFile;
    if (!coach() || !suiviOuvert()) { file = null; fileErreur = ""; return; }
    try {
      const r = await C.rpc("queue", { action: filtreFile || undefined, link_id: filtreLien || undefined }, j, FN);
      if (n !== serieFile || !C.courant(j)) return;
      if (r?.owner !== j.owner || !Array.isArray(r.rows)) throw Error("UNAVAILABLE");
      file = r; fileErreur = "";
      if (!filtreFile && !filtreLien) entiere = r.rows;
    } catch (e) {
      if (!C.courant(j) || n !== serieFile) return;
      file = null; fileErreur = e.message === "FEATURE_DISABLED" ? "" : C.dire(e);
    }
  }
  function boutonsCoach(r, v, ou) {
    return P.boutons(
      v.can.includes("seen") && P.petit(T("suivi.vu"), { "data-fu-seen": r.id }),
      v.can.includes("propose_change") && P.petit(T(r.state === "declined" ? "suivi.encore" : "suivi.changer"), { "data-fu-change": r.id }),
      v.can.includes("withdraw_change") && P.petit(T("suivi.retirer"), { "data-fu-withdraw": r.id }, "texte"),
      ou !== "dossier" && P.petit(T("suivi.dossier"), { "data-fu-open": r.id }, "texte"));
  }
  const dossierLigne = (r) => {
    const v = FU().forCoach(r), plan = FU().planLine?.(r);
    return `<li class="co-dossier" data-queue-row="${esc(r.id)}"><div class="cm-ligne-tete"><p class="t-ligne">${ecrire(T("suivi.pour", { nom: nomDe(r), seance: r.title }))}</p>${P.etat(v.label, v.tone, { "data-state": r.state })}</div>
      <p class="t-secondaire">${ecrire(P.nomSport(r.sport))}${plan ? `, <span data-plan-line>${ecrire(plan)}</span>` : ""}</p><p class="t-texte" data-gap-text>${ecrire(v.text)}</p>
      <p class="t-secondaire" data-next="${esc(v.next)}">${ecrire([v.nextLabel, v.advice].filter(Boolean).join(" : "))}</p>${datesHtml(v)}${changesHtml(v.changes)}${boutonsCoach(r, v, "file")}</li>`;
  };
  function fileHtml() {
    if (!coach() || !suiviOuvert()) return "";
    const attrs = { "data-co-queue": true };
    if (!file) return P.section(T("suivi.file"), fileErreur ? P.panne(fileErreur, { "data-relire": "file" }) : P.sablier(1), { attrs });
    const c = file.counts || {}, vues = [["", "tout", (c.gap || 0) + (c.suggest || 0) + (c.wait || 0)], ["gap", "gap", c.gap || 0], ["suggest", "suggest", c.suggest || 0], ["wait", "wait", c.wait || 0]];
    const liens = C.mesLiens("coach"), choisi = liens.find((l) => l.id === filtreLien);
    return P.section(T("suivi.file"), `<div class="puces" role="group" aria-label="${esc(T("suivi.filtrer"))}">${vues.map(([k, nom, n]) => UI.filtre({ libelle: T(`suivi.vues.${nom}`, { n }), actif: filtreFile === k, attrs: { "data-queue-action": k } })).join("")}${liens.length > 1 ? UI.filtre({ libelle: choisi ? C.autre(choisi, "coach") : T("suivi.tousSportifs"), actif: Boolean(choisi), choix: true, attrs: { "data-queue-link": filtreLien } }) : ""}</div>
      ${file.paused ? P.phrase(T("suivi.pause", { n: file.paused }), { "data-co-queue-paused": true }) : ""}
      ${file.rows.length ? `<ul class="co-dossiers">${file.rows.map(dossierLigne).join("")}</ul>` : P.phrase(T(filtreFile || filtreLien ? "suivi.aucunFiltre" : "suivi.aucun"), { "data-co-queue-empty": true })}`, { attrs, etat: T("suivi.combien", { n: file.rows.length }) });
  }
  /** Dans la feuille d'une séance proposée : où elle en est, ce qui change, quoi répondre. */
  function blocSuivi(l, t) {
    const r = suiviOuvert() ? L.de(l).suivi?.get(t.id) : null;
    if (!r) return "";
    const v = coach() ? FU().forCoach(r) : FU().forAthlete(r);
    return `<div class="co-bloc" data-co-follow="${esc(r.state)}"><p>${P.etat(v.label, v.tone, { "data-state": r.state })}</p><p class="t-texte">${ecrire(v.text)}</p>${datesHtml(v)}${changesHtml(v.changes)}${coach() ? boutonsCoach(r, v, "carte")
      : v.can.includes("accept_change") ? P.boutons(P.petit(T("suivi.accepter"), { "data-fu-answer": "accept_change", "data-fu-id": r.id }), P.petit(T("suivi.garder"), { "data-fu-answer": "decline_change", "data-fu-id": r.id }, "texte")) : ""}</div>`;
  }
  function versionHtml(v, absente) { return v ? seanceHtml({ ...v, title: v.title || "" }) : P.phrase(absente); }
  function dossierHtml(r) {
    const v = FU().forCoach(r), ver = FU().versions(r), a = ver.activity;
    const faite = !a ? P.phrase(T("suivi.sansSeance")) : a.in_scope === false ? P.phrase(T("suivi.horsPartage"))
      : P.valeurs([[T("suivi.faiteLe"), P.jourLong(a.day)], [T("seance.sport"), P.nomSport(a.sport)], [T("suivi.mesure"), P.mesure({ val: a.val, unit: a.unit, details: { duration: a.duration } })]]);
    return `<div class="co-suite" data-co-dossier="${esc(r.id)}"><div class="co-bloc"><p>${P.etat(v.label, v.tone, { "data-state": r.state })}</p><p class="t-texte">${ecrire(v.text)}</p>${datesHtml(v)}
      <p class="t-secondaire" data-next="${esc(v.next)}">${ecrire([v.nextLabel || T("suivi.rien"), v.advice].filter(Boolean).join(" : "))}</p>${boutonsCoach(r, v, "dossier")}</div>
      ${partie(T("suivi.original"), versionHtml(ver.original, T("suivi.pasAcceptee")), { "data-co-version": "original" })}
      ${partie(T(ver.correction ? (ver.correction.pending ? "suivi.changementAttend" : "suivi.changementAccepte") : "suivi.changement"), ver.correction ? `${versionHtml(ver.correction, "")}${ver.correction.note ? P.phrase(T("suivi.tonMot", { mot: ver.correction.note })) : ""}${changesHtml(v.changes)}` : P.phrase(T("suivi.aucunChangement")), { "data-co-version": "correction" })}
      ${partie(T("suivi.faite"), faite, { "data-co-version": "activity" })}
      ${partie(T("suivi.historique"), `<ol class="co-histoire" data-co-history>${FU().history(r).map((h) => `<li data-kind="${esc(h.kind)}"><span class="t-secondaire">${ecrire(h.at)}</span><span class="t-texte">${ecrire(h.text)}</span></li>`).join("")}</ol>`)}</div>`;
  }
  async function ouvrirDossier(id, b) {
    const { ok, valeur: r } = await C.faire(b, (j) => C.rpc("detail", { id }, j, FN), { relit: false });
    if (!ok) return;
    const d = C.feuille({ titre: r.title || T("suivi.proposition"), large: true, contenu: dossierHtml(r) });
    dossierOuvert = d ? { d, r } : null;
  }
  let dossierOuvert = null;
  /** La ligne touchée : dans le dossier ouvert, c'est la sienne, lue à l'instant. */
  const deLa = (b, id) => { const d = b.closest("dialog"); if (d && dossierOuvert?.d === d) { const { r } = dossierOuvert; d.close(); return r; } d?.close(); return ligneSuivi(id); };
  function changer(r) {
    if (!r) return;
    const avant = { title: r.title, sport: r.sport, planned_date: r.planned_date, instructions: r.instructions || "" };
    C.formulaire({
      titre: T(r.state === "declined" ? "suivi.encore" : "suivi.changer"), oui: T("suivi.envoyerChangement"), dit: T("suivi.envoye"),
      corps: `${P.phrase(T("suivi.aideChangement"))}${P.champsSeance(avant)}${P.champ({ id: "co-mot", nom: "note", libelle: T("suivi.mot"), gris: T("suivi.motExemple"), max: 300 })}`,
      envoyer: (f, _d, j) => {
        const donnees = { id: r.id, revision: r.revision };
        for (const k of Object.keys(avant)) { const v = String(f.get(k) ?? ""); if (v !== String(avant[k] ?? "")) donnees[k] = v; }
        if (String(f.get("note") || "").trim()) donnees.note = String(f.get("note")).trim();
        return C.rpc("propose_change", donnees, j, FN);
      },
    });
  }
  const versServeur = (action, donnees) => (j) => C.rpc(action, donnees, j, FN);
  C.gestes["data-fu-open"] = (b, id) => ouvrirDossier(id, b);
  C.gestes["data-fu-change"] = (b, id) => changer(deLa(b, id));
  C.gestes["data-fu-withdraw"] = (b, id) => { const r = deLa(b, id); if (r) C.confirmer({ titre: T("suivi.retirerTitre"), phrase: T("suivi.retirerPhrase", { seance: r.title }), oui: T("suivi.retirerOui") }, versServeur("withdraw_change", { id: r.id, revision: r.revision }), { dit: T("suivi.retire") }); };
  C.gestes["data-fu-seen"] = (b, id) => { const r = deLa(b, id); if (r) C.confirmer({ titre: T("suivi.vuTitre"), phrase: FU().forCoach(r).text || r.title, oui: T("suivi.vu"), details: P.phrase(T("suivi.vuDetail")) }, versServeur("seen", { id: r.id, state_key: r.state_key })); };
  C.gestes["data-fu-answer"] = (b, geste) => {
    const r = deLa(b, b.dataset.fuId), oui = geste === "accept_change";
    if (!r) return;
    const v = FU().forAthlete(r);
    C.confirmer({ titre: T(oui ? "suivi.accepterTitre" : "suivi.garderTitre"), phrase: T(oui ? "suivi.accepterPhrase" : "suivi.garderPhrase"), details: changesHtml(v.changes), oui: T(oui ? "suivi.accepter" : "suivi.garder") }, async (j) => {
      const recu = await versServeur("answer_change", { id: r.id, revision: r.revision, accept: oui })(j);
      if (oui && C.courant(j)) C.auPlanning(r, { ...r, ...r.pending_change, moved_date: r.pending_change?.planned_date === r.planned_date ? r.moved_date : null });
      return recu;
    });
  };
  C.gestes["data-queue-action"] = async (b, k) => { filtreFile = k; await lireFile(); C.dessiner(); };
  C.gestes["data-queue-link"] = async () => {
    const r = await C.choisir({ titre: T("suivi.quel"), actif: filtreLien || "tous", options: [{ id: "tous", libelle: T("suivi.tousSportifs") }, ...C.mesLiens("coach").map((l) => ({ id: l.id, libelle: C.autre(l, "coach"), note: l.paused ? T("pause") : "" }))] });
    if (r === null) return;
    filtreLien = r === "tous" ? "" : r;
    await lireFile();
    C.dessiner();
  };

  /* ---------- Les retours sur une séance ---------- */
  function seanceRetour(v) {
    return partie(v.heading || T("seance.une"), `${v.text ? `<p class="t-texte" data-fb-session-text>${ecrire(v.text)}</p>` : ""}${P.valeurs(v.measures.map((m) => [m.label, m.text, { "data-measure": m.key }]))}
      ${v.exercises.length ? `<ul class="cm-lignes" data-fb-exercises>${v.exercises.map((e) => `<li class="t-texte">${ecrire([e.name, e.summary].filter(Boolean).join(", "))}${e.sets.length ? `<span class="t-secondaire"> ${ecrire(e.sets.join(", "))}</span>` : ""}</li>`).join("")}</ul>` : ""}
      ${v.extras.length ? P.phrase(v.extras.map((x) => x.text).join(", ")) : ""}${v.note ? `<p class="t-texte co-consignes" data-fb-note>${ecrire(v.note)}</p>` : ""}${v.checkin ? P.phrase(v.checkin, { "data-fb-checkin": true }) : ""}
      ${v.hidden ? P.phrase(v.hidden, { "data-fb-hidden": true }) : ""}${v.corrected ? P.phrase(v.corrected, { "data-fb-corrected": true }) : ""}`, { "data-fb-session": v.state });
  }
  function ajustement(a) {
    if (!a) return partie(T("retours.suite"), P.phrase(T("retours.sansSuite")), { "data-fb-adj-state": "none" });
    const neuve = a.kind === "new";
    return partie(T("retours.suite"), `<p>${P.etat(a.label, "", { "data-adj-state": a.state })}</p><p class="t-ligne">${ecrire(a.heading)}</p>${changesHtml(a.changes, { titre: T(neuve ? "retours.nouvelle" : a.state === "accepted" ? "retours.aChange" : "retours.changerait"), avant: neuve ? "" : T("retours.actuel"), attrs: { "data-fb-changes": true } })}
      ${a.note ? P.phrase(T("retours.mot", { mot: a.note })) : ""}<p class="t-secondaire" data-fb-adj-text>${ecrire(a.text)}</p>`, { "data-fb-adj-state": a.state });
  }
  function retourHtml(r, role) {
    const v = role === "coach" ? FB().forCoach(r) : FB().forAthlete(r);
    return `<div class="co-bloc" data-co-feedback="${esc(r.id)}">${v.link ? P.phrase(v.link, { "data-fb-link": true }) : ""}${P.phrase([T("retours.sur", { seance: r.assignment?.title || "" }), v.relinked].filter(Boolean).join(" "))}
      ${partie(T("retours.observation"), `<p class="t-texte co-consignes">${ecrire(v.observation)}</p>${P.phrase(T("retours.ecrit", { jour: v.written }))}`, { "data-fb-observation": true })}${ajustement(v.adjustment)}${seanceRetour(v.session)}
      ${P.boutons(v.can.includes("accept") && P.petit(T("retours.accepter"), { "data-fb-act": "accept" }), v.can.includes("read") && P.petit(T("retours.compris"), { "data-fb-act": "read" }), v.can.includes("accept") && P.petit(T("retours.refuser"), { "data-fb-act": "decline" }, "texte"), v.can.includes("withdraw") && P.petit(T("retours.retirer"), { "data-fb-act": "withdraw" }, "texte"))}
      ${P.phrase(T(role === "coach" ? "retours.piedCoach" : "retours.piedSportif"))}</div>`;
  }
  async function lireRetours(l, { force = false, j = C.job() } = {}) {
    if (!retoursOuverts()) return;
    const d = L.de(l);
    if (d.retours && !force) return;
    const r = await C.rpc("list", { link_id: l.id }, j, FBN).catch(() => null);
    if (!C.courant(j) || L.connu(l.id) !== d) return;
    // Refait depuis cette lecture seulement : ce que le sportif ne partage plus en disparaît.
    d.retours = r?.link_id === l.id ? (r.rows || []).reduce((m, x) => m.set(x.assignment?.id, [...(m.get(x.assignment?.id) || []), x]), new Map()) : null;
  }
  function blocRetours(l, t) {
    if (!retoursOuverts()) return "";
    const rows = L.de(l).retours?.get(t.id) || [], role = coach() ? "coach" : "athlete";
    const ecrireUn = role === "coach" && t.status === "completed" && t.session_id && !l.paused ? P.petit(T("retours.laisser"), { "data-fb-compose": t.id }) : "";
    if (!rows.length && !ecrireUn) return "";
    return `<div class="co-bloc" data-co-fb="${esc(t.id)}">${rows.length ? P.liste(rows.map((r) => `<div class="lig" data-fb-row="${esc(r.id)}"><span class="c"><span class="t-ligne" data-fb-preview>${ecrire(FB().preview(r, role))}</span>${r.adjustment ? `<span class="t-secondaire" data-adj-state="${esc(r.adjustment.state)}">${ecrire((FB().ADJ[r.adjustment.state] || FB().ADJ.pending).label)}</span>` : ""}</span>${P.petit(T("retours.ouvrir"), { "data-fb-open": r.id }, "texte")}</div>`)) : ""}${ecrireUn}</div>`;
  }
  /** Un retour que le serveur ne montre plus (arrêt du suivi, pause) ne laisse aucune copie dans la page. */
  function oublierRetour(id) { for (const l of [...C.mesLiens("coach"), ...C.mesLiens("athlete")]) { const m = L.connu(l.id)?.retours; if (m) for (const [k, rows] of m) m.set(k, rows.filter((r) => r.id !== id)); } }
  async function ouvrirRetour(id, b) {
    if (!retoursOuverts()) return;
    const j = C.job();
    b?.closest("dialog")?.close();
    const { ok, valeur: r } = await C.faire(b, (jj) => C.rpc("detail", { id }, jj, FBN).catch((e) => { if (C.courant(j) && ["SHARING_UNAVAILABLE", "COACH_CAPACITY_PAUSED"].includes(e.message)) { oublierRetour(id); C.apres(C.dessiner); } throw FB().message(e.message) ? Object.assign(Error(e.message), { dit: FB().message(e.message) }) : e; }), { relit: false });
    if (!ok) return;
    const role = C.instantane()?.links?.some((l) => l.id === r.link_id && l.coach_id === C.compte()) ? "coach" : "athlete";
    const d = C.feuille({ titre: T(role === "coach" ? "retours.mien" : "retours.deMonCoach"), large: true, contenu: retourHtml(r, role) });
    d?.addEventListener("click", (e) => {
      const x = e.target instanceof Element ? e.target.closest("[data-fb-act]") : null;
      if (!(x instanceof HTMLElement)) return;
      d.close();
      repondreRetour(x.dataset.fbAct, r);
    });
  }
  function repondreRetour(geste, r) {
    const envoi = (action, donnees = {}) => (j) => C.rpc(action, { id: r.id, ...donnees }, j, FBN).then((x) => { if (x && x.ok === false) throw Object.assign(Error(x.code), { dit: FB().message(x.code) }); return x; });
    const a = FB().adjustment(r.adjustment, "athlete");
    if (geste === "read") return C.confirmer({ titre: T("retours.comprisTitre"), phrase: T("retours.comprisPhrase"), oui: T("retours.compris") }, envoi("read"));
    if (geste === "accept") return C.confirmer({ titre: T("retours.accepterTitre"), phrase: a?.heading || "", details: `${P.valeurs((a?.changes || []).map((c) => [c.label, c.after]))}${P.phrase(T(r.adjustment?.kind === "new" ? "retours.accepterNouvelle" : "retours.accepterChange"))}`, oui: T("retours.accepter") }, async (j) => {
      const recu = await envoi("answer", { revision: r.revision, accept: true })(j), { kind, target, before, after } = r.adjustment || {};
      if (C.courant(j) && kind === "change" && target?.status === "accepted" && before?.planned_date) C.auPlanning({ link_id: r.link_id, ...before, id: target.id }, { link_id: r.link_id, ...before, ...after, id: target.id });
      return recu;
    });
    if (geste === "decline") return C.confirmer({ titre: T("retours.refuserTitre"), phrase: T("retours.refuserPhrase"), oui: T("retours.refuser") }, envoi("answer", { revision: r.revision, accept: false }));
    if (geste === "withdraw") return C.confirmer({ titre: T("retours.retirerTitre"), phrase: T("retours.retirerPhrase"), oui: T("retours.retirer") }, envoi("withdraw", { revision: r.revision }));
    return null;
  }
  function composerHtml(c) {
    const cibles = c.targets || [], deja = c.feedback || [];
    return `<div data-fb-compose-session>${seanceRetour(FB().session(c.session, "coach"))}</div>${deja.length ? partie(T("retours.deja"), P.liste(deja.map((r) => `<div class="lig"><span class="c t-ligne">${ecrire(FB().preview(r, "coach"))}</span>${P.petit(T("retours.ouvrir"), { "data-fb-open": r.id }, "texte")}</div>`))) : ""}
      ${P.zone({ id: "co-observation", nom: "observation", libelle: T("retours.remarque"), gris: T("retours.remarqueExemple"), max: 1000, requis: true, vide: T("retours.remarqueVide") })}
      <div class="cm-groupe"><p class="t-ligne">${ecrire(T("retours.suiteFacultative"))}</p>${P.phrase(T("retours.suiteAide"))}<input type="hidden" name="next" value="">${UI.choix({ nom: T("retours.suiteFacultative"), liste: true, actif: "rien", options: [{ id: "rien", libelle: T("retours.rien") }, ...(cibles.length ? [{ id: "change", libelle: T("retours.ajuster") }] : []), { id: "new", libelle: T("retours.ajouter") }], attrs: { "data-suite": true } })}</div>
      <div class="cm-groupe" data-suite-champs hidden>${cibles.length ? `<div data-cible>${P.selecteur({ nom: "target_id", libelle: T("retours.laquelle"), valeur: cibles[0].id, options: cibles.map((t) => ({ id: t.id, libelle: T("retours.cible", { seance: t.title, jour: P.jour(t.planned_date) }) })) })}</div>` : ""}<p class="t-secondaire" data-aide-change>${ecrire(T("retours.queCeQuiChange"))}</p>
        ${P.champ({ id: "co-suite-nom", nom: "title", libelle: T("seance.nom"), max: 100 })}${P.selecteur({ nom: "sport", libelle: T("seance.sport"), tous: T("retours.memeSport") })}${P.date({ id: "co-suite-jour", nom: "planned_date", libelle: T("seance.jour"), min: F().dateKey(new Date()), max: dans60(), requis: false })}${P.zone({ id: "co-suite-texte", nom: "instructions", libelle: T("seance.consignes") })}${P.champ({ id: "co-suite-mot", nom: "note", libelle: T("suivi.mot"), max: 300 })}</div>`;
  }
  async function composer(id, b) {
    if (!retoursOuverts()) return;
    b?.closest("dialog")?.close();
    const { ok, valeur } = await C.faire(b, async (j) => { const c = await C.rpc("compose", { id }, j, FBN); if (!c.linked) throw Error("NOT_LINKED"); return c; }, { relit: false });
    if (!ok) return;
    let c = valeur;
    const d = C.formulaire({
      titre: c.assignment?.title || T("retours.laisser"), large: true, corps: composerHtml(c), oui: T("retours.envoyer"), dit: T("retours.envoye"),
      envoyer: async (f, dialogue, j) => {
        const donnees = { id, session_key: c.session_key, observation: String(f.get("observation") || "") }, suite = String(f.get("next") || "");
        if (suite) {
          const a = suite === "change" ? { target_id: String(f.get("target_id") || "") } : {};
          for (const k of ["title", "sport", "planned_date", "instructions", "note"]) { const v = String(f.get(k) || "").trim(); if (v) a[k] = v; }
          // « Même sport » n'est jamais envoyé pour un changement ; une nouvelle séance prend le sport de celle qu'on commente.
          if (suite === "new" && !a.sport && c.assignment?.sport) a.sport = c.assignment.sport;
          donnees.adjustment = a;
        }
        try { return await C.rpc("give", donnees, j, FBN); } catch (e) {
          // La séance, sa correction ou le partage ont changé pendant l'écriture : on montre ce qui est partagé maintenant, le texte reste.
          if (e.message === "SESSION_CHANGED") { c = await C.rpc("compose", { id }, j, FBN); const place = dialogue.querySelector("[data-fb-compose-session]"); if (place) place.innerHTML = seanceRetour(FB().session(c.session, "coach")); }
          throw e;
        }
      },
    });
    d?.addEventListener("titan:choix", (e) => {
      if (!e.target.closest?.("[data-suite]")) return;
      const suite = /** @type {CustomEvent} */ (e).detail.choix === "rien" ? "" : /** @type {CustomEvent} */ (e).detail.choix;
      d.querySelector('input[name="next"]').value = suite;
      d.querySelector("[data-suite-champs]").hidden = !suite;
      const cible = d.querySelector("[data-cible]");
      if (cible) cible.hidden = suite !== "change";
      d.querySelector("[data-aide-change]").hidden = suite !== "change";
    });
  }
  C.gestes["data-fb-open"] = (b, id) => ouvrirRetour(id, b);
  C.gestes["data-fb-compose"] = (b, id) => composer(id, b);
  /** Un lien « #retour=… » ouvre le retour, une fois les suivis lus. */
  const RETOUR = /^#retour=([0-9a-f-]{36})$/i;
  let direct = RETOUR.exec(location.hash)?.[1] || "";
  function ouvrirDirect() { if (!direct || !retoursOuverts() || !C.instantane()) return; const id = direct; direct = ""; ouvrirRetour(id); }
  root.addEventListener("hashchange", () => { direct = RETOUR.exec(location.hash)?.[1] || direct; ouvrirDirect(); });

  /* ---------- La revue de la semaine ---------- */
  let revue = null, revueErreur = "", semaine = "", filtre = "actionable", serieRevue = 0;
  C.vider.push(() => { ++serieRevue; revue = null; revueErreur = semaine = ""; filtre = "actionable"; });
  async function lireRevue({ j = C.job() } = {}) {
    const n = ++serieRevue;
    if (!coach() || !revueOuverte()) { revue = null; revueErreur = ""; return; }
    try {
      // Le serveur revoit l'accès et les places à cette lecture : un suivi en pause revient avec son nom seul, un suivi arrêté ne revient pas.
      const r = await C.rpc("week", { week: semaine || undefined, filter: filtre }, j, RVN);
      if (n !== serieRevue || !C.courant(j)) return;
      if (r?.owner !== j.owner || !Array.isArray(r.cards)) throw Error("UNAVAILABLE");
      revue = r; revueErreur = "";
    } catch (e) {
      if (!C.courant(j) || n !== serieRevue) return;
      revue = null; revueErreur = e.message === "FEATURE_DISABLED" ? "" : C.dire(e);
    }
  }
  function carteRevue(c) {
    const v = RV().forCoach(c), d = c.dossier;
    return `<li class="co-dossier" data-rv-card="${esc(c.link_id)}" data-rv-next="${esc(v.next)}"><div class="cm-ligne-tete"><p class="t-ligne" data-rv-name>${ecrire(v.name)}</p>${P.etat(v.label, v.tone, { "data-next": v.next })}</div><p class="t-texte" data-rv-dossier>${ecrire(v.text)}</p>
      ${d && FU().planLine?.(d) ? P.phrase(FU().planLine(d), { "data-rv-plan": true }) : ""}${v.source ? P.phrase(T("revue.source", { source: v.source }), { "data-rv-source": true }) : ""}${v.checkin ? P.phrase(T("revue.point", { point: v.checkin }), { "data-rv-checkin": true }) : ""}
      ${v.previous.length ? P.phrase(T("revue.avant", { dit: v.previous.join(", ") }), { "data-rv-previous": true }) : ""}${v.sent.length ? P.phrase(v.sent.join(", "), { "data-rv-sent": true }) : ""}
      ${P.boutons(v.can.includes("feedback") && retoursOuverts() && d?.id && P.petit(T("retours.laisser"), { "data-rv-feedback": d.id }), v.can.includes("resume") && P.petit(T("revue.reprendre"), { "data-rv-prepare": c.link_id }), v.can.includes("prepare") && P.petit(T("revue.preparer"), { "data-rv-prepare": c.link_id }), v.can.includes("open") && suiviOuvert() && d?.id && P.petit(T("suivi.dossier"), { "data-rv-open": d.id }, "texte"))}</li>`;
  }
  function revueHtml() {
    if (!coach() || !revueOuverte()) return "";
    const attrs = { "data-co-review": true };
    if (!revue) return P.section(T("revue.titre"), revueErreur ? P.panne(revueErreur, { "data-relire": "revue" }) : P.sablier(1), { attrs });
    const s = revue.week || semaine, ici = revue.current_week, c = revue.counts || {}, avant = RV().addDays(s, -7), apres = RV().addDays(s, 7);
    const actifs = revue.cards.filter((x) => x.link_state !== "paused"), pause = revue.cards.filter((x) => x.link_state === "paused");
    const vide = !c.athletes ? T("revue.personne") : filtre === "actionable" ? T(c.wait ? "revue.attend" : "revue.rien", { n: c.wait || 0 }) : T("revue.rien");
    return P.section(T("revue.titre"), `<div class="co-mois" role="group" aria-label="${esc(T("revue.changer"))}">${UI.boutonIcone({ icone: "chevronLeft", nom: T("revue.precedente"), attrs: { "data-rv-week": avant, disabled: avant < RV().addDays(ici, -56) } })}<p class="t-ligne" aria-live="polite" data-rv-week-label>${ecrire(RV().weekLabel(s))}</p>${UI.boutonIcone({ icone: "chevron", nom: T("revue.suivante"), attrs: { "data-rv-week": apres, disabled: apres > RV().addDays(ici, 7) } })}${s !== ici ? P.petit(T("revue.cette"), { "data-rv-week": "" }, "texte") : ""}</div>
      <div class="puces" role="group" aria-label="${esc(T("revue.filtrer"))}">${[["actionable", "aFaire", c.actionable || 0], ["all", "tous", c.athletes || 0]].map(([k, nom, n]) => UI.filtre({ libelle: T(`revue.${nom}`, { n }), actif: filtre === k, attrs: { "data-rv-filter": k } })).join("")}</div>
      ${actifs.length ? `<ul class="co-dossiers" data-rv-list>${actifs.map(carteRevue).join("")}</ul>` : P.phrase(vide, { "data-rv-empty": true })}${pause.length ? P.phrase(T("revue.pause", { noms: pause.map((x) => x.name || T("personne")).join(", ") }), { "data-rv-paused": true }) : ""}`, { attrs, etat: RV().summary(revue.counts) });
  }
  const carte = (id) => revue?.cards?.find((c) => c.link_id === id) || null;
  /** Étape 1 : le point de départ (un modèle, la dernière proposition, une page blanche) et le jour ; ou changer ce qui est préparé. */
  async function preparer(c, b, modifier = false) {
    if (!revueOuverte() || !c || c.link_state === "paused") return;
    if (c.draft && !modifier) return void apercu(c, c.draft);
    const { ok, valeur: modeles } = await C.faire(b, (j) => C.outils.lireModeles(j).catch(() => []), { relit: false });
    if (!ok) return;
    const brouillon = c.draft, ecrit = brouillon?.content || {}, derniere = c.source?.kind === "proposal" ? c.dossier : null;
    const bases = [...modeles.map((t) => ({ id: `template:${t.id}`, libelle: T("revue.modele", { nom: t.title }) })), ...(derniere ? [{ id: `proposal:${derniere.id}`, libelle: T("revue.derniere", { nom: derniere.title }) }] : []), { id: "blank", libelle: T("revue.blanche") }];
    const choisie = brouillon ? (brouillon.basis?.kind === "blank" ? "blank" : `${brouillon.basis?.kind}:${brouillon.basis?.id}`) : bases[0].id;
    const source = (v) => modeles.find((t) => `template:${t.id}` === v) || (derniere && v === `proposal:${derniere.id}` ? derniere : null);
    const depart = brouillon ? ecrit : source(choisie) || {}, nom = c.name || T("personne");
    const d = C.formulaire({
      titre: brouillon ? T("revue.modifierTitre") : T("revue.preparerPour", { nom }), oui: T("revue.voir"), relit: false,
      corps: `${c.source ? P.phrase(T("revue.source", { source: RV().sourceText(c) }), { "data-rv-prepare-source": true }) : ""}${c.checkin ? P.phrase(T("revue.point", { point: RV().checkinText(c.checkin) })) : ""}${P.selecteur({ nom: "basis", libelle: T("revue.partir"), valeur: choisie, options: bases })}
        ${P.champsSeance({ title: depart.title || "", sport: depart.sport || c.scope?.sport || "running", planned_date: ecrit.planned_date || "", instructions: depart.instructions || "" }, { depuis: 0 })}${P.phrase(T("revue.rienEnvoye"))}`,
      envoyer: async (f, _d, j) => {
        const base = String(f.get("basis") || "blank");
        const donnees = { link_id: c.link_id, week: revue?.week, title: String(f.get("title") || ""), sport: String(f.get("sport") || ""), planned_date: String(f.get("planned_date") || ""), instructions: String(f.get("instructions") || "") };
        if (brouillon) donnees.revision = brouillon.revision;
        if (!brouillon || base !== choisie) { if (base.startsWith("template:")) donnees.template_id = base.slice(9); else if (base.startsWith("proposal:")) donnees.from_id = base.slice(9); }
        const r = await C.rpc("prepare", donnees, j, RVN).catch((e) => { throw Object.assign(Error(e.message), { revue: true }); });
        if (r?.draft) setTimeout(() => { if (C.courant(j)) apercu(c, r.draft, r.resumed); }, 0);
        return r;
      },
      apres: async () => { await lireRevue(); C.dessiner(); },
    });
    // Un autre point de départ remplit le formulaire ; tout reste à changer avant l'aperçu.
    d?.querySelector('input[name="basis"]').addEventListener("change", (e) => {
      const s = source(e.target.value), f = d.querySelector("form");
      if (!s) return;
      f.querySelector('[name="title"]').value = s.title || "";
      if (s.sport) P.regler(f, "sport", s.sport, P.nomSport(s.sport));
      f.querySelector('[name="instructions"]').value = s.instructions || "";
    });
  }
  /** Étape 2 : ce que le sportif recevra, et ce qui change. L'envoi est un geste du coach, une seule fois. */
  function apercu(c, brouillon, repris = false) {
    const p = RV().preview(brouillon), nom = c.name || T("personne");
    const d = C.formulaire({
      titre: T("revue.apercu", { nom }), oui: T("revue.envoyer", { nom }), large: true, relit: true,
      corps: `<div class="co-bloc" data-rv-preview="${esc(brouillon.id)}">${repris ? P.phrase(T("revue.retrouvee"), { "data-rv-resumed": true }) : ""}${P.phrase(T("revue.base", { base: p.basis }))}
        ${partie(T("revue.recevra", { nom }), P.valeurs(p.receive.map((x) => [x.label, x.text, { "data-field": x.field, ...(x.field === "instructions" ? { class: "co-consignes" } : {}) }]), { "data-rv-receive": true }))}
        ${p.changes.length ? changesHtml(p.changes, { titre: T("revue.changements"), avant: T("revue.avantLui"), apres: T("revue.apres"), attrs: { "data-rv-changes": true }, champ: true }) : P.phrase(T("revue.pareil"), { "data-rv-changes": true })}
        ${P.boutons(P.petit(T("revue.modifier"), { "data-rv-edit": true }), P.petit(T("revue.abandonner"), { "data-rv-discard": true }, "texte"))}${P.phrase(T("revue.repondra", { nom }))}</div>`,
      envoyer: async (_f, _d, j) => {
        // Renvoyer après une réponse perdue envoie le même brouillon et la même révision : le serveur répond « déjà », jamais deux propositions.
        const r = await C.rpc("send", { id: brouillon.id, revision: brouillon.revision }, j, RVN).catch((e) => { if (["SHARING_UNAVAILABLE", "COACH_CAPACITY_PAUSED", "COACH_CONFLICT"].includes(e.message)) lireRevue().then(() => C.apres(C.dessiner)); throw Object.assign(Error(e.message), { revue: true }); });
        if (C.courant(j)) C.apres(() => UI.message({ texte: T(r?.already ? "revue.deja" : "revue.partie", { nom }) }));
        return r;
      },
    });
    d?.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-rv-edit], [data-rv-discard]") : null;
      if (!(b instanceof HTMLElement) || C.occupe()) return;
      d.close();
      if (b.hasAttribute("data-rv-edit")) return void preparer({ ...c, draft: brouillon }, null, true);
      C.confirmer({ titre: T("revue.abandonnerTitre"), phrase: T("revue.abandonnerPhrase"), oui: T("revue.abandonner"), danger: true }, (j) => C.rpc("discard", { id: brouillon.id, revision: brouillon.revision }, j, RVN));
    });
  }
  C.gestes["data-rv-week"] = async (b, k) => { semaine = k; await lireRevue(); C.dessiner(); };
  C.gestes["data-rv-filter"] = async (b, k) => { filtre = k; await lireRevue(); C.dessiner(); };
  C.gestes["data-rv-prepare"] = (b, id) => preparer(carte(id), b);
  C.gestes["data-rv-open"] = (b, id) => ouvrirDossier(id, b);
  C.gestes["data-rv-feedback"] = (b, id) => composer(id, b);
  C.gestes["data-relire"] = async (b, quoi) => {
    const l = C.lien();
    b.disabled = true;
    if (quoi === "file") await lireFile(); else if (quoi === "revue") await lireRevue(); else if (l) await L[quoi]?.(l, { force: true });
    C.dessiner();
  };

  /** Qui attend une décision : la file dit « à toi » pour ces suivis. */
  const decisions = () => new Set((filtreFile || filtreLien ? [] : file?.rows || []).filter((r) => ["gap", "suggest"].includes(r.coach_next)).map((r) => r.link_id));

  /** Les séances dont un sportif veut parler avant de répondre, une par suivi : la file entière, même quand un filtre la réduit à l'écran. */
  const aDiscuter = () => new Map([...entiere].reverse().filter((r) => suiviOuvert() && r.state === "to_discuss" && !r.seen).map((r) => [r.link_id, r]));

  C.suivi = { ouvert: suiviOuvert, lire: lireSuivi, suite: suivantes, lireFile, fileHtml, bloc: blocSuivi, decisions, aDiscuter, ouvrirDossier };
  C.retours = { ouverts: retoursOuverts, lire: lireRetours, bloc: blocRetours, ouvrir: ouvrirRetour, direct: ouvrirDirect };
  C.revue = { ouverte: revueOuverte, lire: lireRevue, html: revueHtml };
}))(window);
