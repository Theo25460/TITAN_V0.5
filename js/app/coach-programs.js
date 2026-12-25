/* TITAN · Les programmes sur plusieurs semaines (HUMAN DESIGN III, lot L8), derrière screens.coach_programs : fermé, rien n'existe.
   Chaque appel passe par titan_coach_program_v1, qui relit le partage à chaque fois. Le coach prépare un brouillon depuis un modèle,
   relit ce qui change, envoie une fois, puis révise avec un aperçu. Le sportif répond séance par séance. js/core/coach-program.js
   décide ; ici, on montre et on envoie. Rien n'écrit dans le journal du sportif. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, P = root.TitanCoachUI;
  const { esc, ecrire } = UI;
  const T = (cle, v) => UI.texte(`coach.programmes.${cle}`, v);
  const CP = () => root.TitanCoachProgram;
  const FN = "titan_coach_program_v1";
  const chacun = (libelle, attrs, genre) => P.petit(libelle, attrs, genre);

  /* ---------- L'éditeur des séances, commun à un modèle et à un brouillon ---------- */
  let rang = 0;
  const borner = (v) => Math.max(1, Math.min(12, Number(v) || 1));
  function seanceEcrite(s, n) {
    const id = `cp-${++rang}`;
    return `<fieldset class="co-rang" data-rang data-cp-row data-key="${esc(s.key || "")}"><legend class="hors-ecran">${ecrire(UI.texte("coach.seance.une"))}</legend>
      ${P.champ({ id: `${id}-nom`, nom: "title", libelle: UI.texte("coach.seance.nom"), valeur: s.title || "", max: 100, requis: true, vide: UI.texte("coach.erreurs.nom") })}
      <div class="co-paire">${P.selecteur({ nom: "week", libelle: T("semaine"), valeur: String(s.week || 1), options: P.semaines(n) })}${P.selecteur({ nom: "day", libelle: UI.texte("coach.seance.jour"), valeur: String(s.day || 1), options: P.jours() })}</div>
      ${P.selecteur({ nom: "sport", libelle: UI.texte("coach.seance.sport"), valeur: s.sport || "running" })}
      ${P.champ({ id: `${id}-consignes`, nom: "instructions", libelle: UI.texte("coach.seance.consignes"), valeur: s.instructions || "", max: 2000 })}
      ${chacun(T("retirer"), { "data-cp-remove": true, "aria-label": T("retirerNom", { nom: s.title || UI.texte("coach.seance.une") }) }, "texte")}</fieldset>`;
  }
  const editeur = (seances, n) => `<div class="co-rangs" data-cp-rows>${(seances || []).map((s) => seanceEcrite(s, n)).join("")}</div>${chacun(T("ajouter"), { "data-cp-add": true })}`;
  const champSemaines = (n) => P.champ({ id: "cp-semaines", nom: "weeks", libelle: T("nombre"), valeur: n, type: "number", requis: true, vide: T("nombreFaux"), attrs: { min: 1, max: 12, step: 1, inputmode: "numeric" } });
  const champObjectifs = (goals) => P.zone({ id: "cp-objectifs", nom: "goals", libelle: T("objectifs"), valeur: (goals || []).join("\n"), max: 800, lignes: 3 });
  function brancherEditeur(d) {
    if (!d) return;
    const rangs = d.querySelector("[data-cp-rows]"), nombre = d.querySelector("[name=weeks]"), n = () => borner(nombre.value);
    d.querySelector("[data-cp-add]").addEventListener("click", () => {
      rangs.insertAdjacentHTML("beforeend", seanceEcrite({ week: n(), day: 1 }, n()));
      rangs.lastElementChild.querySelector("[name=title]").focus();
    });
    rangs.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-cp-remove]") : null;
      if (!b) return;
      const ligne = b.closest("[data-cp-row]"), voisine = ligne.nextElementSibling || ligne.previousElementSibling;
      ligne.remove();
      (voisine?.querySelector("[name=title]") || d.querySelector("[data-cp-add]")).focus();
    });
    // Moins de semaines : une séance au-delà revient dans la dernière.
    nombre.addEventListener("change", () => rangs.querySelectorAll("[data-cp-row]").forEach((ligne) => {
      const options = P.semaines(n()), v = String(Math.min(Number(ligne.querySelector("[name=week]").value), n()));
      ligne.querySelector('[data-champ="week"]').dataset.options = JSON.stringify(options);
      P.regler(ligne, "week", v, options.find((o) => o.id === v).libelle);
    }));
  }
  const seancesDe = (f) => [...f.querySelectorAll("[data-cp-row]")].map((r) => {
    const v = (nom) => r.querySelector(`[name=${nom}]`).value;
    return { ...(r.dataset.key ? { key: r.dataset.key } : {}), week: Number(v("week")), day: Number(v("day")), title: v("title"), sport: v("sport"), instructions: v("instructions") };
  });
  const objectifsDe = (f) => String(f.get("goals") || "").split("\n").map((g) => g.trim()).filter(Boolean).slice(0, 5);

  /* ---------- Ce qui se lit ---------- */
  const avantApres = (lignes, titre, attrs = {}) => P.tableau({ titre, colonnes: [UI.texte("coach.suivi.element"), T("avant"), T("apres")], attrs, lignes: lignes.map((c) => ({ cases: [c.label, c.before, c.after] })) });
  function seanceLue(s, role, plan, agir) {
    const peut = agir && !s.readOnly && plan.state === "sent" && !["linked", "cancelled"].includes(s.state) && s.status !== "completed";
    return `<li class="co-dossier" data-cp-session="${esc(s.key)}" data-state="${esc(s.state)}" data-tone="${esc(s.tone)}"><div class="cm-ligne-tete"><p class="t-ligne">${ecrire(s.title)}</p>${s.label ? P.etat(s.label, s.tone, { "data-state": s.state }) : ""}</div>
      <p class="t-secondaire">${ecrire(`${P.majuscule(s.dayText)}, ${s.sport}`)}</p>${s.instructions ? P.texteLong(s.instructions) : ""}${s.text ? P.phrase(s.text) : ""}
      ${s.dates.length > 1 ? P.valeurs(s.dates.map((x) => [x.label, x.text, { "data-date": x.key }])) : ""}
      ${s.changePending && s.changes.length ? avantApres(s.changes, T(role === "coach" ? "attendSa" : "attendTa"), { "data-cp-change": true }) : ""}
      ${peut ? chacun(T("changerSeance"), { "data-cp-revise-one": s.key }, "texte") : ""}</li>`;
  }
  const semainesLues = (plan, role, agir) => CP().weeks(plan, role).map((w) => {
    const [nom, dates] = w.label.split(" · "), bouge = agir && plan.state === "sent" && plan.can_act && w.state !== "played";
    return `<section class="co-bloc" data-cp-week="${w.week}" data-week-state="${esc(w.state)}"><div class="cm-ligne-tete"><h3 class="t-ligne">${ecrire(nom)}</h3>${w.stateLabel ? P.etat(w.stateLabel) : ""}</div>${dates ? P.phrase(P.majuscule(dates)) : ""}
      ${w.sessions.length ? `<ul class="co-dossiers">${w.sessions.map((s) => seanceLue(s, role, plan, agir)).join("")}</ul>` : P.phrase(T("semaineVide"))}
      ${bouge ? P.boutons(chacun(T("decaler"), { "data-cp-shift": "week", "data-cp-week-n": w.week }, "texte"), w.week < plan.weeks && chacun(T("decalerSuite"), { "data-cp-shift": "rest", "data-cp-week-n": w.week }, "texte")) : ""}</section>`;
  }).join("");
  function carte(plan, ctx) {
    const h = CP().head(plan), coach = ctx.mode === "coach", brouillon = plan.state === "draft", autres = (ctx.links || []).some((l) => l.id !== ctx.link.id && !l.paused);
    const reste = coach ? null : CP().toAnswer(plan), decider = reste && plan.can_act ? [reste.sessions && T("aDecider", { n: reste.sessions }), reste.changes && T("changements", { n: reste.changes })].filter(Boolean) : [];
    return `<li class="co-dossier" data-cp-plan="${esc(plan.id)}" data-state="${esc(plan.state)}"><div class="cm-ligne-tete"><h3 class="t-ligne">${ecrire(h.title)}</h3>${P.etat(h.stateLabel)}</div>
      ${h.dates ? P.phrase(P.majuscule(h.dates)) : ""}${h.current ? `<p class="t-texte" data-cp-current>${ecrire(h.current)}</p>` : ""}${h.goals.length ? `<ul class="cm-lignes">${h.goals.map((g) => `<li class="t-texte">${ecrire(g)}</li>`).join("")}</ul>` : ""}
      ${P.phrase(h.summary, { "data-cp-summary": true })}${coach && h.origin ? P.phrase(h.origin, { "data-cp-origin": true }) : ""}${h.link ? P.phrase(h.link, { "data-cp-readonly": true }) : ""}${decider.length ? `<p class="t-texte" data-cp-todo>${ecrire(decider.join(", "))}</p>` : ""}
      ${P.boutons(coach && brouillon && plan.can_act && chacun(T("relire"), { "data-cp-preview": plan.id }), coach && brouillon && plan.can_act && chacun(T("adapter"), { "data-cp-edit": plan.id }, "texte"), coach && brouillon && plan.can_act && chacun(T("abandonner"), { "data-cp-discard": plan.id }, "texte"),
        !brouillon && chacun(T(decider.length ? "repondre" : "ouvrir"), { "data-cp-open": plan.id }), coach && !brouillon && autres && chacun(T("copier"), { "data-cp-dup": plan.id }, "texte"), coach && plan.state === "sent" && plan.can_act && chacun(T("clore"), { "data-cp-close": plan.id }, "texte"))}</li>`;
  }

  // ctx : { C, ok(), link, links, mode, onChanged() }
  function mount(place, ctx) {
    if (!place || !ctx?.link || !CP() || !root.TitanCoachFollowup) return null;
    const { C } = ctx, coach = ctx.mode === "coach", nom = C.autre(ctx.link, ctx.mode);
    let plans = null, modeles = null, erreur = "", pause = "", serie = 0;
    const appeler = (action, donnees = {}, j = C.job()) => C.rpc(action, donnees, j, FN).catch((e) => { throw Object.assign(e, { dit: CP().message(e.message) || undefined }); });
    const leur = (id) => plans?.find((p) => p.id === id);

    function dessiner() {
      if (!ctx.ok()) return;
      // Chez le sportif, un programme reçu se montre ; aucun programme ne prend pas de place.
      if (!coach && !erreur && !pause && !plans?.length) return void C.poser(place, "");
      const lib = modeles?.programs || [];
      C.poser(place, `<div class="co-suite" data-cp>${P.section(T(coach ? "titre" : "recus"), `${P.phrase(coach ? T("aide", { nom }) : T("aideSportif"))}
        ${pause ? P.phrase(pause, { "data-cp-pause": true }) : ""}${erreur ? P.panne(erreur, { "data-cp-relire": true }) : ""}${plans === null ? (erreur ? "" : P.sablier(1)) : plans.length ? `<ul class="co-dossiers" data-cp-list>${plans.map((p) => carte(p, ctx)).join("")}</ul>` : erreur || pause ? "" : P.phrase(T("aucun"), { "data-cp-empty": true })}
        ${coach && !ctx.link.paused && plans !== null ? UI.bouton({ libelle: T("preparer"), attrs: { "data-cp-new": true } }) : ""}`)}
        ${coach && modeles ? P.section(T("modeles"), `${lib.length ? P.liste(lib.map((g) => `<div class="lig" data-cp-program="${esc(g.id)}"><span class="c"><span class="t-ligne">${ecrire(g.title)}</span><span class="t-secondaire">${ecrire([T("semaines", { n: g.weeks }), T("seances", { n: g.sessions.length }), T("version", { n: g.version })].join(", "))}</span></span>${chacun(T("modifier"), { "data-cp-tpl-edit": g.id, "aria-label": T("modifierNom", { nom: g.title }) }, "texte")}</div>`)) : P.phrase(T("aucunModele"))}
        ${chacun(T("nouveauModele"), { "data-cp-tpl-new": true })}`, { attrs: { "data-cp-library": lib.length } }) : ""}</div>`);
    }
    async function lire() {
      const n = ++serie;
      try {
        const [r, lib] = await Promise.all([appeler("link", { link_id: ctx.link.id }), coach ? appeler("library") : null]);
        if (n !== serie || !ctx.ok()) return;
        plans = r?.plans || []; modeles = lib; erreur = pause = "";
      } catch (e) {
        if (n !== serie || !ctx.ok()) return;
        // Une lecture ratée ne vide pas ce qui était lu ; un drapeau fermé, si.
        if (e.message === "FEATURE_DISABLED") { plans = modeles = null; erreur = ""; return void C.poser(place, ""); }
        pause = e.message === "COACH_CAPACITY_PAUSED" ? C.dire(e) : "";
        erreur = pause ? "" : C.dire(e);
        if (pause) plans = [];
      }
      dessiner();
    }
    const change = () => { lire(); ctx.onChanged?.(); };

    /* ----- Les modèles ----- */
    function ecrireModele(g) {
      const n = g?.weeks || 4;
      let r = null;
      brancherEditeur(C.formulaire({
        titre: g ? T("modifierNom", { nom: g.title }) : T("nouveauModele"), large: true, oui: T("enregistrerModele"), relit: false,
        corps: `${P.champ({ id: "cp-nom", nom: "title", libelle: T("nomModele"), valeur: g?.title || "", max: 100, requis: true, vide: T("sansNom") })}${champSemaines(n)}${champObjectifs(g?.goals)}${editeur(g?.sessions || [{ week: 1, day: 2, sport: "running" }], n)}${g ? P.phrase(T("modelesAide")) : ""}`,
        envoyer: async (f, d, j) => { r = await appeler("save_program", { ...(g ? { id: g.id, version: g.version } : {}), title: String(f.get("title") || ""), weeks: Number(f.get("weeks")), goals: objectifsDe(f), sessions: seancesDe(d) }, j); },
        apres: () => { UI.message({ texte: r?.unchanged ? T("inchange") : T("modeleGarde", { n: r?.version }) }); lire(); },
      }));
    }

    /* ----- Préparer : un modèle pour ce sportif, à partir d'un lundi ----- */
    const lundis = () => CP().mondays(C.borne(), 9);
    function preparer() {
      const lib = modeles?.programs || [], dates = lundis().slice(1);
      if (!lib.length) return ecrireModele(null);
      let r = null;
      return C.formulaire({
        titre: T("preparerPour", { nom }), oui: T("creer"), relit: false,
        corps: `${P.selecteur({ nom: "program", libelle: T("modele"), valeur: lib[0].id, options: lib.map((g) => ({ id: g.id, libelle: g.title, note: T("version", { n: g.version }) })) })}${P.selecteur({ nom: "start", libelle: T("debut"), valeur: dates[0], options: P.lundis(dates) })}${P.phrase(T("brouillonAide", { nom }))}`,
        envoyer: async (f, _d, j) => { r = await appeler("adapt", { link_id: ctx.link.id, program_id: String(f.get("program")), start_date: String(f.get("start")) }, j); },
        apres: () => { lire(); if (r?.plan) adapter(r.plan); },
      });
    }
    function adapter(plan) {
      const dates = [...new Set([plan.start_date, ...lundis()])].sort();
      let r = null;
      brancherEditeur(C.formulaire({
        titre: T("adapterPour", { nom }), large: true, oui: T("voirApercu"), relit: false,
        corps: `${CP().head(plan).origin ? P.phrase(CP().head(plan).origin) : ""}${P.champ({ id: "cp-nom", nom: "title", libelle: T("nomProgramme"), valeur: plan.title, max: 100, requis: true, vide: T("sansNom") })}${P.selecteur({ nom: "start", libelle: T("debut"), valeur: plan.start_date, options: P.lundis(dates) })}${champSemaines(plan.weeks)}${champObjectifs(plan.goals)}${editeur(plan.sessions, plan.weeks)}${P.phrase(T("rienEnvoye"))}`,
        envoyer: async (f, d, j) => { r = await appeler("edit", { id: plan.id, revision: plan.revision, title: String(f.get("title") || ""), start_date: String(f.get("start")), weeks: Number(f.get("weeks")), goals: objectifsDe(f), sessions: seancesDe(d) }, j); },
        apres: () => { lire(); if (r?.plan) relirePlan(r.plan); },
      }));
    }
    function relirePlan(plan) {
      const ch = CP().changes(plan), h = CP().head(plan);
      let r = null;
      C.formulaire({
        titre: T("apercuPour", { nom }), large: true, oui: T("envoyer", { nom }), relit: false,
        corps: `<div class="co-suite" data-cp-preview="${esc(plan.id)}">${P.phrase([P.majuscule(h.dates), h.origin].filter(Boolean).join(". "))}<div class="co-suite" data-cp-receive>${semainesLues(plan, "coach", false)}</div>
          ${ch.length ? P.tableau({ titre: T("differe"), colonnes: [UI.texte("coach.seance.une"), T("avant"), T("apres")], attrs: { "data-cp-changes": true }, lignes: ch.flatMap((c) => c.rows.map((x, i) => ({ attrs: { "data-kind": c.kind, "data-key": c.key }, cases: [{ dit: i ? x.label : c.label, note: i ? "" : x.label }, x.before, x.after] }))) }) : P.phrase(T("identique"), { "data-cp-changes": true })}
          ${P.phrase(T("recevra", { nom, n: plan.sessions.length }))}</div>`,
        // Après une réponse perdue, le même brouillon repart avec la même révision : le serveur répond « déjà », jamais deux envois.
        envoyer: async (_f, _d, j) => { r = await appeler("send", { id: plan.id, revision: plan.revision }, j); },
        apres: () => { UI.message({ texte: r?.already ? T("dejaEnvoye") : T("envoye", { nom }) }); change(); },
      });
    }

    /* ----- Un programme envoyé : ses semaines, ses changements, ses versions ----- */
    async function ouvrir(id, b) {
      const { ok, valeur: plan } = await C.faire(b, (j) => appeler("plan", { id }, j), { relit: false });
      if (!ok || !plan) return;
      const h = CP().head(plan), d = C.feuille({
        titre: plan.title, large: true,
        contenu: `<div class="co-suite" data-cp-detail="${esc(plan.id)}"><div class="co-bloc"><p>${P.etat(h.stateLabel)}</p>${P.phrase(P.majuscule(h.dates))}${P.phrase(h.summary, { "data-cp-summary": true })}${h.link ? P.phrase(h.link, { "data-cp-readonly": true }) : ""}${coach && h.origin ? P.phrase(h.origin) : ""}</div>
          ${!coach && plan.can_act ? reponses(plan) : ""}${semainesLues(plan, ctx.mode, coach)}
          ${P.section(T("versions"), `<ol class="co-histoire" data-cp-versions>${(plan.versions || []).map((v) => CP().version(v)).map((v) => `<li data-kind="${esc(v.kind)}"><span class="t-secondaire">${ecrire([T("versionN", { n: v.version }), v.at].filter(Boolean).join(", "))}</span><span class="t-texte">${ecrire(v.text)}</span></li>`).join("")}</ol>${P.phrase(T("versionsAide"))}`, { niveau: 3 })}</div>`,
      });
      if (!d) return;
      d.addEventListener("click", (e) => {
        const x = e.target instanceof Element ? e.target.closest("button") : null;
        if (!x || C.occupe()) return;
        if (x.dataset.cpReviseOne) { d.close(); changer(plan, { scope: "occurrence", key: x.dataset.cpReviseOne }); }
        else if (x.dataset.cpShift) { d.close(); changer(plan, { scope: x.dataset.cpShift, week: Number(x.dataset.cpWeekN) }); }
      });
      if (!coach) brancherReponses(d, plan);
    }
    function changer(plan, cible) {
      const seule = cible.scope === "occurrence", s = seule ? plan.sessions.find((x) => x.key === cible.key) : null;
      const mot = P.champ({ id: "cp-mot", nom: "note", libelle: UI.texte("coach.suivi.mot"), max: 300 });
      let donnees = null, essai = null;
      C.formulaire({
        titre: seule ? T("changerNom", { nom: s?.title || "" }) : T(cible.scope === "week" ? "decalerSemaine" : "decalerDepuis", { n: cible.week }), oui: T("voirApercu"), relit: false,
        corps: seule ? `${P.champ({ id: "cp-nom", nom: "title", libelle: UI.texte("coach.seance.nom"), valeur: s?.title || "", max: 100, requis: true, vide: UI.texte("coach.erreurs.nom") })}${P.date({ id: "cp-jour", nom: "planned_date", libelle: UI.texte("coach.seance.jour"), valeur: s?.planned_date || "", min: C.borne() })}${P.zone({ id: "cp-consignes", nom: "instructions", libelle: UI.texte("coach.seance.consignes"), valeur: s?.instructions || "" })}${mot}${P.phrase(T("changerAide", { nom }))}`
          : `${P.selecteur({ nom: "shift", libelle: T("de"), valeur: "2", options: [-7, -3, -2, -1, 1, 2, 3, 7, 14].map((n) => ({ id: String(n), libelle: T(n > 0 ? "plusTard" : "plusTot", { n: Math.abs(n) }) })) })}${mot}${P.phrase(T("decalerAide"))}`,
        envoyer: async (f, _d, j) => {
          const v = (k) => String(f.get(k) || "");
          donnees = { id: plan.id, scope: cible.scope, note: v("note"), ...(seule ? { key: cible.key, title: v("title"), planned_date: v("planned_date"), instructions: v("instructions") } : { week: cible.week, shift_days: Number(f.get("shift")) }) };
          essai = await appeler("revise", { ...donnees, dry_run: true }, j);
        },
        apres: () => apercuChangement(plan, donnees, essai),
      });
    }
    function apercuChangement(plan, donnees, essai) {
      const v = CP().revision(essai, plan), op = CP().opId();
      const contenu = `<div class="co-suite" data-cp-revision data-preview-key="${esc(v.key)}"><p class="t-texte" data-cp-revision-counts>${ecrire(v.counts)}</p>
        <ul class="co-dossiers">${v.effects.map((e) => `<li class="co-dossier" data-cp-effect="${esc(e.effect)}" data-key="${esc(e.key)}"><div class="cm-ligne-tete"><p class="t-ligne">${ecrire(e.title)}</p>${P.etat(e.label)}</div>${P.phrase(e.text)}${e.rows.length ? avantApres(e.rows, UI.texte("coach.suivi.change")) : ""}</li>`).join("")}</ul>
        ${v.note ? P.phrase(UI.texte("coach.suivi.tonMot", { mot: v.note })) : ""}${v.applies ? "" : P.phrase(T("rienAppliquer"))}</div>`;
      if (!v.applies) return void C.feuille({ titre: v.title, large: true, contenu });
      let r = null;
      C.formulaire({
        titre: v.title, large: true, oui: T("appliquer"), relit: false, corps: contenu,
        // L'identifiant appartient à cet aperçu : un nouvel essai rejoue le même changement et n'en crée pas un second.
        envoyer: async (_f, _d, j) => { r = await appeler("revise", { ...donnees, preview_key: v.key, op_id: op }, j); },
        apres: () => { UI.message({ texte: r?.already ? T("dejaApplique") : T("applique", { n: r?.version }) }); change(); },
      });
    }

    /* ----- Le sportif répond ----- */
    function reponses(plan) {
      const attendues = plan.sessions.filter((r) => ["awaiting", "to_discuss"].includes(r.state) || (r.pending_change && typeof r.pending_change === "object"));
      if (!attendues.length) return P.phrase(T("rienADecider"), { "data-cp-nothing": true });
      const rep = (id) => ({ id, libelle: T(`reponses.${id}`) });
      return `<div data-cp-answers>${P.section(T("mesReponses"), `${attendues.map((r) => {
        const autre = r.pending_change && typeof r.pending_change === "object";
        return `<div class="co-bloc" data-cp-answer="${esc(r.key)}">${P.reponse({ nom: `a-${r.key}`, libelle: r.title, detail: P.majuscule(P.jourLong(r.planned_date)), options: (autre ? ["accept_change", "keep_version"] : ["accept", "decline", "discuss"]).map(rep) })}${autre ? "" : `<div data-cp-note hidden>${P.champ({ id: `cp-note-${r.key}`, nom: `n-${r.key}`, libelle: T("discuter"), max: 300 })}</div>`}</div>`;
      }).join("")}<p class="t-secondaire e" role="alert" data-erreur></p>${UI.bouton({ libelle: T("envoyerReponses"), attrs: { "data-cp-send-answers": true } })}${chacun(T("toutAccepter"), { "data-cp-accept-all": true }, "texte")}`, { niveau: 3 })}</div>`;
    }
    function brancherReponses(d, plan) {
      const bloc = d.querySelector("[data-cp-answers]");
      if (!bloc) return;
      P.brancherChoix(d, { choisir: C.choisir, suivre: C.suivre });
      bloc.addEventListener("change", (e) => {
        const mot = e.target.closest("[data-cp-answer]")?.querySelector("[data-cp-note]");
        if (mot && e.target.type === "hidden") mot.hidden = e.target.value !== "discuss";
      });
      const envoyer = async (b, donnees) => {
        const { ok, valeur: r } = await C.faire(b, (j) => appeler("answer", { id: plan.id, ...donnees }, j), { relit: false });
        if (!ok) return;
        if (d.open) d.close();
        UI.message({ texte: T((r?.results || []).some((x) => x.effect !== "unchanged") ? "repondu" : "dejaRepondu") });
        change();
      };
      bloc.addEventListener("click", (e) => {
        const b = e.target instanceof Element ? e.target.closest("[data-cp-accept-all], [data-cp-send-answers]") : null;
        if (!b) return;
        if (b.hasAttribute("data-cp-accept-all")) return void envoyer(b, { all: "accept" });
        const choix = {};
        for (const x of bloc.querySelectorAll("[data-cp-answer]")) {
          const cle = x.dataset.cpAnswer, v = x.querySelector("input[type=hidden]").value;
          if (v) choix[cle] = { answer: v, note: x.querySelector(`[name="n-${CSS.escape(cle)}"]`)?.value || "" };
        }
        const decisions = CP().answers(choix);
        if (!decisions.length) { bloc.querySelector("[data-erreur]").textContent = UI.insecables(T("choisisUne")); return; }
        envoyer(b, { decisions });
      });
    }

    /* ----- Copier, abandonner, terminer ----- */
    function copier(plan) {
      const autres = (ctx.links || []).filter((l) => l.id !== ctx.link.id && !l.paused), dates = lundis().slice(1);
      let pour = null;
      C.formulaire({
        titre: T("copierNom", { nom: plan.title }), oui: T("creer"), relit: false,
        corps: `${P.selecteur({ nom: "link", libelle: T("pour"), valeur: autres[0]?.id, options: autres.map((l) => ({ id: l.id, libelle: C.autre(l, "coach") })) })}${P.selecteur({ nom: "start", libelle: T("debut"), valeur: dates[0], options: P.lundis(dates) })}${P.phrase(T("copierAide", { nom }))}`,
        envoyer: async (f, _d, j) => { pour = autres.find((l) => l.id === f.get("link")); await appeler("adapt", { link_id: String(f.get("link")), plan_id: plan.id, start_date: String(f.get("start")) }, j); },
        apres: () => { if (pour) UI.message({ texte: T("copie", { nom: C.autre(pour, "coach") }) }); },
      });
    }
    const confirmer = async (question, action, donnees) => { if ((await C.confirmer(question, (j) => appeler(action, donnees, j), { relit: false })).ok) change(); };

    place.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (!b || !ctx.ok() || C.occupe()) return;
      const d = b.dataset, p = leur(d.cpEdit || d.cpPreview || d.cpDiscard || d.cpDup || d.cpClose || "");
      if (b.hasAttribute("data-cp-relire")) { erreur = ""; dessiner(); lire(); }
      else if (b.hasAttribute("data-cp-new")) preparer();
      else if (b.hasAttribute("data-cp-tpl-new")) ecrireModele(null);
      else if (d.cpTplEdit) ecrireModele(modeles?.programs?.find((g) => g.id === d.cpTplEdit));
      else if (d.cpOpen) ouvrir(d.cpOpen, b);
      else if (d.cpEdit && p) adapter(p);
      else if (d.cpPreview && p) relirePlan(p);
      else if (d.cpDup && p) copier(p);
      else if (d.cpDiscard && p) confirmer({ titre: T("abandonnerTitre"), phrase: T("abandonnerPhrase", { nom }), oui: T("abandonner") }, "discard", { id: p.id, revision: p.revision });
      else if (d.cpClose && p) confirmer({ titre: T("cloreTitre"), phrase: T("clorePhrase", { nom }), oui: T("clore") }, "close", { id: p.id, revision: p.revision });
    });
    dessiner();
    lire();
    return { reload: lire };
  }

  root.TitanCoachPrograms = { mount };
})(window);
