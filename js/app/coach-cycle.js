/* TITAN · Les bilans de cycle (HUMAN DESIGN III, lot L8), derrière screens.coach_cycle_report : fermé, rien n'existe.
   Chaque appel passe par titan_coach_cycle_v1, qui relit le partage à chaque fois. Le coach relit un programme envoyé : ses chiffres
   et leurs sources, ses constats, ses décisions, puis il le propose. Le sportif choisit ce qu'il partage, élément par élément, et
   valide ; il peut retirer un élément ou tout l'accès. js/core/coach-cycle.js décide ; ici, on montre et on envoie. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, P = root.TitanCoachUI;
  const { esc, ecrire } = UI;
  const T = (cle, v) => UI.texte(`coach.cycles.${cle}`, v);
  const CY = () => root.TitanCoachCycle;
  const FN = "titan_coach_cycle_v1";
  const titre = (dit) => `<h3 class="t-ligne">${ecrire(dit)}</h3>`;
  const bloc = (dit, contenu, attrs = {}) => `<section class="co-bloc"${UI.attributs(attrs)}>${titre(dit)}${contenu}</section>`;

  /* ---------- Ce que lisent le brouillon, la proposition et la version validée ---------- */
  /** Les listes de séances d'un chiffre, ouvertes dans une feuille. */
  const sources = [];
  function chiffres(t) {
    if (!t.figures.length) return "";
    return `${bloc(T("chiffres"), `<p class="t-secondaire" data-cy-period>${ecrire(P.majuscule(t.period))}</p><ul class="cm-liste" data-cy-figures>${t.figures.map((f) => {
      const dedans = `<span class="c"><span class="t-ligne">${ecrire(f.label)}</span><span class="t-secondaire" data-cy-source>${ecrire([f.count, f.source].filter(Boolean).join(". "))}</span></span><span class="t-chiffre-rangee" data-cy-value>${ecrire(f.value)}</span>`;
      return `<li data-cy-figure="${esc(f.id)}"${f.unit ? ` data-unit="${esc(f.unit)}"` : ""}>${f.sources.length ? `<button type="button" class="lig" aria-haspopup="dialog" data-cy-sources="${sources.push({ nom: f.label, liste: f.sources }) - 1}">${dedans}${UI.icone("chevron", "fin")}</button>` : `<div class="lig">${dedans}</div>`}</li>`;
    }).join("")}</ul>`)}
      ${P.tableau({ titre: T("semaines"), colonnes: [T("semaine"), T("prevues"), T("faites"), T("reportees")], attrs: { "data-cy-weeks": true }, lignes: t.weeks.map((w) => ({ attrs: { "data-week": w.week }, cases: [{ dit: w.label, note: P.majuscule(w.period) }, w.planned, w.done, w.moved] })) })}
      ${t.outside ? P.phrase(t.outside.text, { "data-cy-outside": true }) : ""}`;
  }
  const seance = (v, plus = "") => `<li class="co-dossier" data-cy-session="${esc(v.key)}" data-outcome="${esc(v.outcome)}" data-tone="${esc(v.tone)}"><div class="cm-ligne-tete"><p class="t-ligne">${ecrire(v.title)}</p>${P.etat(v.label, v.tone)}</div>
    ${P.phrase(v.sport)}${P.valeurs([...v.dates.map((x) => [x.label, x.text, { "data-date": x.key }]), ...(v.measure ? [[T("mesure"), v.measure, { "data-cy-measure": true }]] : [])])}${v.text ? P.phrase(v.text) : ""}${plus}</li>`;
  const note = (v) => (v.note ? `<p class="t-texte co-consignes" data-cy-note>${ecrire(T("saNote", { mot: v.note }))}</p>` : "");
  const seances = (liste, plus = note) => bloc(T("seances"), `<ul class="co-dossiers" data-cy-sessions>${(liste || []).map((s) => { const v = CY().session(s); return seance(v, plus(v, s)); }).join("")}</ul>`);
  const constats = (observations, liste) => bloc(T("constats"), observations?.length ? `<ul class="co-dossiers" data-cy-observations>${observations.map((o) => CY().observation(o, liste)).map((o) => `<li class="co-dossier" data-cy-observation="${esc(o.key)}"><p class="t-texte">${ecrire(o.text)}</p>${o.sources.length ? `<p class="t-secondaire">${o.sources.map((s) => `<span data-key="${esc(s.key)}">${ecrire(s.text)}</span>`).join(", ")}</p>` : ""}</li>`).join("")}</ul>` : P.phrase(T("aucunConstat")));
  const decisions = (liste) => bloc(T("decisions"), liste?.length ? `<ul class="co-dossiers" data-cy-decisions>${liste.map((x) => CY().decision(x)).map((x) => `<li class="co-dossier" data-cy-decision="${esc(x.key)}" data-state="${esc(x.state || "")}"><div class="cm-ligne-tete"><p class="t-ligne">${ecrire(x.text)}</p>${x.stateLabel ? P.etat(x.stateLabel) : ""}</div>${P.phrase([x.kindLabel, x.sport].filter(Boolean).join(", "))}</li>`).join("")}</ul>` : P.phrase(T("aucuneDecision")));
  const points = (liste, plus = () => "") => (liste?.length ? bloc(T("points"), `<ul class="co-dossiers" data-cy-checkins>${liste.map((c) => CY().checkin(c)).map((c) => `<li class="co-dossier" data-cy-checkin="${esc(c.week)}"><p class="t-ligne">${ecrire(c.label)}</p>${P.phrase(c.scores.replaceAll(" · ", ", "))}${c.note ? `<p class="t-texte">${ecrire(c.note)}</p>` : ""}${plus(c)}</li>`).join("")}</ul>`) : "");
  /** La version validée, la même pour les deux. mien : le sportif peut en retirer chaque élément. */
  function validee(pub, mien) {
    const retirer = (genre, cle, dit) => (mien ? P.petit(dit, { "data-cy-retract": genre, "data-key": cle }, "texte") : "");
    return `<div class="co-suite" data-cy-published="${pub.version}">${chiffres(CY().totals(pub.totals, pub.sessions))}
      ${seances(pub.sessions, (v) => `${note(v)}${mien && (v.note || v.measure) ? P.boutons(v.note && retirer("note", v.key, T("retirerNote")), v.measure && retirer("measure", v.key, T("retirerMesure"))) : ""}`)}
      ${points(pub.checkins, (c) => retirer("checkin", c.week, T("retirerPoint")))}${constats(pub.observations, pub.sessions)}${decisions(pub.decisions)}
      ${pub.athlete_note ? bloc(T("motSportif"), `<p class="t-texte" data-cy-word>${ecrire(pub.athlete_note)}</p>${retirer("word", "word", T("retirerMot"))}`) : ""}
      ${(pub.retracted || []).length ? P.phrase(T("retires", { liste: pub.retracted.map((x) => CY().retractedLine(x)).join(", ") }), { "data-cy-retracted": true }) : ""}</div>`;
  }
  function telecharger(fichier) {
    const url = URL.createObjectURL(new Blob([fichier.text], { type: fichier.mime })), a = Object.assign(document.createElement("a"), { href: url, download: fichier.filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  const alerte = '<p class="t-secondaire e" role="alert" tabindex="-1" data-erreur></p><p class="t-secondaire" role="status" data-etat></p>';

  // ctx : { C, ok(), link, mode, onChanged(), onPlans() } ; ctx.ended : les bilans des suivis que le sportif a arrêtés, en lecture un an.
  function mount(place, ctx) {
    if (!place || !ctx?.link || !CY() || !root.TitanCoachFollowup) return null;
    const { C } = ctx, coach = ctx.mode === "coach", finis = !coach && ctx.ended === true, nom = finis ? T("leCoach") : C.autre(ctx.link, ctx.mode);
    let cycles = null, bilans = [], erreur = "", serie = 0;
    const appeler = (action, donnees = {}, j = C.job()) => C.rpc(action, donnees, j, FN).catch((e) => { throw Object.assign(e, { dit: CY().message(e.message) || undefined }); });
    const agir = (b, action) => C.faire(b, action, { relit: false });
    const bilanDe = (id) => bilans.find((r) => r.plan_id === id);

    function carte(c) {
      const r = bilanDe(c.plan_id), h = r ? CY().head(r, ctx.mode) : null, aValider = !coach && r?.state === "proposed" && r.can_act;
      return `<li class="co-dossier" data-cy-cycle="${esc(c.plan_id)}" data-state="${esc(r?.state || "none")}" data-hosted="${esc(r?.hosted || "none")}"><div class="cm-ligne-tete"><h3 class="t-ligne">${ecrire(c.title)}</h3>${P.etat(h?.stateLabel || T(c.state === "closed" ? "cycleFini" : "cycleEnCours"))}</div>
        ${P.phrase(P.majuscule(CY().period({ from: c.start_date, to: c.end_date })))}${h?.hostedLabel ? P.phrase([h.hostedLabel, h.versionText].filter(Boolean).join(", "), { "data-cy-hosted": true }) : ""}
        ${h?.returned ? P.phrase(h.returned, { "data-cy-returned": true }) : ""}${h?.next ? P.phrase(h.next, { "data-cy-next-plan": true }) : ""}${h?.link ? P.phrase(h.link, { "data-cy-readonly": true }) : ""}${!r && coach ? P.phrase(T("sansBilan")) : ""}
        ${P.boutons(!r && coach && !ctx.link.paused && P.petit(T("preparer"), { "data-cy-start": c.plan_id }), r && P.petit(T(aValider ? "relire" : "ouvrir"), { "data-cy-open": r.id }))}</li>`;
    }
    function dessiner() {
      if (!ctx.ok()) return;
      const liste = (cycles || []).filter((c) => coach || bilanDe(c.plan_id));
      // Un sportif sans bilan ne voit rien : ni titre, ni attente.
      if (!coach && !erreur && !liste.length) return void C.poser(place, "");
      C.poser(place, P.section(T(finis ? "titreFinis" : "titre"), `${P.phrase(finis ? T("aideFinis") : coach ? T("aide", { nom }) : T("aideSportif"))}${erreur ? P.panne(erreur, { "data-cy-relire": true }) : ""}
        ${cycles === null ? (erreur ? "" : P.sablier(1)) : liste.length ? `<ul class="co-dossiers" data-cy-list>${liste.map(carte).join("")}</ul>` : erreur ? "" : P.phrase(T("aucun"), { "data-cy-empty": true })}`, { attrs: { [finis ? "data-cy-ended" : "data-cy"]: true } }));
    }
    async function lire() {
      const n = ++serie;
      try {
        const r = await (finis ? appeler("athlete") : appeler("link", { link_id: ctx.link.id }));
        if (n !== serie || !ctx.ok()) return;
        if (finis) {
          bilans = (r?.reports || []).filter((x) => x.link_state === "revoked");
          cycles = bilans.map((x) => ({ plan_id: x.plan_id, title: [x.plan?.title, x.coach_name].filter(Boolean).join(", "), start_date: x.plan?.start_date, end_date: x.plan?.end_date, state: x.plan?.state }));
        } else { cycles = r?.cycles || []; bilans = r?.reports || []; }
        erreur = "";
      } catch (e) {
        if (n !== serie || !ctx.ok()) return;
        if (e.message === "FEATURE_DISABLED") { cycles = null; bilans = []; erreur = ""; return void C.poser(place, ""); }
        // Un partage arrêté ou en pause ne laisse rien de ce qui était lu ; une panne de réseau ne retire rien.
        if (["SHARING_UNAVAILABLE", "COACH_CAPACITY_PAUSED"].includes(e.message)) { cycles = null; bilans = []; }
        erreur = C.dire(e);
      }
      dessiner();
    }
    const change = () => { lire(); ctx.onChanged?.(); };
    const ouvrirSources = (b) => { const s = sources[Number(b.dataset.cySources)]; if (s) C.feuille({ titre: s.nom, contenu: `<ul class="co-dossiers" data-cy-source-list>${s.liste.map((x) => `<li class="t-texte" data-key="${esc(x.key)}">${ecrire(P.majuscule(x.text))}</li>`).join("")}</ul>` }); };

    /* ----- Le coach : son brouillon, puis la version validée ----- */
    let rang = 0;
    const ditSources = (n) => (n ? T("seancesLiees", { n }) : T("aucuneSeance"));
    const constatEcrit = (o) => { const id = `cy-${++rang}`; return `<fieldset class="co-rang" data-rang data-cy-obs data-key="${esc(o.key || "")}"><legend class="hors-ecran">${ecrire(T("constat"))}</legend>${P.zone({ id, nom: "text", libelle: T("constat"), valeur: o.text || "", max: 300, requis: true, vide: T("sansConstat"), lignes: 2 })}
      <div class="co-choix"><input type="hidden" name="sources" value="${esc((o.sources || []).join(","))}"><button type="button" class="lig" data-cy-pick-sources aria-haspopup="dialog"><span class="c"><span class="t-secondaire">${ecrire(T("appui"))}</span><span class="t-ligne" data-dit>${ecrire(ditSources((o.sources || []).length))}</span></span>${UI.icone("chevronDown", "fin")}</button></div>${P.petit(T("retirerConstat"), { "data-cy-remove": true }, "texte")}</fieldset>`; };
    const decisionEcrite = (x) => { const id = `cy-${++rang}`; return `<fieldset class="co-rang" data-rang data-cy-dec data-key="${esc(x.key || "")}"><legend class="hors-ecran">${ecrire(T("decision"))}</legend>${P.reponse({ nom: "kind", libelle: T("genre"), valeur: x.kind === "session" ? "session" : "goal", options: [{ id: "goal", libelle: T("objectif") }, { id: "session", libelle: UI.texte("coach.seance.une") }] })}
      <div data-cy-sport${x.kind === "session" ? "" : " hidden"}>${P.selecteur({ nom: "sport", libelle: UI.texte("coach.seance.sport"), valeur: x.sport || "running" })}</div>${P.champ({ id, nom: "text", libelle: T("decision"), valeur: x.text || "", max: 140, requis: true, vide: T("sansDecision") })}${x.state ? P.phrase(T("dejaRepondu", { reponse: CY().decision(x).stateLabel })) : ""}${P.petit(T("retirerDecision"), { "data-cy-remove": true }, "texte")}</fieldset>`; };
    const editeur = (b) => `<div class="co-suite" data-cy-editor>${bloc(T("mesConstats"), `<div class="co-rangs" data-cy-obs-rows>${(b.observations || []).map(constatEcrit).join("")}</div>${P.petit(T("ajouterConstat"), { "data-cy-add": "obs" })}`)}
      ${bloc(T("decisions"), `${P.phrase(T("decisionsAide", { nom }))}<div class="co-rangs" data-cy-dec-rows>${(b.decisions || []).map(decisionEcrite).join("")}</div>${P.petit(T("ajouterDecision"), { "data-cy-add": "dec" })}`)}</div>`;
    const ecrits = (d) => ({
      observations: [...d.querySelectorAll("[data-cy-obs]")].map((f) => ({ ...(f.dataset.key ? { key: f.dataset.key } : {}), text: f.querySelector("[name=text]").value, sources: f.querySelector("[name=sources]").value.split(",").filter(Boolean) })),
      decisions: [...d.querySelectorAll("[data-cy-dec]")].map((f) => ({ ...(f.dataset.key ? { key: f.dataset.key } : {}), kind: f.querySelector("[name=kind]").value, text: f.querySelector("[name=text]").value, sport: f.querySelector("[name=sport]").value })),
    });
    /** Les séances sur lesquelles un constat s'appuie : une feuille, une case par séance. */
    function choisirSources(b, liste) {
      const f = b.closest("[data-rang]"), cache = f.querySelector("[name=sources]"), deja = new Set(cache.value.split(",").filter(Boolean));
      const d = C.feuille({ titre: T("appui"), contenu: `<div data-cy-picks>${(liste || []).map((s) => CY().session(s)).map((v) => UI.interrupteur({ libelle: v.title, detail: `${P.majuscule(v.dayText)}, ${v.label}`, coche: deja.has(v.key), attrs: { name: "source", value: v.key } })).join("")}</div>`, pied: UI.bouton({ libelle: T("garder"), attrs: { "data-fermer": true } }) });
      d?.addEventListener("change", () => {
        const pris = [...d.querySelectorAll("[name=source]:checked")].map((x) => x.value);
        cache.value = pris.join(",");
        b.querySelector("[data-dit]").innerHTML = ecrire(ditSources(pris.length));
      });
    }

    function bilanCoach(premier) {
      let bilan = premier;
      const d = C.feuille({ titre: T("bilanDe", { nom: premier.plan?.title || "" }), large: true, contenu: '<div class="co-suite" data-cy-corps></div>' });
      if (!d) return;
      const corps = d.querySelector("[data-cy-corps]");
      P.brancherChoix(d, { choisir: C.choisir, suivre: C.suivre });
      function dessinerBilan() {
        const h = CY().head(bilan, "coach"), b = bilan.draft || {}, pub = bilan.published, propose = bilan.state === "proposed", peut = !propose && bilan.can_act;
        corps.innerHTML = `<div class="co-bloc"><p>${P.etat(h.stateLabel, "", { "data-cy-state": true })}</p>${P.phrase(P.majuscule(h.dates))}${h.returned ? `<p class="t-texte" data-cy-returned>${ecrire(h.returned)}</p>` : ""}</div>
          ${bilan.hosted === "none" ? "" : `<section class="co-suite" data-cy-hosted="${esc(bilan.hosted)}"><div class="co-bloc">${titre([h.hostedLabel, h.versionText].filter(Boolean).join(", "))}${P.phrase(h.hostedText)}${h.next ? P.phrase(h.next, { "data-cy-next-plan": true }) : ""}
            ${pub ? `${P.boutons(!bilan.next_plan && P.petit(T("suivant"), { "data-cy-next": true }), h.exportAllowed && P.petit(T("fichier"), { "data-cy-export": true }, "texte"), bilan.state !== "published" && P.petit(T("lireValidee"), { "data-cy-read": true }, "texte"))}${P.phrase(h.exportAllowed ? CY().EXPORT_NOTICE.coach : T("sansFichier", { nom }), { "data-cy-export-notice": true })}` : ""}</div>${pub && bilan.state === "published" ? validee(pub, false) : ""}</section>`}
          <div class="co-bloc">${titre(propose ? T("proposeA", { nom }) : T("brouillon"))}${P.phrase(T(propose ? "proposeAide" : "brouillonAide", { nom }))}</div>
          ${chiffres(CY().totals(b.totals, b.sessions))}${seances(b.sessions)}${peut ? editeur(b) : `${constats(b.observations, b.sessions)}${decisions(b.decisions)}`}
          <div class="co-forme">${alerte}${peut ? `${UI.bouton({ libelle: T("proposer", { nom }), attrs: { "data-cy-propose": true } })}${UI.bouton({ libelle: T("enregistrer"), genre: "texte", attrs: { "data-cy-save": true } })}` : ""}${propose && bilan.can_act ? UI.bouton({ libelle: T("reprendre"), genre: "second", attrs: { "data-cy-recall": true } }) : ""}</div>`;
      }
      // Ce qui a été enregistré en dernier : proposer à nouveau après une réponse perdue n'enregistre pas une seconde fois.
      let garde = null;
      const enregistrer = async (j) => {
        const contenu = ecrits(d), cle = JSON.stringify(contenu);
        if (cle === garde) return;
        bilan = (await appeler("save", { id: bilan.id, revision: bilan.revision, ...contenu }, j)).report;
        garde = cle;
      };
      const manque = () => { const x = [...d.querySelectorAll("[data-cy-editor] [required]")].find((c) => !c.value.trim()); if (x) { d.querySelector("[data-erreur]").textContent = UI.insecables(x.dataset.vide); x.focus(); } return Boolean(x); };
      d.addEventListener("change", (e) => { if (e.target.name === "kind") e.target.closest("[data-cy-dec]").querySelector("[data-cy-sport]").hidden = e.target.value !== "session"; });
      d.addEventListener("click", async (e) => {
        const b = e.target instanceof Element ? e.target.closest("button") : null, dit = b?.dataset;
        if (!b || C.occupe()) return;
        if (dit.cySources) return ouvrirSources(b);
        if (b.hasAttribute("data-cy-pick-sources")) return choisirSources(b, bilan.draft?.sessions);
        if (b.hasAttribute("data-cy-read")) return void C.feuille({ titre: T("versionValidee"), large: true, contenu: validee(bilan.published, false) })?.addEventListener("click", (x) => { const s = x.target instanceof Element ? x.target.closest("[data-cy-sources]") : null; if (s) ouvrirSources(s); });
        if (b.hasAttribute("data-cy-remove")) { const f = b.closest("fieldset"), suite = f.parentElement.nextElementSibling; f.remove(); return suite?.focus(); }
        if (dit.cyAdd) {
          const constat = dit.cyAdd === "obs", rangs = d.querySelector(constat ? "[data-cy-obs-rows]" : "[data-cy-dec-rows]");
          if (rangs.children.length >= (constat ? 8 : 5)) return void UI.message({ texte: T(constat ? "tropConstats" : "tropDecisions") });
          rangs.insertAdjacentHTML("beforeend", constat ? constatEcrit({}) : decisionEcrite({}));
          return rangs.lastElementChild.querySelector("[name=text]").focus();
        }
        if (b.hasAttribute("data-cy-save")) { if (manque()) return; if ((await agir(b, enregistrer)).ok) { dessinerBilan(); UI.message({ texte: T("enregistre") }); lire(); } return; }
        if (b.hasAttribute("data-cy-propose")) {
          if (manque()) return;
          // Un nouvel essai après une réponse perdue propose la même révision : le serveur répond « déjà ».
          const { ok, valeur: r } = await agir(b, async (j) => { await enregistrer(j); return appeler("propose", { id: bilan.id, revision: bilan.revision }, j); });
          if (!ok) return;
          bilan = r.report;
          dessinerBilan();
          UI.message({ texte: r.already ? T("dejaPropose") : T("propose", { nom }) });
          return change();
        }
        if (b.hasAttribute("data-cy-recall")) { const { ok, valeur: r } = await agir(b, (j) => appeler("recall", { id: bilan.id, revision: bilan.revision }, j)); if (ok) { bilan = r.report; garde = null; dessinerBilan(); change(); } return; }
        if (b.hasAttribute("data-cy-export")) { const { ok, valeur: x } = await agir(b, (j) => appeler("export", { id: bilan.id }, j)); if (ok) { telecharger(CY().exportFile(x)); UI.message({ texte: T("telecharge") }); } return; }
        if (b.hasAttribute("data-cy-next")) { d.close(); suivant(bilan); }
      });
      dessinerBilan();
    }
    function suivant(bilan) {
      const dates = (root.TitanCoachProgram?.mondays?.(C.borne(), 9) || []).slice(1), oui = (bilan.published?.decisions || []).map((x) => CY().decision(x)).filter((x) => x.approved);
      let r = null;
      C.formulaire({
        titre: T("suivant"), oui: UI.texte("coach.programmes.creer"), relit: false,
        corps: `${P.phrase(T("suivantAide", { nom }))}${oui.length ? P.valeurs(oui.map((x) => [x.kindLabel, x.text]), { "data-cy-approved": true }) : P.phrase(T("aucunAccord"), { "data-cy-approved": true })}${P.selecteur({ nom: "start", libelle: UI.texte("coach.programmes.debut"), valeur: dates[0], options: P.lundis(dates) })}`,
        envoyer: async (f, _d, j) => { r = await appeler("next", { id: bilan.id, start_date: String(f.get("start")) }, j); },
        apres: () => { UI.message({ texte: T(r?.already ? "brouillonDeja" : "brouillonCree") }); change(); ctx.onPlans?.(); },
      });
    }

    /* ----- Le sportif : ce que son coach verra, puis ce qu'il voit ----- */
    function bilanSportif(premier) {
      let bilan = premier, valide = premier.state === "proposed" && premier.can_act, choix = null, op = null;
      const d = C.feuille({ titre: T("bilanDe", { nom: premier.plan?.title || "" }), large: true, contenu: '<div class="co-suite" data-cy-corps></div>' });
      if (!d) return;
      const corps = d.querySelector("[data-cy-corps]");
      P.brancherChoix(d, { choisir: C.choisir, suivre: C.suivre });
      function aValider() {
        const p = bilan.proposal, s = p.sessions || [];
        choix = choix || CY().choices(p);
        op = op || CY().opId();
        const pris = (genre, cle, libelle, detail, plus = {}) => UI.interrupteur({ libelle, detail, coche: Boolean(choix[genre][cle]), attrs: { "data-cy-pick": genre, value: cle }, ...plus });
        return `<div class="co-suite" data-cy-validate>${bilan.state === "proposed" ? "" : P.phrase(T("nouvelleVersion"))}${constats(p.observations, s)}
          ${bloc(T("aDecider"), `${P.phrase(T("aDeciderAide"))}<div class="co-rangs" data-cy-answers>${(p.decisions || []).map((x) => CY().decision(x)).map((x) => `<div data-cy-decision="${esc(x.key)}">${P.reponse({ nom: `d-${x.key}`, libelle: x.text, detail: [x.kindLabel, x.sport].filter(Boolean).join(", "), options: [{ id: "approve", libelle: T("approuver") }, { id: "decline", libelle: T("refuser") }] })}</div>`).join("") || P.phrase(T("aucuneDecision"))}</div>`)}
          <div class="co-suite" data-cy-share>${bloc(T("jePartage"), P.phrase(T("jePartageAide")))}
            ${seances(s, (v, brut) => (brut.measure ? `<div>${pris("measures", v.key, T("partagerMesure"), v.measure)}${brut.note ? pris("notes", v.key, T("partagerNote"), brut.note, { inactif: !choix.measures[v.key] }) : ""}</div>` : ""))}
            ${(p.checkins || []).length ? bloc(T("mesPoints"), `<div>${p.checkins.map((c) => CY().checkin(c)).map((c) => pris("checkins", c.week, c.label, [c.scores.replaceAll(" · ", ", "), c.note].filter(Boolean).join(". "))).join("")}</div>`) : ""}
            <p class="t-texte" data-cy-share-summary aria-live="polite">${ecrire(CY().shareSummary(p, choix))}</p></div>
          <div class="co-forme">${UI.interrupteur({ libelle: T("autoriserFichier", { nom }), coche: Boolean(bilan.allow_export), attrs: { name: "allow_export" } })}${P.phrase(CY().SHARE_NOTICE, { "data-cy-share-notice": true })}
            ${P.champ({ id: "cy-mot", nom: "note", libelle: T("monMot"), max: 300 })}${P.reponse({ nom: "understood", libelle: T("clair"), options: [{ id: "clear", libelle: T("ouiClair") }, { id: "unsure", libelle: T("pasClair") }] })}
            ${alerte}${UI.bouton({ libelle: T("valider"), attrs: { "data-cy-validate-go": true } })}${bilan.state === "proposed" ? UI.bouton({ libelle: T("renvoyer", { nom }), genre: "texte", attrs: { "data-cy-return": true } }) : UI.bouton({ libelle: T("revenir"), genre: "texte", attrs: { "data-cy-back": true } })}</div></div>`;
      }
      function aLire() {
        const h = CY().head(bilan, "athlete"), pub = bilan.published, enLigne = bilan.hosted === "online", peut = Boolean(bilan.proposal && bilan.can_act), refaire = peut && (bilan.state === "proposed" || ["withdrawn", "revalidate"].includes(bilan.hosted));
        return `<div class="co-bloc"><p>${P.etat(h.hostedLabel || h.stateLabel, "", { "data-cy-state": true })}</p>${P.phrase(P.majuscule(h.dates))}${h.link ? P.phrase(h.link, { "data-cy-readonly": true }) : ""}${bilan.hosted === "none" ? "" : `<p class="t-texte" data-cy-hosted-text>${ecrire([h.versionText, h.hostedText].filter(Boolean).join(". "))}</p>`}${h.next ? P.phrase(h.next, { "data-cy-next-plan": true }) : ""}</div>
          <div class="co-forme">${alerte}${peut ? UI.bouton({ libelle: T(bilan.state === "proposed" ? "relire" : refaire ? "revalider" : "changerPartage"), genre: refaire ? "principal" : "second", attrs: { "data-cy-revalidate": true } }) : ""}
            ${pub ? P.boutons(P.petit(T("monFichier"), { "data-cy-export": true }, "texte"), enLigne && P.petit(T("retirerAcces"), { "data-cy-withdraw": true }, "texte")) : ""}</div>
          ${pub ? `${bloc(T(enLigne ? "ceQuIlVoit" : "maVersion"), P.phrase(T(enLigne ? "ceQuIlVoitAide" : "maVersionAide")))}${validee(pub, true)}
            ${bloc(T("fichiers"), `${P.phrase(CY().SHARE_NOTICE, { "data-cy-share-notice": true })}${(bilan.exports || []).length ? `<ul class="cm-lignes" data-cy-exports>${bilan.exports.map((x) => `<li class="t-texte" data-role="${esc(x.role)}">${ecrire(CY().exportLine(x))}</li>`).join("")}</ul>` : P.phrase(T("aucunFichier"), { "data-cy-exports": true })}`)}
            ${bloc(T("versions"), `<ol class="cm-lignes" data-cy-versions>${(bilan.versions || []).map((v) => `<li class="t-texte">${ecrire(CY().versionLine(v))}</li>`).join("")}</ol>`)}` : ""}`;
      }
      const dessinerBilan = () => { corps.innerHTML = valide && bilan.proposal ? aValider() : aLire(); };
      const autrement = (v) => { valide = v; choix = op = null; dessinerBilan(); d.querySelector("h2").focus(); d.querySelector(".feuille-corps").scrollTop = 0; };
      const relire = async (j) => { bilan = await appeler("report", { id: bilan.id }, j); };
      d.addEventListener("change", (e) => {
        const genre = e.target.dataset?.cyPick, cle = e.target.value;
        if (!genre || !choix) return;
        choix[genre][cle] = e.target.checked;
        if (genre === "measures") {
          // Une note ne part jamais sans la mesure de sa séance.
          const n = d.querySelector(`[data-cy-pick="notes"][value="${CSS.escape(cle)}"]`);
          if (n) { n.disabled = !e.target.checked; if (!e.target.checked) { n.checked = false; choix.notes[cle] = false; } }
        }
        d.querySelector("[data-cy-share-summary]").textContent = UI.insecables(CY().shareSummary(bilan.proposal, choix));
      });
      d.addEventListener("click", async (e) => {
        const b = e.target instanceof Element ? e.target.closest("button") : null;
        if (!b || C.occupe()) return;
        if (b.dataset.cySources) return ouvrirSources(b);
        if (b.hasAttribute("data-cy-revalidate")) return autrement(true);
        if (b.hasAttribute("data-cy-back")) return autrement(false);
        if (b.hasAttribute("data-cy-validate-go")) {
          const reponses = {};
          for (const x of d.querySelectorAll("[data-cy-answers] input[type=hidden]")) if (x.value) reponses[x.name.slice(2)] = x.value;
          // L'identifiant appartient à cette lecture : un nouvel essai rejoue la même validation, sans seconde version.
          const donnees = { id: bilan.id, ...CY().validation(bilan.proposal, choix, { opId: op, decisions: reponses, allowExport: d.querySelector("[name=allow_export]").checked, note: d.querySelector("[name=note]").value, understood: d.querySelector("[name=understood]").value }) };
          let perimee = false;
          const { ok, valeur: r } = await agir(b, (j) => appeler("validate", donnees, j).catch(async (x) => {
            // Le coach ou le journal a changé depuis la lecture : on relit, la feuille reste ouverte sur la nouvelle proposition.
            if (x.message === "COACH_CONFLICT") { await relire(j).then(() => { perimee = true; }, () => {}); }
            throw x;
          }));
          if (perimee) { choix = op = null; dessinerBilan(); const x = d.querySelector("[data-erreur]"); x.textContent = UI.insecables(CY().message("COACH_CONFLICT")); x.focus(); return; }
          if (!ok) return;
          bilan = r.report;
          autrement(false);
          UI.message({ texte: r.already ? T("dejaValide") : T("publie", { n: r.version }) });
          return change();
        }
        if (b.hasAttribute("data-cy-return")) {
          const mot = d.querySelector("[name=note]")?.value || "";
          if ((await C.confirmer({ titre: T("renvoyerTitre", { nom }), phrase: T("renvoyerPhrase"), oui: T("renvoyerOui") }, (j) => appeler("return", { id: bilan.id, note: mot }, j), { relit: false })).ok) { if (d.open) d.close(); change(); }
          return;
        }
        if (b.dataset.cyRetract) {
          const { ok, valeur: r } = await agir(b, (j) => appeler("retract", { id: bilan.id, items: [{ kind: b.dataset.cyRetract, key: b.dataset.key }] }, j));
          if (!ok) return;
          bilan = r.report;
          dessinerBilan();
          UI.message({ texte: T("retire") });
          return change();
        }
        if (b.hasAttribute("data-cy-withdraw")) {
          const { ok, valeur: r } = await C.confirmer({ titre: T("retirerAccesTitre"), phrase: T("retirerAccesPhrase", { nom }), oui: T("retirerAccesOui") }, (j) => appeler("withdraw", { id: bilan.id }, j), { relit: false });
          if (ok) { bilan = r.report; dessinerBilan(); change(); }
          return;
        }
        if (b.hasAttribute("data-cy-export")) {
          const { ok, valeur: x } = await agir(b, async (j) => { const y = await appeler("export", { id: bilan.id }, j); await relire(j).catch(() => {}); return y; });
          if (ok) { telecharger(CY().exportFile(x)); dessinerBilan(); }
        }
      });
      dessinerBilan();
    }

    place.addEventListener("click", async (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (!b || !ctx.ok() || C.occupe()) return;
      if (b.hasAttribute("data-cy-relire")) { erreur = ""; dessiner(); return void lire(); }
      if (b.dataset.cyOpen) { const { ok, valeur: r } = await agir(b, (j) => appeler("report", { id: b.dataset.cyOpen }, j)); if (ok && r) (coach ? bilanCoach : bilanSportif)(r); return; }
      if (b.dataset.cyStart) { const { ok, valeur: r } = await agir(b, (j) => appeler("start", { plan_id: b.dataset.cyStart }, j)); if (ok && r?.report) { lire(); bilanCoach(r.report); } }
    });
    dessiner();
    lire();
    return { reload: lire };
  }

  root.TitanCoachCycles = { mount };
})(window);
