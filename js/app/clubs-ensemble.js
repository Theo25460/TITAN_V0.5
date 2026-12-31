/* TITAN · Ce qu'un club fait ensemble (HUMAN DESIGN III, lot L6) : l'agenda, la saison privée, la rencontre avec un autre club. Trois drapeaux
   (screens.club_agenda, screens.club_season, screens.club_match), lus à l'ouverture de la page du club. Chaque règle et chaque nombre vient du
   serveur ; js/core/club-*.js les dit. Un membre lit des nombres, jamais qui a répondu quoi ni la part d'un autre. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, UI = root.TitanUI;
  if (!C || !UI) return;
  const { rpc, faire, gestes, formes } = C;
  const T = (cle, v) => C.T(`clubs.${cle}`, v);
  const { esc } = UI;
  /** Les phrases des modules partagés, sans leur point médian. */
  const ecrire = (s) => UI.ecrire(String(s ?? "").replaceAll(" · ", ", "));
  const A = () => root.TitanClubAgenda, S = () => root.TitanClubSeason, M = () => root.TitanClubMatch;
  const LECTURES = { agenda: ["titan_club_agenda_v1", "screens.club_agenda", A], saison: ["titan_club_season_v1", "screens.club_season", S], rencontre: ["titan_club_match_v1", "screens.club_match", M] };
  let lues = {}, avis = "";
  const lecture = (quoi, id) => (lues[`${quoi}:${id}`] ||= C.lecture({ nom: LECTURES[quoi][0], flag: LECTURES[quoi][1], params: () => ({ p_club: id }), recevoir: (r) => r || null }));
  const vue = (quoi, id) => (LECTURES[quoi][2]() ? lecture(quoi, id).valeur() : null);
  const lire = (id, force) => Promise.all(Object.keys(LECTURES).filter((q) => LECTURES[q][2]()).map((q) => lecture(q, id).demander(force)));
  C.relectures["club-ensemble"] = () => lire(C.ici().id, true);

  const jour = (d) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  const dans = (n) => jour(new Date(Date.now() + n * 86400000));
  const heure = (iso) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Paris" }).replace(/\D/, ":").slice(0, 5).replace(/^0/, "");
  const sport = (id) => root.TitanSports?.label?.(id) || id;
  /** Une action du serveur, puis la relecture de ce qu'elle change. refus : les mots du module concerné. */
  const appeler = (nom, params, j, module) => root.TitanClubs.appeler(nom, params, j, (e) => module()?.message?.(e));
  const jouer = (b, quoi, id, nom, params, dit) => faire(b, (j) => appeler(nom, params, j, LECTURES[quoi][2]).then((r) => lecture(quoi, id).demander(true).then(() => r)), { relire: false }).then((r) => { if (r.ok) UI.message({ texte: typeof dit === "function" ? dit(r.valeur) : dit }); C.dessiner(); return r; });
  const apres = (question, suite) => (question ? UI.demander({ titre: question.title, phrase: question.message, oui: question.confirm, danger: true }).then((oui) => (oui === true ? suite() : null)) : suite());
  const lignes = (liste, attrs = "") => (liste.length ? `<ul class="cm-lignes t-secondaire"${attrs}>${liste.map((l) => `<li>${ecrire(l)}</li>`).join("")}</ul>` : "");
  const erreur = (f, texte) => { f.querySelector("[data-erreur]").textContent = texte; };
  const ligneErreur = `<p class="t-secondaire e" role="alert" data-erreur></p>`;
  const groupe = (titre, corps) => `<section class="cm-groupe"><h3 class="t-ligne">${ecrire(titre)}</h3>${corps}</section>`;
  const rangFaire = (libelle, geste, id, attrs = {}) => UI.rangee({ visuel: C.icone("plus"), titre: libelle, action: true, attrs: { "data-geste": geste, "data-id": id, "aria-haspopup": "dialog", ...attrs } });

  /* ---------- L'agenda ---------- */
  const args = (club, action, plus = {}) => ({ p_club: club, p_action: action, p_slot: null, p_event: null, p_answer: null, p_on: null, p_starts_at: null, p_log: null, p_form: null, ...plus });
  const venir = (id) => (Array.isArray(vue("agenda", id)?.upcoming) ? vue("agenda", id).upcoming : []);
  const passes = (id) => (Array.isArray(vue("agenda", id)?.past) ? vue("agenda", id).past : []);
  const trouver = (id, rdv) => [...venir(id), ...passes(id)].find((s) => s.id === rdv) || null;
  const REPONSES = { yes: "tuViens", maybe: "peutetre", waitlist: "enAttente" };
  function rangRdv(id, s) {
    const mot = s.phase === "cancelled" ? T("annule") : s.phase === "ended" && s.can?.includes("attend") ? T("yEtais") : REPONSES[s.me?.answer] ? T(REPONSES[s.me.answer]) : "";
    return UI.rangee({ visuel: C.icone("calendar"), titre: s.title, detail: `${A().when(s.startsAt)}${mot ? `, ${mot}` : ""}`, action: true, attrs: { "data-geste": "rdv", "data-id": id, "data-rdv": s.id, "aria-haspopup": "dialog" } });
  }
  function agendaHtml(c) {
    const v = vue("agenda", c.id);
    if (!v) return "";
    const aDire = passes(c.id).filter((s) => s.can?.length), liste = [...aDire, ...venir(c.id)], faits = passes(c.id).length;
    return `<section class="cm-vues" data-club-agenda="${esc(c.id)}" aria-labelledby="cm-agenda"><h2 class="t-section" id="cm-agenda">${ecrire(T("agenda"))}</h2>${liste.length ? "" : `<p class="t-texte">${ecrire(T("aucunRendezvous"))}</p>`}<div class="cm-liste">${liste.map((s) => rangRdv(c.id, s)).join("")}${v.canCreate ? rangFaire(T("proposerRendezvous"), "rdv-proposer", c.id) : ""}</div>${faits > aDire.length ? UI.bouton({ libelle: T("passes"), genre: "texte", petit: true, attrs: { "data-geste": "rdv-passes", "data-id": c.id, "aria-haspopup": "dialog" } }) : ""}</section>`;
  }
  gestes["rdv-passes"] = (b) => { const id = b.dataset.id; C.feuille({ titre: T("passes"), html: () => `<div class="cm-liste">${passes(id).map((s) => rangRdv(id, s)).join("")}</div>` }); };
  gestes.rdv = (b) => ouvrirRdv(b.dataset.id, b.dataset.rdv);
  function ouvrirRdv(id, rdv) {
    return C.feuille({ titre: trouver(id, rdv)?.title || T("agenda"), attrs: { "data-agenda-slot": rdv }, html: () => rdvHtml(id, rdv) });
  }
  function rdvHtml(id, rdv) {
    const s = trouver(id, rdv), K = A(), v = vue("agenda", id);
    if (!s) return null;
    const base = { "data-id": id, "data-rdv": rdv }, actions = K.actions(s);
    const reponses = actions.filter((a) => a.id === "answer").map((a) => UI.filtre({ libelle: a.label, actif: s.me?.answer === a.answer || (a.answer === "yes" && s.me?.answer === "waitlist"), attrs: { "data-geste": "rdv-agir", ...base, "data-action": "answer", "data-answer": a.answer } })).join("");
    const miennes = actions.filter((a) => a.id !== "answer" && !a.organizer).map((a) => UI.bouton({ libelle: a.label, genre: a.primary ? "principal" : "second", petit: true, attrs: { "data-geste": "rdv-agir", ...base, "data-action": a.id, "data-on": a.on == null ? null : String(a.on) } })).join("");
    const outils = [...actions.filter((a) => a.organizer).map((a) => UI.rangee({ titre: a.label, action: true, chevron: a.id === "move", attrs: { "data-geste": a.id === "move" ? "rdv-deplacer" : "rdv-agir", ...base, "data-action": a.id, "data-on": a.on == null ? null : String(a.on) } })),
      ...K.seriesActions(s, v).map((a) => UI.rangee({ titre: a.label, action: true, chevron: false, attrs: { "data-geste": "rdv-serie", ...base, "data-action": a.id, "data-event": s.event } }))].join("");
    const bilan = K.report(s), seances = K.candidates(s, sport), histoire = K.history(s);
    const lier = !s.can?.includes("link") ? "" : seances.length ? groupe(T("associer"), `<div class="cm-liste">${seances.map((x) => UI.rangee({ titre: x.label.replaceAll(" · ", ", "), action: true, chevron: false, attrs: { "data-geste": "rdv-associer", ...base, "data-log": x.id } })).join("")}</div>`) : `<p class="t-secondaire" data-agenda-no-candidate>${ecrire(T("aucuneSeance"))}</p>`;
    const reponsesDe = Array.isArray(s.roster) && s.roster.length ? groupe(T("reponses"), `<ul class="cm-lignes t-texte" data-agenda-roster>${s.roster.map((r) => `<li>${ecrire(`${r.name}, ${(r.answer ? K.ANSWERS[r.answer] : T("sansReponse")).toLowerCase()}${r.attended === true ? `, ${T("present")}` : r.attended === false ? `, ${T("absentRdv")}` : ""}`)}</li>`).join("")}</ul>`) : "";
    return `<p class="t-texte" data-agenda-header>${ecrire(K.header(s))}</p>${K.status(s).map((l) => `<p class="t-texte" data-agenda-status>${ecrire(l)}</p>`).join("")}${s.phase === "cancelled" ? "" : `<p class="t-texte" data-agenda-counts>${ecrire(K.counts(s))}</p>`}${K.place(s) ? `<p class="t-texte" data-agenda-place>${ecrire(K.place(s))}</p>` : ""}
      ${reponses ? `<div class="puces" role="group" aria-label="${esc(T("taReponse"))}">${reponses}</div>` : ""}${K.mine(s) ? `<p class="t-secondaire" data-agenda-me>${ecrire(K.mine(s))}</p>` : ""}${miennes ? `<div class="cm-boutons">${miennes}</div>` : ""}
      ${bilan ? groupe(bilan.title, lignes(bilan.lines, " data-agenda-report")) : ""}${K.linked(s, sport) ? `<p class="t-secondaire" data-agenda-linked>${ecrire(K.linked(s, sport))}</p>` : ""}${lier}
      ${s.code ? groupe(T("lienMembres"), `<div class="cm-lien"><input class="t-texte" readonly value="${esc(K.inviteLink(s.code, location.origin))}" aria-label="${esc(T("lienMembres"))}" data-agenda-code>${UI.boutonIcone({ icone: "copy", nom: C.T("liens.copier"), attrs: { "data-geste": "copier-lien" } })}</div>`) : ""}
      ${outils ? `<div class="cm-liste">${outils}</div>` : ""}${reponsesDe}${histoire.length ? groupe(T("historique"), lignes(histoire, " data-agenda-history")) : ""}`;
  }
  gestes["rdv-agir"] = (b) => {
    const { id, rdv, action, answer = null } = b.dataset, on = b.dataset.on == null ? null : b.dataset.on === "true";
    return apres(A().confirmText(action), () => jouer(b.isConnected ? b : null, "agenda", id, "titan_club_agenda_act_v1", args(id, action, { p_slot: rdv, p_answer: answer, p_on: on }), () => (answer === "yes" && A().answered(trouver(id, rdv))) || A().result(action, answer)));
  };
  gestes["rdv-serie"] = (b) => { const { id, action, event } = b.dataset; return apres(A().confirmText(action), () => jouer(b.isConnected ? b : null, "agenda", id, "titan_club_agenda_act_v1", args(id, action, { p_event: event }), A().result(action))); };
  gestes["rdv-associer"] = (b) => jouer(b, "agenda", b.dataset.id, "titan_club_agenda_act_v1", args(b.dataset.id, "link", { p_slot: b.dataset.rdv, p_log: b.dataset.log }), A().result("link"));
  /** Le champ d'heure ne lit que « 09:00 » : avec « 9:00 », le navigateur le laisse vide. @param {string} date @param {string} h */
  const quand = (date, h) => `<div class="cm-deux">${UI.champ({ id: "cm-rdv-date", libelle: T("date"), type: "date", taille: "texte", valeur: date, attrs: { name: "date", min: dans(0), max: dans(A().RULE.horizonDays) } })}${UI.champ({ id: "cm-rdv-heure", libelle: T("heure"), type: "time", taille: "texte", valeur: h, attrs: { name: "heure", step: 300 } })}</div>`;
  gestes["rdv-deplacer"] = (b) => {
    const { id, rdv } = b.dataset, s = trouver(id, rdv);
    if (s) C.feuille({ titre: T("deplacer"), html: () => (trouver(id, rdv) ? `<form class="cm-forme" data-forme="rdv-deplacer" data-id="${esc(id)}" data-rdv="${esc(rdv)}" novalidate>${quand(jour(new Date(s.startsAt)), heure(s.startsAt).padStart(5, "0"))}${ligneErreur}${UI.bouton({ libelle: T("deplacer"), envoi: true })}</form>` : null) });
  };
  formes["rdv-deplacer"] = async (f, champ) => {
    const { id, rdv } = f.dataset, le = A().parisInstant(champ("date"), champ("heure"));
    if (!le) return erreur(f, A().MESSAGES.AGENDA_INVALID);
    const { ok } = await jouer(f.querySelector("[type=submit]"), "agenda", id, "titan_club_agenda_act_v1", args(id, "move", { p_slot: rdv, p_starts_at: le }), A().result("move"));
    return ok && C.fermer(f);
  };
  let hebdo = false;
  gestes["rdv-proposer"] = (b) => {
    const id = b.dataset.id, t = (x) => ({ taille: "texte", clavier: "text", ...x });
    hebdo = false;
    const d = C.feuille({ titre: T("proposerRendezvous"), attrs: { "data-agenda-creer": "" }, html: () => `<form class="cm-forme" data-forme="rdv-proposer" data-id="${esc(id)}" novalidate>${UI.champ(t({ id: "cm-rdv-titre", libelle: T("titreChamp"), gris: T("titreRdvGris"), attrs: { name: "titre", maxlength: 60 } }))}${quand(dans(1), "09:00")}${UI.champ({ id: "cm-rdv-duree", libelle: T("dureeChamp"), valeur: "90", unite: C.T("equipe.minutes"), clavier: "numeric", attrs: { name: "duree" } })}${UI.champ(t({ id: "cm-rdv-lieu", libelle: T("lieu"), gris: T("lieuGris"), attrs: { name: "lieu", maxlength: 60 } }))}${UI.champ(t({ id: "cm-rdv-precis", libelle: T("lieuPrecis"), attrs: { name: "precis", maxlength: 200 } }))}${UI.champ(t({ id: "cm-rdv-repli", libelle: T("repli"), attrs: { name: "repli", maxlength: 200 } }))}${UI.champ({ id: "cm-rdv-places", libelle: T("places"), clavier: "numeric", attrs: { name: "places" } })}${UI.interrupteur({ libelle: T("chaqueSemaine"), coche: hebdo, attrs: { "data-hebdo": true } })}${hebdo ? UI.champ({ id: "cm-rdv-fois", libelle: T("fois"), valeur: "4", clavier: "numeric", attrs: { name: "fois" } }) : ""}<p class="t-secondaire">${ecrire(T("rdvPhrase"))}</p>${ligneErreur}${UI.bouton({ libelle: T("proposer"), envoi: true })}</form>` });
    d?.addEventListener("change", (e) => { if (e.target.matches("[data-hebdo]")) { hebdo = e.target.checked; C.redessinerFeuilles(); } });
  };
  formes["rdv-proposer"] = async (f, champ) => {
    const id = f.dataset.id, forme = { title: champ("titre"), area: champ("lieu"), place: champ("precis"), fallback: champ("repli"), durationMin: Number(champ("duree")), capacity: champ("places"), recurrence: hebdo ? "weekly" : "once", occurrences: hebdo ? Number(champ("fois")) : 1, startsAt: A().parisInstant(champ("date"), champ("heure")) };
    const refus = A().validate(forme, Date.now());
    if (refus) return erreur(f, A().MESSAGES[refus]);
    const { ok } = await jouer(f.querySelector("[type=submit]"), "agenda", id, "titan_club_agenda_act_v1", args(id, "create", { p_form: A().payload(forme) }), A().result("create"));
    return ok && C.fermer(f);
  };
  /** Le lien d'un rendez-vous (/social?rdv=CODE), lu une fois : il ouvre le rendez-vous d'un de mes clubs, ou dit pourquoi il n'ouvre rien. */
  async function invitation() {
    const code = A()?.code(new URLSearchParams(location.search).get("rdv")) || "", j = C.job();
    if (!code || !C.drapeau("screens.club_agenda") || !C.drapeau("screens.clubs")) return;
    history.replaceState(history.state, "", "/social?vue=clubs");
    avis = "";
    try {
      const r = await rpc("titan_club_agenda_invite_v1", { p_code: code }, j);
      avis = A().invite(r) || "";
      if (!avis && r?.club && r.slot) {
        await lecture("agenda", r.club).demander(true);
        const v = vue("agenda", r.club);
        if (v && !trouver(r.club, r.slot.id)) v.upcoming = [r.slot, ...(v.upcoming || [])];
        if (v && root.TitanClubs.club(r.club)) { C.aller("club", r.club, { remplacer: true }); ouvrirRdv(r.club, r.slot.id); return; }
      }
    } catch (e) { if (!C.courant(j)) return; avis = A().message(e) || C.dire(e); }
    C.dessiner();
  }

  /* ---------- La saison ---------- */
  function saisonHtml(c) {
    const v = vue("saison", c.id), K = S();
    if (!v) return "";
    const s = v.current, bilan = K.report(v.last);
    const rang = s ? UI.rangee({ visuel: C.icone("flag"), titre: s.title, detail: s.phase === "running" ? T("saisonSemaine", { n: s.week, total: s.weeks }) : K.header(s).split(" · ")[0], action: true, attrs: { "data-geste": "saison", "data-id": c.id, "aria-haspopup": "dialog" } })
      : `${bilan ? UI.rangee({ visuel: C.icone("flag"), titre: bilan.title, action: true, attrs: { "data-geste": "saison", "data-id": c.id, "aria-haspopup": "dialog" } }) : ""}${v.canCreate ? rangFaire(T("lancerSaison"), "saison-lancer", c.id) : bilan ? "" : `<p class="t-texte">${ecrire(T("sansSaison"))}</p>`}`;
    return `<section class="cm-vues" data-club-season="${esc(c.id)}" aria-labelledby="cm-saison"><h2 class="t-section" id="cm-saison">${ecrire(T("saison"))}</h2><div class="cm-liste">${rang}</div></section>`;
  }
  gestes.saison = (b) => {
    const id = b.dataset.id;
    C.feuille({ titre: vue("saison", id)?.current?.title || T("saison"), attrs: { "data-saison": id }, html: () => {
      const v = vue("saison", id), K = S(), s = v?.current, bilan = v && K.report(v.last);
      if (!v || (!s && !bilan)) return null;
      if (!s) return `<p class="t-ligne">${ecrire(bilan.title)}</p>${lignes(bilan.lines, " data-season-report")}`;
      const p = K.progress(s), actions = K.actions(s);
      const boutons = actions.flatMap((a) => (a.id === "postpone" ? K.RULE.postponeDays.map((d) => UI.bouton({ libelle: T(d > 7 ? "reporterDeux" : "reporterUne"), genre: "second", petit: true, attrs: { "data-geste": "saison-agir", "data-id": id, "data-action": "postpone", "data-days": d } })) : [UI.bouton({ libelle: a.label, genre: a.id === "join" || a.id === "resume" ? "principal" : a.danger ? "texte" : "second", petit: true, attrs: { "data-geste": "saison-agir", "data-id": id, "data-action": a.id } })])).join("");
      return `<p class="t-texte" data-season-header>${ecrire(K.header(s))}</p>${p ? `<p class="t-texte" data-season-progress>${ecrire(p.line)}</p>${UI.barre({ valeur: p.total, max: p.target, nom: T("saisonBarre"), ton: "espace" })}` : ""}<p class="t-secondaire" data-season-group>${ecrire(K.group(s))}</p>
        <ol class="cm-lignes t-texte" data-season-stages>${K.stages(s).map((e) => `<li data-stage="${e.n}" data-status="${esc(e.status)}">${ecrire(e.text)}</li>`).join("")}</ol>${K.ongoing(s) ? `<p class="t-secondaire" data-season-ongoing>${ecrire(K.ongoing(s))}</p>` : ""}<p class="t-texte" data-season-me>${ecrire(K.mine(s))}</p>${boutons ? `<div class="cm-boutons">${boutons}</div>` : ""}<p class="t-secondaire" data-season-role>${ecrire(K.role(v))}</p>`;
    } });
  };
  const saison = (b, id, action, plus, dit) => jouer(b, "saison", id, "titan_club_season_act_v1", { p_club: id, p_action: action, p_title: null, p_pace: null, p_weeks: null, p_starts_on: null, p_days: null, ...plus }, dit);
  gestes["saison-agir"] = (b) => { const { id, action, days } = b.dataset; return apres(S().confirmText(action, vue("saison", id)?.current), () => saison(b.isConnected ? b : null, id, action, { p_days: action === "postpone" ? Number(days) : null }, S().result(action))); };
  /** Les choix d'une feuille : ce qui est coché vit ici, les champs gardent ce qui est écrit. */
  let choix = {};
  const suivre = (d) => d?.addEventListener("titan:choix", (e) => { const nom = e.target.dataset.clubChoix; if (nom) { choix[nom] = e.detail.choix; C.redessinerFeuilles(); } });
  const allure = (paces) => groupe(T("allure"), UI.choix({ nom: T("allure"), liste: true, actif: choix.allure, options: Object.values(paces).map((p) => ({ id: p.id, libelle: p.label, note: p.short })), attrs: { "data-club-choix": "allure" } }));
  gestes["saison-lancer"] = (b) => {
    const id = b.dataset.id;
    choix = { allure: "reguliere" };
    suivre(C.feuille({ titre: T("lancerSaison"), attrs: { "data-saison-creer": "" }, html: () => `<form class="cm-forme" data-forme="saison" data-id="${esc(id)}" novalidate>${UI.champ({ id: "cm-saison-titre", libelle: T("titreChamp"), taille: "texte", clavier: "text", attrs: { name: "titre", maxlength: 60 } })}<div class="cm-deux">${UI.champ({ id: "cm-saison-depart", libelle: T("depart"), type: "date", taille: "texte", valeur: dans(0), attrs: { name: "depart", min: dans(0), max: dans(S().RULE.startWithinDays) } })}${UI.champ({ id: "cm-saison-semaines", libelle: T("semaines"), valeur: "4", clavier: "numeric", attrs: { name: "semaines" } })}</div>${allure(S().PACES)}<p class="t-secondaire">${ecrire(T("saisonPhrase"))}</p>${ligneErreur}${UI.bouton({ libelle: T("creerOui"), envoi: true })}</form>` }));
  };
  formes.saison = async (f, champ) => {
    const id = f.dataset.id, forme = { title: champ("titre"), startsOn: champ("depart"), weeks: Number(champ("semaines")), pace: choix.allure }, refus = S().validate(forme, dans(0));
    if (refus) return erreur(f, S().MESSAGES[refus]);
    const { ok } = await saison(f.querySelector("[type=submit]"), id, "create", { p_title: forme.title, p_pace: forme.pace, p_weeks: forme.weeks, p_starts_on: forme.startsOn }, S().result("create"));
    return ok && C.fermer(f);
  };

  /* ---------- La rencontre avec un autre club ---------- */
  let proposition = null;
  const match = (b, id, action, plus, dit) => jouer(b, "rencontre", id, "titan_club_match_act_v1", { p_club: id, p_action: action, p_format: null, p_pace: null, p_weeks: null, p_starts_on: null, p_match: null, p_clear: null, p_again: null, ...plus }, dit);
  function rencontreHtml(c) {
    const v = vue("rencontre", c.id), K = M();
    if (!v) return "";
    const m = v.current, bilan = K.report(v.last), ouvrir = { "data-geste": "rencontre", "data-id": c.id, "aria-haspopup": "dialog" };
    const rang = m ? UI.rangee({ visuel: C.icone("group"), titre: m.them?.name || T("rencontre"), detail: K.header(m).split(" · ")[0], action: true, attrs: ouvrir })
      : `${bilan ? UI.rangee({ visuel: C.icone("group"), titre: bilan.title, action: true, attrs: ouvrir }) : ""}${v.canPropose ? `${rangFaire(T("proposerRencontre"), "rencontre-proposer", c.id)}${rangFaire(T("reponseRencontre"), "rencontre-code", c.id)}` : bilan ? "" : `<p class="t-texte">${ecrire(T("sansRencontre"))}</p>`}`;
    return `<section class="cm-vues" data-club-match="${esc(c.id)}" aria-labelledby="cm-rencontre"><h2 class="t-section" id="cm-rencontre">${ecrire(T("rencontre"))}</h2><div class="cm-liste">${rang}</div></section>`;
  }
  gestes.rencontre = (b) => {
    const id = b.dataset.id;
    choix = {};
    suivre(C.feuille({ titre: T("rencontre"), attrs: { "data-rencontre": id }, html: () => {
      const v = vue("rencontre", id), K = M(), m = v?.current, bilan = v && K.report(v.last);
      if (!v || (!m && !bilan)) return null;
      if (!m) {
        const oui = (nom, titre) => groupe(titre, UI.choix({ nom: titre, actif: choix[nom] || "", options: [{ id: "yes", libelle: T("oui") }, { id: "no", libelle: T("non") }], attrs: { "data-club-choix": nom, "data-moyen": true } }));
        return `<p class="t-ligne">${ecrire(bilan.title)}</p>${lignes(bilan.lines, " data-match-report")}${v.last?.can?.includes("feedback") ? `<form class="cm-forme" data-forme="rencontre-avis" data-id="${esc(id)}" novalidate>${oui("clair", T("avisClair"))}${oui("encore", T("avisEncore"))}<p class="t-secondaire">${ecrire(T("avisPhrase"))}</p>${ligneErreur}${UI.bouton({ libelle: T("avisEnvoyer"), envoi: true })}</form>` : ""}`;
      }
      const cotes = K.sides(m), boutons = K.actions(m).map((a) => UI.bouton({ libelle: a.label, genre: a.id === "join" ? "principal" : "texte", petit: true, attrs: { "data-geste": "rencontre-agir", "data-id": id, "data-action": a.id } })).join("");
      return `<p class="t-texte" data-match-header>${ecrire(K.header(m))}</p>${m.phase === "proposed" ? `<p class="t-texte" data-match-proposal>${ecrire(K.proposal(m))}</p>` : ""}${cotes.length ? lignes(cotes, " data-match-sides") : ""}${K.score(m) ? `<p class="t-texte" data-match-score>${ecrire(K.score(m))}</p>` : ""}${K.mine(m) ? `<p class="t-texte" data-match-me>${ecrire(K.mine(m))}</p>` : ""}${boutons ? `<div class="cm-boutons">${boutons}</div>` : ""}<p class="t-secondaire" data-match-rules>${ecrire(K.rules(m))}</p><p class="t-secondaire" data-match-role>${ecrire(K.role(v))}</p>`;
    } }));
  };
  gestes["rencontre-agir"] = (b) => { const { id, action } = b.dataset; return apres(M().confirmText(action, vue("rencontre", id)?.current), () => match(b.isConnected ? b : null, id, action, {}, M().result(action))); };
  formes["rencontre-avis"] = async (f) => {
    if (!choix.clair || !choix.encore) return erreur(f, T("avisDeux"));
    return match(f.querySelector("[type=submit]"), f.dataset.id, "feedback", { p_clear: choix.clair === "yes", p_again: choix.encore === "yes" }, M().result("feedback"));
  };
  gestes["rencontre-proposer"] = (b) => {
    const id = b.dataset.id, formats = (Array.isArray(vue("rencontre", id)?.formats) ? vue("rencontre", id).formats : ["cooperation"]).filter((x) => M().FORMATS[x]);
    choix = { format: formats[0], semaines: "1", allure: "reguliere" };
    suivre(C.feuille({ titre: T("proposerRencontre"), attrs: { "data-rencontre-creer": "" }, html: () => `<form class="cm-forme" data-forme="rencontre-proposer" data-id="${esc(id)}" novalidate>${groupe(T("format"), UI.choix({ nom: T("format"), liste: true, actif: choix.format, options: formats.map((x) => ({ id: x, libelle: M().FORMATS[x].label, note: M().FORMATS[x].text })), attrs: { "data-club-choix": "format" } }))}${UI.champ({ id: "cm-rencontre-depart", libelle: T("depart"), type: "date", taille: "texte", valeur: dans(M().RULE.startFromDays), attrs: { name: "depart", min: dans(M().RULE.startFromDays), max: dans(M().RULE.startWithinDays) } })}${groupe(C.T("cordee.duree"), UI.choix({ nom: C.T("cordee.duree"), actif: choix.semaines, options: M().RULE.weeks.map((w) => ({ id: String(w), libelle: T("semainesDuree", { n: w }) })), attrs: { "data-club-choix": "semaines", "data-moyen": true } }))}${allure(M().PACES)}<p class="t-secondaire">${ecrire(T("rencontrePhrase"))}</p>${ligneErreur}${UI.bouton({ libelle: T("obtenirCode"), envoi: true })}</form>` }));
  };
  formes["rencontre-proposer"] = async (f, champ) => {
    const id = f.dataset.id, forme = { format: choix.format, startsOn: champ("depart"), weeks: Number(choix.semaines), pace: choix.allure }, refus = M().validate(forme, dans(0));
    if (refus) return erreur(f, M().MESSAGES[refus]);
    const { ok } = await match(f.querySelector("[type=submit]"), id, "propose", { p_format: forme.format, p_pace: forme.pace, p_weeks: forme.weeks, p_starts_on: forme.startsOn }, M().result("propose"));
    return ok && C.fermer(f);
  };
  gestes["rencontre-code"] = (b) => {
    const id = b.dataset.id;
    proposition = null;
    C.feuille({ titre: T("reponseRencontre"), attrs: { "data-rencontre-code": "" }, surFermeture: () => { proposition = null; }, html: () => {
      const vu = proposition ? M().preview(proposition) : null, agir = (action, libelle, genre) => UI.bouton({ libelle, genre, attrs: { "data-geste": "rencontre-repondre", "data-id": id, "data-action": action } });
      return `<form class="cm-forme" data-forme="rencontre-code" data-id="${esc(id)}" novalidate>${UI.champ({ id: "cm-rencontre-code", libelle: T("codeRencontre"), taille: "texte", clavier: "text", attrs: { name: "code", maxlength: 12, autocapitalize: "characters" } })}${ligneErreur}${UI.bouton({ libelle: T("voirProposition"), genre: vu ? "second" : "principal", envoi: true })}</form>${vu ? `<section class="cm-groupe" data-match-preview-box><h3 class="t-ligne">${ecrire(vu.title)}</h3>${lignes(vu.lines)}<div class="duo">${agir("accept", C.T("amiPage.accepter"), "principal")}${agir("refuse", C.T("amiPage.refuser"), "second")}</div></section>` : ""}`;
    } });
  };
  formes["rencontre-code"] = async (f, champ) => {
    const id = f.dataset.id, code = M().code(champ("code"));
    if (code.length !== 8) return erreur(f, M().MESSAGES.MATCH_CODE);
    const { ok, valeur } = await faire(f.querySelector("[type=submit]"), (j) => appeler("titan_club_match_preview_v1", { p_club: id, p_code: code }, j, M), { relire: false });
    if (!ok) return null;
    proposition = valeur && !valeur.self ? valeur : null;
    if (!proposition) return erreur(f, valeur?.self ? M().MESSAGES.MATCH_SELF : M().MESSAGES.MATCH_CODE);
    return C.redessinerFeuilles();
  };
  gestes["rencontre-repondre"] = (b) => {
    const { id, action } = b.dataset, laquelle = proposition?.id;
    if (!laquelle) return null;
    return apres(action === "refuse" ? M().confirmText("refuse") : null, () => match(b.isConnected ? b : null, id, action, { p_match: laquelle }, M().result(action))).then((r) => { if (r?.ok) { proposition = null; C.fermer(b); } });
  };

  root.addEventListener("titan:account-changing", () => { lues = {}; avis = ""; proposition = null; choix = {}; });
  root.TitanClubsEnsemble = { html: (c) => `${agendaHtml(c)}${saisonHtml(c)}${rencontreHtml(c)}`, lire, invitation, avis: () => avis };
})(window);
