/* TITAN · Le duo (serveur : titan_buddy_v1) : quatorze jours à deux, dans les défis « Ensemble ». Seuls les nombres confirmés par le serveur
   s'affichent, et seul le nombre de jours actifs est partagé. Derrière le drapeau screens.buddy. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, UI = root.TitanUI;
  if (!C || !UI) return;
  const { rpc, faire, gestes, formes, portrait } = C;
  const T = (cle, v) => C.T(`duo.${cle}`, v);
  const { esc, ecrire } = UI;
  const CODES = { BUDDY_NOT_ALLOWED: "Ce duo demande d’être amis.", BUDDY_ALREADY_PAIRED: "Toi ou cet ami avez déjà un duo.", BUDDY_NOT_FOUND: "Cette invitation n’existe plus." };
  Object.assign(C.messages, CODES);
  const lu = C.lecture({ nom: "titan_buddy_v1", flag: "screens.buddy", evenement: "titan:buddy-updated",
    recevoir: (r) => { if (!["none", "pending", "active"].includes(r?.status)) throw new Error("BUDDY_ANSWER"); return r; } });
  const n = (v) => Math.max(0, Number(v) || 0);
  const nom = () => C.prenom(lu.valeur()?.partner?.name);
  const partenaire = () => { const p = lu.valeur()?.partner; return p ? C.connue(p.id) || p : null; };
  const jours = (x) => C.T("jours", { n: x });
  const jouer = (b, action, social = false) => faire(b, (j) => action(j).then(() => lu.demander(true)), { relire: false, social }).then((r) => { C.dessiner(); return r; });

  /** Le duo en cours, pour le premier bloc de Défis. */
  function carte() {
    const d = lu.valeur();
    if (d?.status !== "active") return null;
    const fait = n(d.together), but = n(d.target);
    return { titre: T("titre", { objectif: but }), jours: n(d.daysLeft), fait, but, barre: T("barre"), qui: [C.moiMeme(), partenaire()], phrase: fait >= but ? T("atteint") : T("reste", { jours: jours(but - fait), nom: nom() }) };
  }
  const chacun = (d) => d.partnerDays == null ? T("moi", { toi: jours(n(d.myDays)) }) : T("chacun", { toi: jours(n(d.myDays)), nom: nom(), autre: jours(n(d.partnerDays)) });
  /** La feuille du duo : la part de chacun, dire bravo, arrêter. */
  function ouvrir() {
    C.feuille({ titre: T("nom"), attrs: { "data-duo": "" }, html: () => {
      const d = lu.valeur(), c = carte();
      if (!d || d.status === "none") return null;
      if (d.status === "pending") return `<p class="t-texte">${ecrire(T("attend", { nom: nom() }))}</p>${UI.bouton({ libelle: T("annuler"), genre: "second", attrs: { "data-geste": "duo-annuler" } })}`;
      const recus = n(d.nudgesReceived);
      return `<h3 class="t-section">${ecrire(c.titre)}</h3>${UI.barre({ valeur: c.fait, max: c.but, nom: c.barre, ton: "espace" })}<p class="t-texte" data-duo-jours>${ecrire(chacun(d))}</p>${recus ? `<p class="t-texte" data-duo-recus>${ecrire(T("recus", { n: recus, nom: nom() }))}</p>` : ""}
        ${UI.bouton({ libelle: d.nudgedToday ? T("bravoDit") : T("bravo"), inactif: d.nudgedToday === true, attrs: { "data-geste": "duo-bravo" } })}
        <ul class="cm-lignes t-secondaire"><li>${ecrire(T("jours"))}</li><li>${ecrire(T("partage", { nom: nom() }))}</li></ul>${UI.bouton({ libelle: T("arreter"), genre: "texte", petit: true, attrs: { "data-geste": "duo-arreter" } })}`;
    } });
  }
  /** Le duo reçu : le seul bloc à réponse de la vue Défis quand il attend. */
  function recu() {
    const d = lu.valeur();
    if (d?.status !== "pending" || d.role !== "invitee") return null;
    return { titre: T("propose", { nom: nom() }), detail: T("proposePhrase"), qui: [partenaire()],
      boutons: (premier) => `${UI.bouton({ libelle: T("accepter"), genre: premier ? "principal" : "second", attrs: { "data-geste": "duo-repondre", "data-oui": "true" } })}${UI.bouton({ libelle: T("refuser"), genre: "second", attrs: { "data-geste": "duo-repondre", "data-oui": "false" } })}` };
  }
  /** La rangée du duo proposé par moi, ou son dernier résultat. */
  function rangee() {
    const d = lu.valeur();
    if (d?.status === "pending" && d.role !== "invitee") return UI.rangee({ visuel: portrait(partenaire()), titre: T("attend", { nom: nom() }), detail: T("attendDetail"), action: true, attrs: { "data-geste": "duo-ouvrir", "aria-haspopup": "dialog" } });
    return "";
  }
  /** Le dernier duo fini, quatorze jours durant : l'ami n'est nommé que s'il l'est encore. */
  function fini() {
    const d = lu.valeur(), x = d?.status === "none" && d.last && typeof d.last === "object" ? d.last : null;
    if (!x) return null;
    const lui = x.partner?.name ? C.prenom(x.partner.name) : "";
    return { id: "duo", titre: lui ? T(x.reached ? "finiReussi" : "fini", { nom: lui }) : T(x.reached ? "finiAncienReussi" : "finiAncien"), detail: T("score", { fait: jours(n(x.together)), objectif: n(x.target) }), reussi: x.reached === true,
      suite: x.partner?.id && (d.friends || []).some((f) => f.id === x.partner.id) ? UI.bouton({ libelle: T("repartir", { nom: lui }), genre: "second", attrs: { "data-geste": "duo-repartir", "data-id": x.partner.id } }) : "" };
  }
  /** Proposer un duo : possible quand le serveur répond « none ». */
  const possible = () => lu.ouverte() && lu.valeur()?.status === "none";
  function choisir() {
    const libres = lu.valeur()?.friends || [];
    if (!libres.length) return UI.message({ texte: T("sansAmi") });
    let choisi = libres[0].id;
    const d = C.feuille({ titre: T("choisir"), html: () => `<form class="cm-forme" data-forme="duo" novalidate>${UI.choix({ nom: T("choisir"), liste: true, actif: choisi, options: libres.map((f) => ({ id: f.id, libelle: f.name, visuel: portrait(C.connue(f.id) || f) })) })}<ul class="cm-lignes t-secondaire"><li>${ecrire(T("proposePhrase"))}</li></ul><p class="t-secondaire e" role="alert" data-erreur></p>${UI.bouton({ libelle: T("envoyer"), envoi: true })}</form>` });
    d?.addEventListener("titan:choix", (e) => { choisi = e.detail.choix; });
    formes.duo = (f) => jouer(f.querySelector("[type=submit]"), (j) => rpc("titan_buddy_invite_v1", { p_friend: choisi }, j), true).then(({ ok }) => { if (ok) C.fermer(f); });
    return d;
  }
  gestes["duo-ouvrir"] = () => ouvrir();
  gestes["duo-choisir"] = (b) => { C.fermer(b); choisir(); };
  gestes["duo-repondre"] = (b) => jouer(b, (j) => rpc("titan_buddy_respond_v1", { p_id: lu.valeur()?.id, p_accept: b.dataset.oui === "true" }, j), b.dataset.oui === "true");
  gestes["duo-bravo"] = (b) => jouer(b, (j) => rpc("titan_buddy_nudge_v1", { p_id: lu.valeur()?.id }, j));
  gestes["duo-repartir"] = (b) => jouer(b, (j) => rpc("titan_buddy_invite_v1", { p_friend: b.dataset.id }, j), true);
  gestes["duo-annuler"] = (b) => jouer(b, (j) => rpc("titan_buddy_end_v1", { p_id: lu.valeur()?.id }, j));
  gestes["duo-arreter"] = async () => { const id = lu.valeur()?.id; await C.confirmer({ titre: T("arreterTitre"), phrase: T("arreterPhrase"), oui: T("arreterOui") }, (j) => rpc("titan_buddy_end_v1", { p_id: id }, j).then(() => lu.demander(true)), { relire: false }); C.dessiner(); };
  C.relectures.duo = () => lu.demander(true);

  /** Ce que la cloche et la vue Défis lisent : l'état du serveur en quelques champs, null tant que rien n'est à montrer. */
  function state() { const d = lu.valeur(); return d ? { status: d.status, role: d.role || null, together: n(d.together), target: n(d.target), last: Boolean(d.last) } : null; }
  root.TitanBuddy = { state, ready: () => lu.demander(), demander: (force) => lu.demander(force === true), carte, recu, rangee, fini, possible, ouvrir, choisir, panne: () => (lu.ouverte() && lu.panne() ? C.enPanne(T("erreur"), "duo") : "") };
})(window);
