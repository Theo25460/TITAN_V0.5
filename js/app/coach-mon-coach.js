/* TITAN · Mon coach, côté sportif (HUMAN DESIGN III, lot L8 : COA-01, COA-04, COA-06). Une conversation, la séance proposée, le point de
   la semaine, et ce que le coach voit. Le partage reste celui du serveur : l'accord est explicite, borné, et s'arrête d'un geste. */
(root => (root.TitanCoachModules ||= []).push((C) => {
  "use strict";
  const { T, F, UI, lectures: L } = C, P = root.TitanCoachUI, M = root.TitanCoachMemoire;
  const { esc, ecrire } = UI;
  const today = () => F().dateKey(new Date());
  const CODE = /[0-9a-z]{48}/i, MONTREES = 4;
  let toutes = false;
  C.vider.push(() => { toutes = false; });

  /* ---------- Sans coach ---------- */
  function codeHtml() {
    return `<form class="co-forme" data-forme="code" data-join novalidate>${P.champ({ id: "co-code", nom: "token", libelle: T("inviter.code"), gris: T("inviter.codeExemple"), max: 400, attrs: { autocapitalize: "none", spellcheck: "false" } })}<p class="t-secondaire e" role="alert" data-erreur></p>${UI.bouton({ libelle: T("inviter.coller"), icone: "copy", attrs: { "data-coller": true } })}</form>`;
  }
  const sansCoach = () => `<section class="co-bloc" data-sans-coach><p class="t-texte">${ecrire(T("inviter.phrase"))}</p>${codeHtml()}${UI.bouton({ libelle: T("inviter.demander"), genre: "second", icone: "share", attrs: { "data-demander": true } })}${P.phrase(T("inviter.prive"))}</section>${C.drapeau("screens.coach_cycle_report") ? '<div data-co-place="cycles-finis"></div>' : ""}${porteCoach() ? P.liste([porteCoach()]) : ""}`;
  /** Un sportif peut aussi accompagner : la même page, l'autre côté. Qui accompagne déjà a « Espace coach » dans son Profil, ou dans la colonne d'un
      ordinateur : une seule entrée visible (F39). */
  const porteCoach = () => C.acces().ouvert || C.acces().pause || root.titanShellNav?.estCoach?.(root.state?.user) ? "" : UI.rangee({ visuel: UI.icone("group"), titre: T("accompagner"), detail: T("accompagnerDetail"), href: C.adresse(), attrs: { "data-mode": "coach" } });
  C.gestes["data-coller"] = async (b) => {
    const champ = /** @type {HTMLInputElement} */ (b.closest("form").querySelector("#co-code"));
    let lu = champ.value;
    if (!CODE.test(lu)) try { lu = await navigator.clipboard.readText(); } catch { lu = ""; }
    if (!champ.isConnected) return;
    if (!lu) return void champ.focus(); // le navigateur garde le presse-papiers : la personne colle elle-même
    champ.value = lu.trim().slice(0, 400);
    verifier(b.closest("form"), b);
  };
  C.champs.code = (f) => verifier(f, f.querySelector("[data-coller]"));
  document.addEventListener("input", (e) => {
    const c = e.target;
    if (c instanceof HTMLInputElement && c.id === "co-code" && !C.occupe() && new RegExp(`^${CODE.source}$`, "i").test(c.value.trim())) verifier(c.form, c.form.querySelector("[data-coller]"));
  });
  async function verifier(f, b) {
    const code = CODE.exec(f.querySelector("#co-code").value)?.[0], erreur = f.querySelector("[data-erreur]");
    if (!code) { erreur.textContent = T("inviter.pasUnCode"); return void f.querySelector("#co-code").focus(); }
    const { ok, valeur } = await C.faire(b, (j) => C.rpc("preview", { token: code }, j), { relit: false });
    if (ok) { f.closest("dialog")?.close(); accepter(code, valeur?.coach_name || T("ceCoach")); }
  }
  C.gestes["data-demander"] = async () => {
    const dit = `${T("inviter.message")} ${location.origin}/coaching?vue=coach`;
    try { if (navigator.share) { await navigator.share({ text: dit }); return; } await navigator.clipboard.writeText(dit); UI.message({ texte: T("inviter.copie") }); } catch (e) {
      if (e?.name !== "AbortError") C.feuille({ titre: T("inviter.demander"), contenu: `<p class="t-texte co-consignes">${ecrire(dit)}</p>` });
    }
  };
  C.gestes["data-join-autre"] = () => { C.feuille({ titre: T("inviter.titre"), contenu: `<p class="t-texte">${ecrire(T("inviter.phrase"))}</p>${codeHtml()}` }); };

  /* ---------- L'accord : deux réponses, aucune cochée d'avance ---------- */
  /** Ce que chaque réponse ouvre, et rien de plus. Le détail (sport, date, charges) se règle ensuite dans « Ce que mon coach voit ». */
  const PARTAGES = { seances: { share_details: false, share_notes: false }, ressenti: { share_details: false, share_notes: true } };
  function accepter(token, nom) {
    const depuis = C.borne();
    const d = C.formulaire({
      titre: T("accepter.titre", { nom }), oui: T("accepter.oui", { nom }), dit: T("accepter.fait", { nom }), social: true,
      corps: `<input type="hidden" name="choix" value="">${UI.choix({ nom: T("accepter.quoi"), liste: true, cercles: true, actif: "", options: [{ id: "seances", libelle: T("accepter.seances"), note: T("accepter.seancesDetail") }, { id: "ressenti", libelle: T("accepter.ressenti"), note: T("accepter.ressentiDetail") }] })}<div class="co-dits">${P.phrase(T("accepter.depuis", { jour: P.jour(depuis) }))}${P.phrase(T(effortServi() ? "accepter.effortFerme" : "accepter.effort"))}${P.phrase(T("accepter.accord", { nom }))}${P.phrase(T("accepter.verifie"))}</div>`,
      avant: (f) => (PARTAGES[String(f.get("choix"))] ? "" : T("accepter.choisis")),
      envoyer: async (f, _d, j) => { const r = await C.rpc("accept", { token, since_date: depuis, sport: null, ...PARTAGES[String(f.get("choix"))], consent: true }, j); if (C.courant(j)) C.changer({ choisi: r?.id || "" }); return r; },
    });
    d?.querySelector("form").setAttribute("data-accord", "");
    d?.addEventListener("titan:choix", (e) => { d.querySelector('input[name="choix"]').value = /** @type {CustomEvent} */ (e).detail.choix; d.querySelector("[data-erreur]").textContent = ""; });
  }

  /* ---------- Les séances du coach ---------- */
  const ETATS = { proposed: ["proposee", "attente"], accepted: ["prevue", "avenir"], completed: ["faite", "fait"], declined: ["refusee", ""], cancelled: ["annulee", ""] };
  /** Acceptée, et son jour est passé sans que rien ne dise qu'elle a été faite : elle n'est plus « Prévue ». Personne n'a eu tort. */
  const passee = (t) => t.status === "accepted" && (t.moved_date || t.planned_date) < today();
  const etatDe = (t) => T(`etats.${passee(t) ? "passee" : ETATS[t.status]?.[0] || "prevue"}`);
  const etatHtml = (t) => `<p>${P.etat(etatDe(t), passee(t) ? "" : ETATS[t.status]?.[1])}</p>`;
  /** Ce que la feuille en dit, une seule fois : le suivi détaillé, quand il est ouvert, le dit déjà. */
  const passeeHtml = (l, t, dit) => (passee(t) && !l.paused && !C.suivi.bloc(l, t) ? P.phrase(dit, { "data-passee": true }) : "");
  const lignes = (l) => L.de(l).taches?.rows || [];
  const parJour = (a, b) => a.planned_date.localeCompare(b.planned_date);
  /** La plus proche à venir d'abord, aujourd'hui compris ; ensuite les jours passés, le plus récent d'abord. */
  const enAttente = (l) => { const t = lignes(l).filter((x) => x.status === "proposed").sort(parJour), n = today(); return [...t.filter((x) => x.planned_date >= n), ...t.filter((x) => x.planned_date < n).reverse()]; };
  const aVenir = (l) => lignes(l).filter((t) => t.status === "accepted" && t.planned_date >= today()).sort(parJour);
  const quoi = (t) => [F0(P.prevu(t.planned_date)), P.nomSport(t.sport).toLocaleLowerCase("fr-FR")].join(", ");
  const F0 = (s) => P.majuscule(s);
  const ligne = (t, plus = "") => UI.rangee({ visuel: P.sport(t.sport), titre: t.title, detail: plus ? `${plus}, ${P.prevu(t.planned_date)}` : quoi(t), action: true, attrs: { "data-tache": t.id, "data-statut": t.status, "aria-haspopup": "dialog" } });
  /** La plus proche d'abord : celle qui attend une réponse, sinon la prochaine acceptée. */
  function prochaineHtml(l) {
    const d = L.de(l);
    if (!d.taches) return d.pannes.taches ? P.panne(T("seances.panne"), { "data-relire": "taches" }) : P.sablier(1);
    const [t, ...autres] = enAttente(l), v = aVenir(l)[0];
    if (t) return P.section(autres.length ? T("seances.proposees", { n: autres.length + 1 }) : T("seances.proposee"), `${ligne(t)}<div class="duo">${UI.bouton({ libelle: T(t.planned_date < today() ? "seances.accepter" : "seances.ajouter"), attrs: { "data-task": t.id, "data-status": "accepted" } })}${UI.bouton({ libelle: T("seances.discuter"), genre: "second", attrs: { "data-discuter": t.id } })}</div>`, { attrs: { "data-proposition": t.id } });
    return v ? P.section(T("seances.prochaine"), ligne(v), { attrs: { "data-prochaine": v.id } }) : "";
  }
  function listeHtml(l) {
    const d = L.de(l);
    if (!d.taches) return "";
    const une = enAttente(l)[0] || aVenir(l)[0], reste = d.taches.rows.filter((t) => t !== une), vues = toutes ? reste : reste.slice(0, MONTREES);
    const plus = (toutes ? d.taches.rows.length < d.taches.total : reste.length > vues.length || d.taches.rows.length < d.taches.total);
    if (!une && !reste.length) return P.section(T("seances.titre"), P.phrase(T("seances.aucune")), { attrs: { "data-seances": true } });
    if (!reste.length) return "";
    return P.section(T("seances.titre"), `${P.liste(vues.map((t) => ligne(t, etatDe(t))))}${plus ? UI.bouton({ libelle: T("seances.avant"), genre: "texte", petit: true, attrs: { "data-more-tasks": true } }) : ""}`, { attrs: { "data-seances": true } });
  }
  C.gestes["data-more-tasks"] = async (b) => {
    const l = C.lien(), d = L.de(l);
    if (!toutes) { toutes = true; if (d.taches.rows.length >= d.taches.total) return C.dessiner(); }
    b.disabled = true;
    await C.suivi.suite(l);
    C.dessiner();
  };
  C.gestes["data-discuter"] = (b, id) => {
    const t = lignes(C.lien()).find((x) => x.id === id);
    b.closest("dialog")?.close();
    const champ = /** @type {HTMLInputElement | null} */ (document.getElementById("co-message"));
    if (!champ) return;
    if (!champ.value && t) champ.value = T("seances.aPropos", { seance: t.title });
    champ.focus();
    champ.scrollIntoView({ block: "center" });
  };

  /** Refusée après coup, sur un appareil qui ne sait pas quelle ligne est la sienne. Quand il le sait, TitanCoachMemoire.nettoyer s'en charge. */
  function oterDuPlanning(t) {
    if (!root.TitanPrevision || !root.TitanData?.weekPlan) return;
    try { M?.retirerDuPlanning(C.compte(), t); } catch { /* le planning reste comme il est */ }
  }
  /** Une séance acceptée a changé de jour ou de titre : sa ligne du Planning la suit si personne n'y a touché, et la page le dit. */
  C.auPlanning = (avant, apres) => {
    let dit = "";
    try { dit = M?.suivre(C.compte(), avant, apres) || ""; } catch { /* le planning reste comme il est */ }
    if (dit) UI.message({ texte: T(`seances.${dit}`, { jour: P.jourLong(apres.moved_date || apres.planned_date) }) });
  };
  async function repondre(b, t, statut) {
    if (!t) return;
    if (statut === "completed") return void relier(t, b);
    const envoi = (j) => C.rpc("assignment_status", { id: t.id, revision: t.revision, status: statut }, j);
    if (statut === "accepted") {
      const j = C.job(), { ok } = await C.faire(b, envoi, { relit: false });
      b.closest("dialog")?.close();
      void C.charger();
      if (!ok || !root.TitanCoachFiche) return;
      // Ce jour-là, la personne a peut-être déjà ce sport : js/app/coach-fiche.js le lui demande, puis pose la séance sous le titre du coach.
      const dit = await root.TitanCoachFiche.ranger(C.compte(), { ...t, link_id: C.lien()?.id }, { choisir: C.choisir, encore: () => C.courant(j) });
      if (dit) UI.message({ texte: dit });
      return;
    }
    b.closest("dialog")?.close();
    const sue = M?.ligneDe(C.compte(), t.id);
    const { ok } = await C.confirmer({ titre: T("seances.refuserTitre"), phrase: T("seances.refuserPhrase", { nom: C.autre(C.lien()) }), oui: T("seances.refuser") }, envoi, { dit: T("seances.refusee") });
    if (ok && !sue) oterDuPlanning(t);
  }
  C.gestes["data-task"] = (b, id) => { const l = C.lien(), t = l && lignes(l).find((x) => x.id === id); if (C.ici().cote === "athlete") repondre(b, t, b.dataset.status); else C.annulerTache?.(b, t); };
  function relier(t, b) {
    b?.closest("dialog")?.close();
    const l = C.lien(), tous = root.TitanInsights?.active(root.state?.history || []) || root.state?.history || [];
    const miennes = tous.filter((x) => x.sport === t.sport && new Date(x.date) >= new Date(`${l.since_date}T00:00:00Z`) && new Date(x.date) >= new Date(t.created_at) - 7 * C.JOUR);
    if (!miennes.length) return void C.feuille({ titre: T("seances.relier"), contenu: `<p class="t-texte">${ecrire(T("seances.sansSeance"))}</p>${UI.bouton({ libelle: T("seances.noter"), seance: true, href: `/training?sport=${encodeURIComponent(t.sport)}` })}` });
    C.formulaire({
      titre: T("seances.relier"), oui: T("seances.cestElle"), dit: T("seances.reliee", { nom: C.autre(l) }),
      corps: `${P.phrase(T("seances.laquelle"))}<input type="hidden" name="session_id" value="${esc(miennes[0].id)}">${UI.choix({ nom: T("seances.relier"), liste: true, actif: String(miennes[0].id), options: miennes.slice(0, 20).map((x) => ({ id: String(x.id), libelle: P.majuscule(P.passe(x.date)), note: P.mesure(x), visuel: P.sport(x.sport) })), attrs: { "data-seance-choisie": true } })}`,
      envoyer: (f, _d, j) => (C.suivi?.ouvert()
        ? C.rpc("link", { id: t.id, revision: t.revision, session_id: f.get("session_id") }, j, "titan_coach_followup_v1").then((r) => { if (r && r.ok === false) throw Error(r.code); return r; })
        : C.rpc("assignment_status", { id: t.id, revision: t.revision, status: "completed", session_id: f.get("session_id") }, j)),
    })?.addEventListener("titan:choix", (e) => { e.currentTarget.querySelector('input[name="session_id"]').value = /** @type {CustomEvent} */ (e).detail.choix; });
  }
  function ouvrirTache(b, id) {
    const l = C.lien(), t = l && lignes(l).find((x) => x.id === id);
    if (!t) return;
    if (C.ici().cote === "coach") return void C.ouvrirTacheCoach?.(b, l, t);
    const actions = l.paused ? "" : t.status === "proposed" ? `${UI.bouton({ libelle: T(t.planned_date < today() ? "seances.accepter" : "seances.ajouter"), attrs: { "data-task": t.id, "data-status": "accepted" } })}${L.outils() ? UI.bouton({ libelle: T("seances.discuter"), genre: "second", attrs: { "data-discuter": t.id } }) : ""}${UI.bouton({ libelle: T("seances.refuser"), genre: "texte", attrs: { "data-task": t.id, "data-status": "declined" } })}`
      : t.status === "accepted" ? `${UI.bouton({ libelle: T("seances.jaiFaite"), attrs: { "data-task": t.id, "data-status": "completed" } })}${UI.bouton({ libelle: T("seances.noter"), genre: "second", href: `/training?sport=${encodeURIComponent(t.sport)}` })}${UI.bouton({ libelle: T("seances.refuser"), genre: "texte", attrs: { "data-task": t.id, "data-status": "declined" } })}` : "";
    C.feuille({ titre: t.title, contenu: `${etatHtml(t)}${passeeHtml(l, t, T("seances.jourPasse"))}${P.valeurs([[T("seance.jour"), F0(P.jourLong(t.planned_date))], [T("seance.sport"), P.nomSport(t.sport)]])}${t.instructions ? P.texteLong(t.instructions) : ""}${C.suivi.bloc(l, t)}${C.retours.bloc(l, t)}${t.status === "completed" ? P.phrase(T("seances.relieeA")) : ""}`, pied: actions, attrs: { "data-feuille-tache": t.id } });
  }
  C.gestes["data-tache"] = ouvrirTache;

  /* ---------- Ce que mon coach voit ---------- */
  const resumePartage = (l) => [l.sport ? P.nomSport(l.sport) : T("tousSports"), T("partage.depuis", { jour: P.jour(l.since_date) })].join(", ");
  /** L'effort ressenti ne se partage que si le serveur connaît ce réglage (« effort » dans sa réponse). Sans lui, il n'est jamais envoyé, et
      l'écran le dit. */
  const effortServi = () => C.instantane()?.effort === true;
  C.effortDit = (l) => (effortServi() ? [T("partage.ressenti"), T(l.share_effort ? "partage.oui" : "partage.non")] : [T("partage.effort"), T("partage.jamais")]);
  const partageHtml = (l) => P.valeurs([[T("partage.seances"), resumePartage(l)], [T("partage.details"), T(l.share_details ? "partage.oui" : "partage.non")], [T("partage.notes"), T(l.share_notes ? "partage.oui" : "partage.non")], C.effortDit(l)], { "data-co-scope": true });
  /** Ce suivi, dans la dernière lecture : le serveur refuse une demande qui part d'une version plus ancienne. */
  function aJour(l) {
    const n = C.mesLiens().find((x) => x.id === l.id);
    if (!n) throw Object.assign(Error("SHARING_UNAVAILABLE"), { dit: T("refus.SHARING_UNAVAILABLE") });
    return n;
  }
  function reglerPartage(l) {
    const aujourdhui = C.borne();
    const d = C.formulaire({
      titre: T("partage.modifier"), oui: T("enregistrer"), dit: T("partage.modifie"),
      corps: `${P.date({ id: "co-depuis", nom: "since_date", libelle: T("partage.aPartir"), valeur: l.since_date, max: aujourdhui })}${P.selecteur({ nom: "sport", libelle: T("seance.sport"), valeur: l.sport || "", tous: T("tousSports") })}<div>${P.interrupteur({ nom: "share_details", libelle: T("partage.details"), detail: T("partage.detailsAide"), coche: l.share_details })}${P.interrupteur({ nom: "share_notes", libelle: T("partage.notes"), detail: T("partage.notesAide"), coche: l.share_notes })}${effortServi() ? P.interrupteur({ nom: "share_effort", libelle: T("partage.ressenti"), detail: T("partage.ressentiAide"), coche: l.share_effort }) : ""}</div>`,
      envoyer: (f, _d, j) => C.rpc("scope", { link_id: l.id, revision: aJour(l).revision, since_date: f.get("since_date"), sport: f.get("sport") || null, share_details: f.has("share_details"), share_notes: f.has("share_notes"), ...(effortServi() ? { share_effort: f.has("share_effort") } : {}) }, j),
    });
    // Le partage a changé ailleurs : ce que la personne n'a pas touché ici prend sa valeur du moment, ce qu'elle a réglé reste.
    let su = l;
    d?.addEventListener("titan:coach-redessine", () => {
      const n = C.mesLiens("athlete").find((x) => x.id === l.id), f = d.querySelector("form");
      if (!n || !f || n.revision === su.revision) return;
      const c = f.elements;
      for (const k of ["share_details", "share_notes", "share_effort"]) if (c[k] && c[k].checked === Boolean(su[k])) c[k].checked = Boolean(n[k]);
      if (c.since_date.value === su.since_date) c.since_date.value = n.since_date;
      if (c.sport.value === (su.sport || "")) P.regler(f, "sport", n.sport || "", n.sport ? P.nomSport(n.sport) : T("tousSports"));
      su = n;
    });
  }
  /** La liste exacte que le coach lit, sur la période choisie. Elle n'est demandée qu'ici, feuille ouverte. */
  function ouvrirPartage() {
    const l = C.lien();
    if (!l) return;
    const d = C.feuille({ titre: T("partage.titre"), large: true, contenu: `${P.phrase(T("partage.aide", { nom: C.autre(l) }))}${partageHtml(l)}${P.boutons(P.petit(T("partage.modifier"), { "data-scope": true }))}<div class="co-bloc" data-seances-partagees></div>`, pied: UI.bouton({ libelle: T("arreter.oui"), genre: "danger", attrs: { "data-revoke": true } }), attrs: { "data-partage": l.id } });
    d?.addEventListener("titan:coach-redessine", () => { const n = C.mesLiens("athlete").find((x) => x.id === l.id); if (n && n.revision !== l.revision) d.querySelector("[data-co-scope]").outerHTML = partageHtml(n); });
    if (!d || l.paused) return;
    C.periodeDans(d.querySelector("[data-seances-partagees]"), l, { titre: T("partage.exacte") });
  }
  C.gestes["data-voir-partage"] = ouvrirPartage;
  /** Réglages, Confidentialité mène ici : /coaching#partage=<suivi>. La feuille s'ouvre une fois, puis l'adresse redevient celle de la page. */
  const PARTAGE = /^#partage=([0-9a-z-]{1,64})$/i;
  let demande = PARTAGE.exec(location.hash)?.[1] || "";
  function partageDirect() {
    if (!demande || C.ici().cote !== "athlete" || !C.instantane()) return;
    const id = demande;
    demande = "";
    try { history.replaceState(history.state, "", location.pathname + location.search); } catch { /* l'adresse garde sa fin */ }
    if (!C.mesLiens("athlete").some((l) => l.id === id)) return;
    if (C.lien().id !== id) C.choisirCoach(id);
    ouvrirPartage();
  }
  root.addEventListener("hashchange", () => { demande = PARTAGE.exec(location.hash)?.[1] || demande; partageDirect(); });
  C.gestes["data-scope"] = (b) => { const l = C.lien(); b.closest("dialog")?.close(); if (l) reglerPartage(l); };
  C.gestes["data-revoke"] = async (b) => {
    const l = C.lien(), coach = C.ici().cote === "coach";
    if (!l) return;
    b.closest("dialog")?.close();
    await C.confirmer({ titre: T("arreter.titre"), phrase: T(coach ? "arreter.phraseCoach" : "arreter.phrase", { nom: C.autre(l) }), oui: T("arreter.oui"), danger: true }, async (j) => {
      const r = await C.rpc("revoke", { link_id: l.id, revision: aJour(l).revision }, j);
      if (C.courant(j)) { L.oublier(l.id); C.changer({ choisi: "" }); if (!coach) M?.retenir(C.compte(), { liens: C.mesLiens("athlete").filter((x) => x.id !== l.id) }); else if (C.ici().sportif) C.aller({ onglet: C.ici().onglet }, { remplacer: true }); }
      return r;
    }, { dit: T("arreter.fait") });
  };

  /* ---------- La page ---------- */
  function tete(l) {
    const liens = C.mesLiens("athlete");
    return `${liens.length > 1 ? `<div class="puces" role="group" aria-label="${esc(T("quelCoach"))}">${liens.map((x) => UI.filtre({ libelle: C.autre(x), actif: x === l, attrs: { "data-link": x.id } })).join("")}</div>` : ""}<div class="lig co-personne" data-co-card>${P.portrait(C.autre(l), "", C.autreId(l))}<span class="c"><span class="t-ligne">${ecrire(C.autre(l))}</span><span class="t-secondaire">${ecrire(l.paused ? T("pause") : T("depuis", { jour: P.jour(l.accepted_at) }))}</span></span></div>${l.paused ? P.phrase(T("refus.COACH_CAPACITY_PAUSED"), { "data-pause": true }) : ""}`;
  }
  /** Ce qui suit la conversation : à droite sur un ordinateur, dessous sur un téléphone. */
  function suite(l) {
    // En pause, ses programmes et ses bilans restent lisibles : le serveur les donne en lecture seule.
    return `${l.paused ? "" : listeHtml(l)}${C.drapeau("screens.coach_programs") ? '<div data-co-place="programme"></div>' : ""}${C.drapeau("screens.coach_cycle_report") ? '<div data-co-place="cycles"></div><div data-co-place="cycles-finis"></div>' : ""}
      ${P.liste([l.paused ? "" : C.outils.pointHtml(l), UI.rangee({ visuel: UI.icone("eye"), titre: T("partage.titre"), detail: resumePartage(l), action: true, attrs: { "data-voir-partage": true, "aria-haspopup": "dialog" } }), UI.rangee({ visuel: UI.icone("userPlus"), titre: T("inviter.autre"), action: true, attrs: { "data-join-autre": true, "aria-haspopup": "dialog" } }), porteCoach()].filter(Boolean))}${P.phrase(T("pied"))}`;
  }
  C.gestes["data-link"] = (b, id) => { toutes = false; C.choisirCoach(id); };
  C.gestes["data-mode"] = (b, vers) => { if (vers === "coach") { C.aller({ cote: "coach" }); } else C.aller({ cote: "athlete" }); };

  C.vues.athlete = {
    nom: () => "mon-coach",
    titre: () => T(C.mesLiens("athlete").length ? "mien" : "inviter.titre"),
    html() {
      const l = C.lien();
      if (!l) return sansCoach();
      const d = L.de(l);
      return `<div class="co-tete">${tete(l)}</div>${l.paused ? "" : `${C.outils.messagesHtml(l, { tout: d.tout })}${prochaineHtml(l)}`}${C.grand.matches ? "" : `<div class="co-suite">${suite(l)}</div>`}`;
    },
    cote: () => (C.lien() ? suite(C.lien()) : ""),
    async lire({ force, j }) {
      const l = C.lien();
      if (!l || l.paused) return;
      await Promise.all([L.messages(l, { force, j }), L.points(l, { force, j }), L.taches(l, { force, j }), C.suivi.lire(l, { force, j }), C.retours.lire(l, { force, j })]);
      if (!C.courant(j)) return;
      const t = L.connu(l.id)?.taches;
      if (t) { M?.retenir(C.compte(), { liens: C.mesLiens("athlete"), seances: { [l.id]: t.rows } }); M?.nettoyer(C.compte()); }
      if (C.lien()?.id === l.id) L.lus(l, j);
    },
    monter() { C.monterProgrammes?.(C.lien()); },
  };
  C.mon = { etatDe, etatHtml, passeeHtml, quoi, direct: partageDirect, accepter };
}))(window);
