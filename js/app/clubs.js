/* TITAN · Tes clubs (serveur V11-71 ; HUMAN DESIGN III, lot L6) : plusieurs clubs, privés par défaut. Un membre lit le nom, la description, le
   nombre de membres, les annonces et un total d'effort ; il ne voit jamais un autre membre, pas même son nom. La liste des membres et le code
   ne se dessinent que pour un responsable. Les saisons, les rencontres et l'agenda sont dans clubs-ensemble.js. Drapeau : screens.clubs. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, UI = root.TitanUI;
  if (!C || !UI) return;
  const { rpc, faire, gestes, formes, vues } = C;
  const T = (cle, v) => C.T(`clubs.${cle}`, v);
  const { esc, ecrire } = UI;
  const FLAG = "screens.clubs";
  const CODES = {
    BAD_NAME: "Un nom de club fait de 3 à 60 caractères.", BAD_DESCRIPTION: "300 caractères au plus pour la description.",
    BAD_ANNOUNCEMENT: "Écris ton annonce, 500 caractères au plus.", BAD_REASON: "Choisis un motif.", TOO_MANY_CREATED: "Tu as déjà créé trois clubs.", TOO_MANY_CLUBS: "Tu fais déjà partie de cinq clubs.",
    CLUB_FULL: "Ce club est complet.", CLUB_NOT_FOUND: "Aucun club à rejoindre avec ce code.", CANNOT_REMOVE_ADMIN: "Un responsable ne peut pas être retiré ici.", ADMIN_REQUIRED: "Seul un responsable peut faire cela.",
    CLUB_GOAL_INVALID: "Un objectif va de 60 à 100 000 minutes par semaine.", CLUB_ADMIN_REQUIRED: "Seul un responsable règle l’objectif.", RATE_LIMITED: "Beaucoup d’actions en peu de temps. Réessaie dans un instant.",
  };
  /** Le refus d'une fonction des clubs a ses propres mots : « RATE_LIMITED » ne dit pas la même chose dans une équipe. */
  function refus(e, mots = null) {
    const brut = String(e?.message || ""), propre = mots?.(e), code = Object.keys(CODES).sort((a, b) => b.length - a.length).find((k) => brut.includes(k));
    return propre && !/CLUB_NOT_FOUND|RATE_LIMITED/.test(brut) ? propre : code ? CODES[code] : null;
  }
  const appeler = (nom, params, j, mots) => rpc(nom, params, j).catch((e) => { const dit = refus(e, mots); throw dit ? Object.assign(new Error(e.message || "CLUB"), { dit, code: e.code }) : e; });

  const lu = C.lecture({ nom: "titan_club_my_v1", flag: FLAG, recevoir: (r) => (Array.isArray(r) ? r : []) });
  const ouverts = C.lecture({ nom: "titan_club_discover_v1", flag: FLAG, recevoir: (r) => (Array.isArray(r) ? r : []) });
  let semaines = {}, tropheesPour = null, brouillon = {};
  const semaine = (id) => (semaines[id] ||= C.lecture({ nom: "titan_club_week_v1", flag: FLAG, params: () => ({ p_club: id }), recevoir: (r) => r || null }));
  const club = (id) => (lu.valeur() || []).find((c) => c.id === id) || null;
  const admin = (c) => c?.role === "admin";
  const jour = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }); };
  const duree = (min) => (Number(min) >= 1 ? root.TitanFormat.duration(Number(min)) : "0 min");

  async function lire(force) {
    if (!lu.ouverte() || !navigator.onLine) return;
    const j = C.contexte();
    // Les trophées d'une saison finie se remettent une fois par visite, avant de lire les clubs. Une fonction absente n'est pas une erreur.
    if (tropheesPour !== `${j.owner}:${j.epoch}`) { tropheesPour = `${j.owner}:${j.epoch}`; await rpc("titan_club_trophy_sync_v1", {}, j).catch(() => null); if (!C.courant(j)) return; }
    await lu.demander(force);
    if (C.courant(j)) await root.TitanClubsEnsemble?.invitation?.();
  }
  C.relectures.clubs = () => lire(true);
  const jouer = (b, action, dit = "", options = {}) => faire(b, (j) => action(j).then((r) => lu.demander(true).then(() => r)), { dit, relire: false, ...options }).then((r) => { C.dessiner(); return r; });

  /* ---------- Dans la vue Clubs : une rangée par club, avec sa dernière annonce ---------- */
  function rangHtml(c) {
    const a = (c.announcements || [])[0];
    return UI.rangee({ visuel: C.icone("flag"), titre: c.name, detail: a ? C.debut(a.body) : T("membres", { n: Number(c.members) || 0 }), href: `/social?vue=club&id=${encodeURIComponent(c.id)}`, attrs: { "data-club-lien": c.id } });
  }
  function html() {
    if (!lu.ouverte()) return "";
    const avis = root.TitanClubsEnsemble?.avis?.(), dit = avis ? `<p class="t-texte" role="status" data-club-avis>${ecrire(avis)}</p>` : "";
    const liste = lu.valeur(), rejoindre = (genre) => UI.bouton({ libelle: T("rejoindre"), genre, petit: true, attrs: { "data-geste": "club-rejoindre", "aria-haspopup": "dialog" } });
    if (!liste) return `<section class="cm-vues" aria-labelledby="cm-clubs" data-ancre="clubs"><h2 class="t-section" id="cm-clubs">${ecrire(T("titre"))}</h2>${lu.panne() ? C.enPanne(T("erreur"), "clubs") : UI.squelette({ nombre: 2 })}</section>`;
    if (!liste.length) return `<section class="cm-vues" aria-labelledby="cm-clubs" data-ancre="clubs"><h2 class="t-section" id="cm-clubs">${ecrire(T("titre"))}</h2>${dit}<p class="t-texte">${ecrire(T("creerPhrase"))}</p><div class="cm-boutons">${UI.bouton({ libelle: T("rejoindreUn"), genre: "second", attrs: { "data-geste": "club-rejoindre", "aria-haspopup": "dialog" } })}${UI.bouton({ libelle: T("creer"), genre: "texte", attrs: { "data-geste": "club-creer", "aria-haspopup": "dialog" } })}</div></section>`;
    return `<section class="cm-vues" aria-labelledby="cm-clubs" data-ancre="clubs"><header class="cm-ligne-tete"><h2 class="t-section" id="cm-clubs">${ecrire(T("titre"))}</h2>${rejoindre("texte")}</header>${dit}<div class="cm-liste">${liste.map(rangHtml).join("")}</div></section>`;
  }

  /* ---------- Rejoindre, créer ---------- */
  gestes["club-rejoindre"] = () => {
    ouverts.demander();
    C.feuille({ titre: T("rejoindreUn"), attrs: { "data-club-rejoindre": "" }, html: () => {
      const mien = new Set((lu.valeur() || []).map((c) => c.id)), liste = (ouverts.valeur() || []).filter((c) => !mien.has(c.id));
      return `<form class="cm-forme" data-forme="club-code" novalidate>${UI.champ({ id: "cm-club-code", libelle: T("code"), taille: "texte", clavier: "text", attrs: { name: "code", maxlength: 12, autocapitalize: "characters" } })}<p class="t-secondaire e" role="alert" data-erreur></p>${UI.bouton({ libelle: T("rejoindre"), envoi: true })}</form>
        ${liste.length ? `<section class="cm-groupe"><h3 class="t-ligne">${ecrire(T("ouverts"))}</h3><div class="cm-liste" data-clubs-ouverts>${liste.map((c) => `<div class="lig" data-club-ouvert="${esc(c.id)}"><span class="c"><span class="t-ligne">${ecrire(c.name)}</span><span class="t-secondaire">${ecrire([T("membres", { n: Number(c.members) || 0 }), c.description].filter(Boolean).join(". "))}</span></span>${UI.bouton({ libelle: T("rejoindre"), genre: "second", petit: true, attrs: { "data-geste": "club-entrer", "data-id": c.id, "aria-label": `${T("rejoindre")} : ${c.name}` } })}</div>`).join("")}</div></section>` : ouverts.lue() ? `<p class="t-secondaire">${ecrire(T("aucunOuvert"))}</p>` : ""}
        <section class="cm-groupe">${UI.bouton({ libelle: T("creer"), genre: "second", attrs: { "data-geste": "club-creer", "aria-haspopup": "dialog" } })}<p class="t-secondaire">${ecrire(T("creerPhrase"))}</p></section>`;
    } });
  };
  const entrer = (b, params) => jouer(b, (j) => appeler("titan_club_join_v1", params, j), T("rejoint"), { social: true }).then(({ ok }) => { if (ok) { ouverts.oublier(); C.fermer(b); } });
  formes["club-code"] = (f, champ) => (champ("code") ? entrer(f.querySelector("[type=submit]"), { p_code: champ("code"), p_club: null }) : f.elements.namedItem("code").focus());
  gestes["club-entrer"] = (b) => entrer(b, { p_code: null, p_club: b.dataset.id });
  gestes["club-creer"] = (b) => {
    C.fermer(b);
    C.feuille({ titre: T("creer"), attrs: { "data-club-creer": "" }, html: () => `<form class="cm-forme" data-forme="club-creer" novalidate><p class="t-texte">${ecrire(T("creerPhrase"))}</p>${UI.champ({ id: "cm-club-nom", libelle: T("nomChamp"), taille: "texte", clavier: "text", attrs: { name: "nom", maxlength: 60 } })}${UI.champ({ id: "cm-club-description", libelle: T("descriptionChamp"), taille: "texte", clavier: "text", attrs: { name: "description", maxlength: 300 } })}${UI.interrupteur({ libelle: T("liste"), attrs: { name: "liste" } })}<p class="t-secondaire e" role="alert" data-erreur></p>${UI.bouton({ libelle: T("creerOui"), envoi: true })}</form>` });
  };
  formes["club-creer"] = async (f, champ) => {
    if (champ("nom").length < 3) { f.querySelector("[data-erreur]").textContent = CODES.BAD_NAME; return f.elements.namedItem("nom").focus(); }
    const { ok } = await jouer(f.querySelector("[type=submit]"), (j) => appeler("titan_club_create_v1", { p_name: champ("nom"), p_description: champ("description") || null, p_discoverable: f.elements.namedItem("liste").checked }, j), T("cree"), { social: true });
    if (ok) C.fermer(f);
  };

  /* ---------- La page d'un club ---------- */
  function semaineHtml(c) {
    const w = semaine(c.id).valeur();
    if (!w) return "";
    // Sous trois membres, le serveur garde le total pour lui : aucun nombre, aucune barre.
    const but = Number(w.goal) || 0, cache = w.minutes === null || w.minutes === undefined;
    const regler = w.canSet ? UI.bouton({ libelle: T("objectif"), genre: "texte", petit: true, attrs: { "data-geste": "club-objectif", "data-id": c.id, "aria-haspopup": "dialog" } }) : "";
    return `<section class="bloc cm-club-semaine" data-club-semaine="${esc(c.id)}"><h2 class="t-texte">${ecrire(T("semaine"))}</h2>${cache ? `<p class="t-secondaire" data-cache>${ecrire(T("semaineCachee"))}</p>` : `${UI.chiffre({ valeur: duree(w.minutes), taille: "grand" })}${but ? `${UI.barre({ valeur: w.minutes, max: but, nom: T("semaineBarre"), ton: "espace" })}` : ""}<p class="t-secondaire">${ecrire([but ? C.T("defis.objectif", { valeur: duree(but) }) : "", T("semaineActifs", { n: Number(w.active) || 0 })].filter(Boolean).join(", "))}</p>`}${regler}</section>`;
  }
  function annoncesHtml(c) {
    const liste = c.announcements || [];
    return `<section class="cm-vues" aria-labelledby="cm-annonces"><header class="cm-ligne-tete"><h2 class="t-section" id="cm-annonces">${ecrire(T("annonces"))}</h2>${admin(c) ? UI.bouton({ libelle: T("annoncer"), genre: "texte", petit: true, attrs: { "data-geste": "club-annoncer", "data-id": c.id, "aria-haspopup": "dialog" } }) : ""}</header>
      ${liste.length ? `<ul class="cm-liste" data-club-annonces>${liste.map((a) => `<li class="lig" data-club-annonce="${esc(a.id)}"><span class="c"><span class="t-secondaire">${ecrire(jour(a.at))}</span><span class="t-texte">${ecrire(a.body)}</span></span>${admin(c) || !a.mine ? UI.boutonIcone({ icone: "more", nom: `${C.T("options")}, ${jour(a.at)}`, attrs: { "data-geste": "club-annonce", "data-id": c.id, "data-annonce": a.id, "aria-haspopup": "dialog" } }) : ""}</li>`).join("")}</ul>` : `<p class="t-texte">${ecrire(T("aucune"))}</p>`}</section>`;
  }
  const tropheesHtml = (c) => ((c.trophies || []).length ? `<section class="cm-vues" aria-labelledby="cm-trophees"><h2 class="t-section" id="cm-trophees">${ecrire(T("trophees"))}</h2><ul class="cm-liste" data-club-trophees>${c.trophies.map((t) => `<li>${UI.rangee({ visuel: C.icone("trophy"), titre: t.title, detail: [jour(t.on), t.note].filter(Boolean).join(". ") })}</li>`).join("")}</ul></section>` : "");
  function pageHtml({ id }) {
    if (!lu.ouverte()) return `<p class="t-texte">${ecrire(T("absent"))}</p>`;
    const c = club(id);
    if (!lu.lue() && !lu.valeur()) return lu.panne() ? C.enPanne(T("erreur"), "clubs") : UI.squelette({ nombre: 4 });
    if (!c) return UI.vide({ phrase: T("absent"), bouton: { libelle: T("titre"), genre: "second", href: "/social?vue=clubs" } });
    return `<div class="cm-club" data-club="${esc(c.id)}"><p class="t-secondaire">${ecrire([T("membres", { n: Number(c.members) || 0 }), admin(c) ? T("responsable") : ""].filter(Boolean).join(", "))}</p>${c.description ? `<p class="t-texte">${ecrire(c.description)}</p>` : ""}${root.TitanProfilSportif?.refugeHtml?.(c.id) || ""}${semaineHtml(c)}${annoncesHtml(c)}${root.TitanClubsEnsemble?.html?.(c) || ""}${tropheesHtml(c)}</div>`;
  }
  vues.club = {
    titre: ({ id }) => club(id)?.name || T("club"),
    outils: ({ id }) => (club(id) ? UI.boutonIcone({ icone: admin(club(id)) ? "settings" : "more", nom: admin(club(id)) ? T("gerer") : C.T("options"), attrs: { "data-geste": "club-options", "data-id": id, "aria-haspopup": "dialog" } }) : ""),
    html: pageHtml,
    lire: async (force) => { const { id } = C.ici(); await lire(force); if (club(id)) { semaine(id).demander(force); root.TitanClubsEnsemble?.lire?.(id, force); } },
  };

  /* ---------- Les réglages : inviter, la liste, les membres (responsables seulement), signaler, quitter ---------- */
  gestes["club-options"] = (b) => {
    const id = b.dataset.id;
    C.feuille({ titre: admin(club(id)) ? T("gerer") : C.T("options"), attrs: { "data-club-options": id }, html: () => {
      const c = club(id);
      if (!c) return null;
      const outils = admin(c) ? `<div class="lig"><span class="c"><span class="t-secondaire">${ecrire(T("codeInviter"))}</span><span class="t-chiffre-rangee" data-club-code>${esc(c.code || "—")}</span></span>${UI.boutonIcone({ icone: "copy", nom: C.T("equipe.copierCode"), attrs: { "data-geste": "club-copier", "data-id": id } })}</div>${UI.rangee({ titre: T("renouveler"), action: true, chevron: false, attrs: { "data-geste": "club-code", "data-id": id } })}${UI.interrupteur({ libelle: T("visible"), coche: c.discoverable === true, attrs: { "data-club-visible": id } })}${UI.rangee({ titre: T("membres", { n: Number(c.members) || 0 }), action: true, attrs: { "data-geste": "club-membres", "data-id": id, "aria-haspopup": "dialog" } })}` : "";
      return `<div class="cm-liste">${outils}${UI.rangee({ titre: T("signalerClub"), action: true, attrs: { "data-geste": "club-signaler", "data-id": id, "aria-haspopup": "dialog" } })}</div>${UI.bouton({ libelle: T("quitter"), genre: "texte", petit: true, attrs: { "data-geste": "club-quitter", "data-id": id } })}`;
    } });
  };
  gestes["club-copier"] = async (b) => { const code = club(b.dataset.id)?.code || ""; try { await navigator.clipboard.writeText(code); UI.message({ texte: C.T("equipe.codeCopie") }); } catch { UI.message({ texte: C.T("inviter.copieImpossible", { code }) }); } };
  const regler = (b, c, change, dit) => jouer(b, (j) => appeler("titan_club_set_v1", { p_club: c.id, p_name: c.name, p_description: c.description, p_discoverable: c.discoverable, p_new_code: false, ...change }, j), dit);
  gestes["club-code"] = (b) => { const c = club(b.dataset.id); return c && regler(b, c, { p_new_code: true }, T("renouvele")); };
  document.addEventListener("change", (e) => {
    const i = e.target instanceof HTMLInputElement && e.target.matches("[data-club-visible]") ? e.target : null, c = i && club(i.dataset.clubVisible);
    if (c) regler(i, c, { p_discoverable: i.checked }).then(({ ok }) => { if (!ok && i.isConnected) i.checked = c.discoverable === true; });
  });
  gestes["club-membres"] = (b) => {
    const id = b.dataset.id;
    C.feuille({ titre: club(id)?.name || T("club"), attrs: { "data-club-membres": id }, html: () => {
      const c = club(id);
      if (!admin(c)) return null;
      return `<ul class="cm-liste">${(c.roster || []).map((m) => `<li class="lig"><span class="c"><span class="t-ligne">${ecrire(m.name)}</span>${m.role === "admin" ? `<span class="t-secondaire">${ecrire(T("responsable"))}</span>` : ""}</span>${m.role === "admin" ? "" : UI.bouton({ libelle: T("retirer"), genre: "second", petit: true, attrs: { "data-geste": "club-retirer", "data-id": id, "data-membre": m.userId, "aria-label": T("retirerMembre", { nom: m.name }) } })}</li>`).join("")}</ul>`;
    } });
  };
  gestes["club-retirer"] = async (b) => {
    const { id, membre } = b.dataset, m = (club(id)?.roster || []).find((x) => x.userId === membre);
    if (!m) return;
    await C.confirmer({ titre: `${T("retirerMembre", { nom: m.name })} ?`, phrase: T("retirerMembrePhrase"), oui: T("retirer") }, (j) => appeler("titan_club_member_remove_v1", { p_club: id, p_user: membre }, j).then(() => lu.demander(true)), { relire: false });
    C.dessiner();
  };
  gestes["club-quitter"] = async (b) => {
    const c = club(b.dataset.id);
    if (!c) return;
    const { ok } = await C.confirmer({ titre: T("quitterTitre", { nom: c.name }), phrase: T("quitterPhrase"), oui: T("quitterOui") }, (j) => appeler("titan_club_leave_v1", { p_club: c.id }, j).then(() => lu.demander(true)), { relire: false, dit: T("quitte") });
    if (ok && C.ici().vue === "club") C.aller("clubs", "", { remplacer: true }); else C.dessiner();
  };
  gestes["club-objectif"] = (b) => {
    const id = b.dataset.id;
    C.feuille({ titre: T("objectif"), html: () => `<form class="cm-forme" data-forme="club-objectif" data-id="${esc(id)}" novalidate>${UI.champ({ id: "cm-club-objectif", libelle: T("objectif"), valeur: Number(semaine(id).valeur()?.goal) || "", unite: C.T("equipe.minutes"), clavier: "numeric", attrs: { name: "minutes" } })}<p class="t-secondaire">${ecrire(C.T("nouveau.limite"))}</p><p class="t-secondaire e" role="alert" data-erreur></p>${UI.bouton({ libelle: T("objectifOui"), envoi: true })}</form>` });
  };
  formes["club-objectif"] = async (f, champ) => {
    const id = f.dataset.id, minutes = Number(champ("minutes").replace(/\s/g, ""));
    if (!Number.isInteger(minutes) || minutes < 60 || minutes > 100000) { f.querySelector("[data-erreur]").textContent = CODES.CLUB_GOAL_INVALID; return; }
    const { ok } = await faire(f.querySelector("[type=submit]"), (j) => appeler("titan_club_goal_set_v1", { p_club: id, p_minutes: minutes }, j).then(() => semaine(id).demander(true)), { relire: false, dit: T("objectifRegle") });
    if (ok) { C.fermer(f); C.dessiner(); }
  };

  /* ---------- Les annonces : écrire, retirer, signaler ---------- */
  gestes["club-annoncer"] = (b) => {
    const id = b.dataset.id;
    C.feuille({ titre: T("annoncer"), html: () => `<form class="cm-forme" data-forme="club-annonce" data-id="${esc(id)}" novalidate><label class="t-secondaire" for="cm-annonce">${ecrire(T("annonce"))}</label><textarea id="cm-annonce" class="cm-texte t-ligne" name="corps" maxlength="500" rows="4">${esc(brouillon[id] || "")}</textarea><p class="t-secondaire e" role="alert" data-erreur></p>${UI.bouton({ libelle: T("publier"), envoi: true })}</form>` })?.addEventListener("input", (e) => { if (e.target.id === "cm-annonce") brouillon[id] = e.target.value; });
  };
  formes["club-annonce"] = async (f, champ) => {
    const id = f.dataset.id;
    if (!champ("corps")) { f.querySelector("[data-erreur]").textContent = CODES.BAD_ANNOUNCEMENT; return f.elements.namedItem("corps").focus(); }
    const { ok } = await jouer(f.querySelector("[type=submit]"), (j) => appeler("titan_club_announce_v1", { p_club: id, p_body: champ("corps") }, j), T("publiee"));
    if (ok) { delete brouillon[id]; C.fermer(f); }
  };
  gestes["club-annonce"] = (b) => {
    const { id, annonce } = b.dataset;
    C.feuille({ titre: T("annonce"), html: () => {
      const c = club(id), a = (c?.announcements || []).find((x) => x.id === annonce);
      if (!a) return null;
      return `<p class="t-texte">${ecrire(a.body)}</p><div class="cm-liste">${admin(c) ? UI.rangee({ titre: T("retirerAnnonce"), action: true, chevron: false, attrs: { "data-geste": "club-annonce-retirer", "data-annonce": annonce } }) : ""}${a.mine ? "" : UI.rangee({ titre: T("signalerAnnonce"), action: true, attrs: { "data-geste": "club-signaler", "data-id": id, "data-annonce": annonce, "aria-haspopup": "dialog" } })}</div>`;
    } });
  };
  gestes["club-annonce-retirer"] = (b) => jouer(b, (j) => appeler("titan_club_announce_remove_v1", { p_announcement: b.dataset.annonce }, j), T("annonceRetiree"));
  gestes["club-signaler"] = (b) => {
    const { id, annonce = "" } = b.dataset;
    let motif = "";
    C.feuille({ titre: T(annonce ? "signalerAnnonce" : "signalerClub"), attrs: { "data-club-signaler": "" }, html: () => `<form class="cm-forme" data-forme="club-signaler" data-id="${esc(id)}" data-annonce="${esc(annonce)}" novalidate><p class="t-secondaire">${ecrire(T("signalerPhrase", { h: root.TitanAccords.SIGNALEMENT_HEURES }))}</p>${UI.choix({ nom: T("motif"), liste: true, cercles: true, actif: motif, options: C.motifs() })}${UI.champ({ id: "cm-precision", libelle: T("precision"), taille: "texte", clavier: "text", attrs: { name: "precision", maxlength: 300 } })}<p class="t-secondaire e" role="alert" data-erreur></p>${UI.bouton({ libelle: T("envoyerSignalement"), envoi: true })}</form>` })?.addEventListener("titan:choix", (e) => { motif = e.detail.choix; });
  };
  formes["club-signaler"] = async (f, champ) => {
    const motif = f.querySelector("[data-choix][aria-checked=true]")?.dataset.choix;
    if (!motif) { f.querySelector("[data-erreur]").textContent = CODES.BAD_REASON; return; }
    const { ok } = await faire(f.querySelector("[type=submit]"), (j) => appeler("titan_club_report_v1", { p_club: f.dataset.id, p_announcement: f.dataset.annonce || null, p_reason: motif, p_details: champ("precision") || null }, j), { relire: false, dit: T("signale", { h: root.TitanAccords.SIGNALEMENT_HEURES }) });
    if (ok) C.fermer(f);
  };

  root.addEventListener("titan:account-changing", () => { semaines = {}; brouillon = {}; tropheesPour = null; lu.oublier(); ouverts.oublier(); });
  root.TitanClubs = { html, lire, club, clubs: () => lu.valeur() || [], appeler, refus };
})(window);
