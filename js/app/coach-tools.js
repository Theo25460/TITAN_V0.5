/* TITAN · Les messages, le point de la semaine et les modèles de séance (HUMAN DESIGN III, lot L8 ; drapeau screens.coachtools).
   Les mêmes pièces servent des deux côtés du suivi : une conversation, un champ de réponse, un mot par semaine. */
(root => (root.TitanCoachModules ||= []).push((C) => {
  "use strict";
  const { T, F, UI, lectures: L } = C, P = root.TitanCoachUI;
  const { esc, ecrire } = UI;
  const POINTS = ["fatigue", "energy", "sleep", "motivation"], DERNIERS = 2;
  const cote = () => C.ici().cote;

  /* ---------- La conversation ---------- */
  function message(m, suite, l) {
    const retour = m.feedback_id ? `<span class="t-secondaire">${ecrire(T("retours.surSeance"))}</span>${C.retours?.ouverts() ? P.petit(T("retours.voir"), { "data-ct-feedback": m.feedback_id }) : ""}` : "";
    return `<li class="cm-message${m.mine ? " moi" : ""}${suite ? " suite" : ""}" data-message="${esc(m.id)}">${m.mine || suite ? "" : P.portrait(C.autre(l), "petit", C.autreId(l))}<div>${suite ? "" : `<p class="t-secondaire"><span class="hors-ecran">${ecrire(m.mine ? T("messages.toi") : C.autre(l))}, </span><time datetime="${esc(m.at)}">${ecrire(P.heure(m.at))}</time></p>`}<p class="t-texte cm-bulle">${ecrire(m.body)}</p>${retour}</div>${m.mine ? "" : UI.boutonIcone({ icone: "more", nom: T("messages.autour", { nom: C.autre(l) }), attrs: { "data-message-plus": m.id, "aria-haspopup": "dialog" } })}</li>`;
  }
  /** Les deux derniers messages, et tous ceux qui n'étaient pas lus à l'arrivée ; toute la conversation si on la demande. */
  const montres = (d) => { const du = d.messages.rows.findIndex((m) => m.id === d.depuis); return du < 0 ? DERNIERS : Math.max(DERNIERS, d.messages.rows.length - du); };
  const plusHaut = () => UI.bouton({ libelle: T("messages.avant"), genre: "texte", petit: true, attrs: { "data-ct-older": true } });
  /** entier : la suite se demande au-dessus du premier message. Sinon le titre de la partie porte déjà « Tout lire ». */
  function filHtml(l, { tout = false, entier = tout } = {}) {
    const d = L.de(l);
    if (!d.messages) return d.pannes.messages ? P.panne(T("messages.panne"), { "data-relire": "messages" }) : P.sablier(1);
    const rows = d.messages.rows, vus = tout ? rows : rows.slice(-montres(d)), moi = rows.at(-1);
    const avant = tout ? d.messages.more : rows.length > vus.length || d.messages.more;
    const suivi = (m, i) => i > 0 && vus[i - 1].mine === m.mine && Date.parse(m.at) - Date.parse(vus[i - 1].at) < 300000;
    return `${avant && entier ? plusHaut() : ""}<div class="cm-discussion" role="log" aria-label="${esc(T("messages.avec", { nom: C.autre(l) }))}">${vus.length ? `<ol>${vus.map((m, i) => message(m, suivi(m, i), l)).join("")}</ol>` : P.phrase(T("messages.aucun"))}</div>${moi?.mine && moi.read ? P.phrase(T("messages.lu"), { class: null, "data-lu": true }) : ""}${d.pannes.messages ? P.panne(T("messages.panne"), { "data-relire": "messages" }) : ""}`;
  }
  const ecrireHtml = (l, { fixe = false } = {}) => `<form class="co-ecrire${fixe ? " cm-ecrire" : ""}" data-forme="message" data-ct-send novalidate><label class="hors-ecran" for="co-message">${ecrire(T("messages.ecrire", { nom: C.autre(l) }))}</label><input id="co-message" class="t-texte" name="body" data-pour="${esc(l.id)}" maxlength="1000" autocomplete="off" enterkeyhint="send" placeholder="${esc(T("messages.gris"))}">${UI.boutonIcone({ icone: "send", nom: T("messages.envoyer"), attrs: { "data-envoyer": true } }).replace('type="button"', 'type="submit"')}</form>`;
  function messagesHtml(l, { tout = false, fixe = false, titre = T("messages.titre") } = {}) {
    if (!L.outils()) return "";
    const d = L.de(l), reste = !fixe && !tout && d.messages && (d.messages.rows.length > montres(d) || d.messages.more);
    const corps = `${filHtml(l, { tout, entier: tout || fixe })}${l.paused ? P.phrase(T("refus.COACH_CAPACITY_PAUSED")) : ecrireHtml(l, { fixe })}`;
    return fixe ? `<div data-ct-messages>${corps}</div>` : P.section(titre, corps, { attrs: { "data-ct-messages": true }, fin: reste ? UI.bouton({ libelle: T("messages.tout"), genre: "texte", petit: true, attrs: { "data-ct-older": true } }) : "" });
  }
  /** Un message part une seule fois. Une réponse perdue ne dit pas s'il est arrivé : avant de renvoyer les mêmes mots, la conversation se relit
      (js/core/coach-reprise.js, dejaParti). sus : mes messages déjà vus à ce moment-là. */
  const essais = new Map();
  C.vider.push(() => essais.clear());
  async function envoyerMot(l, dit, j) {
    const avant = essais.get(l.id);
    if (avant?.dit === dit) {
      const r = await C.rpc("", { p_link: l.id, p_before: null }, j, "titan_coach_messages_v1", true);
      if (root.TitanCoachReprise.dejaParti(avant, r?.rows)) { essais.delete(l.id); return { deja: true }; }
    } else essais.set(l.id, { dit, le: Date.now(), sus: (L.connu(l.id)?.messages?.rows || []).filter((m) => m.mine).map((m) => m.id) });
    const r = await C.rpc("", { p_link: l.id, p_body: dit }, j, "titan_coach_message_send_v1", true);
    essais.delete(l.id);
    return r;
  }
  C.champs.message = async (f, donnees) => {
    const l = C.lien(), dit = String(donnees.get("body") || "").trim(), champ = f.querySelector("#co-message");
    if (!l || !dit) return champ?.focus();
    const { ok } = await C.faire(f.querySelector("[data-envoyer]"), (j) => envoyerMot(l, dit, j), { relit: false });
    if (!ok) return champ?.isConnected && champ.focus({ preventScroll: true });
    C.envoye(l.id);
    await L.messages(l, { force: true });
    C.dessiner();
    if (C.lien()?.id !== l.id) return; // une autre conversation s'est ouverte entre-temps : elle garde le clavier et sa place
    document.getElementById("co-message")?.focus({ preventScroll: true });
    descendre();
  };
  /** La conversation ouverte en page entière montre son dernier message. */
  function descendre() {
    if (cote() === "coach" && C.ici().onglet === "messages" && C.ici().sportif) root.scrollTo(0, document.documentElement.scrollHeight);
  }
  C.gestes["data-ct-older"] = async (b) => {
    const l = C.lien(), d = L.de(l);
    if (!d.tout) { d.tout = true; C.dessiner(); return L.lus(l); }
    const premier = d.messages?.rows[0];
    if (!premier) return;
    b.disabled = true;
    await L.messages(l, { avant: premier.at });
    C.dessiner();
  };
  C.gestes["data-message-plus"] = async (b, id) => {
    const r = await C.choisir({ titre: T("messages.titreMessage"), actif: "", options: [{ id: "signaler", libelle: T("messages.signaler"), visuel: UI.icone("flag") }] });
    if (r !== "signaler") return;
    // Le serveur accepte quatre motifs ; aucun texte libre n'est envoyé.
    C.confirmer({ titre: T("messages.signalerTitre"), phrase: T("messages.signalerPhrase", { h: root.TitanAccords.SIGNALEMENT_HEURES }), oui: T("messages.signaler"), danger: true }, (j) => C.rpc("", { p_message: id, p_reason: "other" }, j, "titan_coach_message_report_v1", true), { dit: T("messages.signale", { h: root.TitanAccords.SIGNALEMENT_HEURES }), relit: false });
  };
  C.gestes["data-ct-feedback"] = (b, id) => C.retours?.ouvrir(id, b);

  /* ---------- Le point de la semaine ---------- */
  const lundi = () => F().dateKey(F().weekStart());
  const nomPoint = (k) => T(`point.${k}`);
  /** Une valeur par case : quatre notes sur une ligne ne se lisent pas. */
  const pointEcrit = (c) => {
    const notes = POINTS.filter((k) => c.scores?.[k]);
    return `${notes.length ? `<dl class="co-chiffres">${notes.map((k) => `<div><dt class="t-secondaire">${ecrire(nomPoint(k))}</dt><dd class="t-etiquette">${ecrire(T("point.note", { nom: "", n: Number(c.scores[k]) }).trim())}</dd></div>`).join("")}</dl>` : ""}${c.note ? `<p class="t-secondaire">${ecrire(c.note)}</p>` : ""}`;
  };
  const semaineDe = (c) => T("point.semaine", { jour: P.jour(c.week) });
  /** Avant 15 ans, rien de nouveau ne se note : la rangée ne reste que pour relire les semaines déjà notées et choisir qui les voit. */
  const horsAge = () => root.TitanAccordsCompte.droitSante() === "non";
  /** Côté sportif : une rangée, qui dit où il en est. */
  function pointHtml(l) {
    if (!L.outils() || (horsAge() && !L.de(l).points?.length)) return "";
    const d = L.de(l), c = d.points?.find((x) => x.week === lundi());
    const dit = d.pannes.points && !d.points ? T("point.panne") : !d.points || (horsAge() && !c) ? "" : !c ? T("point.aFaire") : T(c.shared ? "point.partage" : "point.prive");
    return UI.rangee({ visuel: UI.icone("gauge"), titre: T("point.titre"), detail: dit, action: true, attrs: { "data-point": true, "aria-haspopup": "dialog" } });
  }
  C.gestes["data-point"] = async (b) => {
    const l = C.lien(), j = C.job();
    if (!L.de(l).points) { b.disabled = true; await L.points(l, { force: true }); b.disabled = false; if (!C.courant(j) || C.lien()?.id !== l.id) return; C.dessiner(); }
    const passes = L.de(l).points, c = passes?.find((x) => x.week === lundi());
    if (!passes) return UI.message({ texte: T("point.panne") });
    if (horsAge()) return semaines(l, UI.feuille({ titre: T("point.titre"), contenu: "" }), passes);
    // R7 : fatigue, énergie, sommeil et motivation sont des données de santé. L'accord vient avant la première note.
    if (!(await root.TitanAccordsCompte.demanderSante())) return C.courant(j) && C.dessiner();
    if (!C.courant(j) || C.lien()?.id !== l.id) return;
    const d = C.formulaire({
      titre: T("point.titre"), oui: T("enregistrer"), dit: T("point.fait"),
      corps: `${P.phrase(T("point.aide"))}${POINTS.map((k) => P.note({ nom: k, libelle: nomPoint(k), valeur: c?.scores?.[k] || "" })).join("")}${P.champ({ id: "co-point-note", nom: "note", libelle: T("point.mot"), valeur: c?.note || "", max: 500 })}${P.interrupteur({ nom: "shared", libelle: T("point.partager", { nom: C.autre(l) }), detail: T("point.partagerDetail"), coche: c?.shared === true })}`,
      avant: (f) => (POINTS.some((k) => f.get(k)) ? "" : T("refus.BAD_SCORES")),
      envoyer: (f, _d, jj) => root.TitanAccordsCompte.exiger().then(() => C.rpc("", { p_link: l.id, p_scores: Object.fromEntries(POINTS.filter((k) => f.get(k)).map((k) => [k, Number(f.get(k))])), p_note: String(f.get("note") || "") || null, p_shared: f.has("shared") }, jj, "titan_coach_checkin_v1", true)),
      relit: false, apres: async () => { await L.points(l, { force: true }); C.dessiner(); },
    });
    if (!d) return;
    d.querySelector("form").setAttribute("data-ct-checkin", "");
    semaines(l, d, passes.filter((x) => x.week !== lundi()));
  };
  /** Les semaines déjà notées, et pour chacune : la montrer au coach, ou non. */
  function semaines(l, d, autres) {
    if (autres.length) d.querySelector(".feuille-corps").insertAdjacentHTML("beforeend", P.section(T("point.avant"), autres.map((x) => `<div class="co-point">${UI.interrupteur({ libelle: semaineDe(x), coche: x.shared, attrs: { "data-ct-share": x.week, "aria-label": T("point.partagerSemaine", { jour: P.jour(x.week) }) } })}${pointEcrit(x)}</div>`).join("")));
    d.addEventListener("change", async (e) => {
      const i = e.target, semaine = i.dataset?.ctShare;
      if (!semaine) return;
      const voulu = i.checked, { ok } = await C.faire(i, (jj) => C.rpc("", { p_link: l.id, p_week: semaine, p_shared: voulu }, jj, "titan_coach_checkin_share_v1", true), { dit: T(voulu ? "point.montre" : "point.cache"), relit: false });
      if (!ok) { i.checked = !voulu; return; }
      const x = L.de(l).points?.find((c2) => c2.week === semaine);
      if (x) x.shared = voulu;
      C.dessiner();
    });
  }
  /** Côté coach : seulement ce que le sportif a choisi de montrer. */
  function pointsHtml(l) {
    if (!L.outils()) return "";
    const d = L.de(l);
    const corps = !d.points ? (d.pannes.points ? P.panne(T("point.panneLecture"), { "data-relire": "points" }) : P.sablier(1))
      : d.points.length ? P.liste(d.points.slice(0, 8).map((c) => `<div class="co-point" data-point-semaine="${esc(c.week)}"><p class="t-ligne">${ecrire(semaineDe(c))}</p>${pointEcrit(c)}</div>`)) : P.phrase(T("point.rien"));
    return P.section(T("point.partages"), corps, { attrs: { "data-ct-checkins": true } });
  }

  /* ---------- Les modèles de séance du coach ---------- */
  let modeles = null;
  C.vider.push(() => { modeles = null; });
  async function lireModeles(j = C.job()) {
    if (modeles) return modeles;
    const r = await C.rpc("", {}, j, "titan_coach_templates_v1", true);
    return (modeles = Array.isArray(r) ? r : []);
  }
  /** utiliser(modèle) : la feuille qui l'a demandé se remplit. Sans elle, la liste sert à les tenir à jour. */
  async function ouvrirModeles(b, utiliser = null) {
    const { ok } = await C.faire(b, (j) => lireModeles(j), { relit: false });
    if (!ok) return;
    const d = C.feuille({ titre: T("modeles.titre"), contenu: "<div data-ct-templates></div>", pied: UI.bouton({ libelle: T("modeles.nouveau"), genre: "second", attrs: { "data-ct-nouveau": true } }) });
    if (!d) return;
    const zone = d.querySelector("[data-ct-templates]");
    const dessiner = () => { zone.innerHTML = modeles.length ? P.liste(modeles.map((t) => `<div class="lig" data-modele="${esc(t.id)}">${P.sport(t.sport)}<span class="c"><span class="t-ligne">${ecrire(t.title)}</span><span class="t-secondaire">${ecrire(P.nomSport(t.sport))}</span></span><span class="co-gestes">${utiliser ? P.petit(T("modeles.utiliser"), { "data-ct-use": t.id }) : ""}${UI.boutonIcone({ icone: "edit", nom: T("modeles.modifier", { nom: t.title }), attrs: { "data-ct-edit": t.id } })}${UI.boutonIcone({ icone: "trash", nom: T("modeles.supprimer", { nom: t.title }), attrs: { "data-ct-del": t.id } })}</span></div>`)) : P.phrase(T("modeles.aucun")); };
    dessiner();
    d.addEventListener("click", async (e) => {
      const x = e.target instanceof Element ? e.target.closest("[data-ct-use], [data-ct-edit], [data-ct-del], [data-ct-nouveau]") : null;
      if (!(x instanceof HTMLElement) || C.occupe() || !C.vivante()) return;
      if (x.dataset.ctUse) { const t = modeles.find((m) => m.id === x.dataset.ctUse); d.close(); return void utiliser(t); }
      if (x.dataset.ctDel) {
        const t = modeles.find((m) => m.id === x.dataset.ctDel);
        const r = await C.confirmer({ titre: T("modeles.supprimerTitre"), phrase: T("modeles.supprimerPhrase", { nom: t.title }), oui: T("modeles.supprimerOui"), danger: true }, (j) => C.rpc("", { p_id: t.id }, j, "titan_coach_template_delete_v1", true), { relit: false });
        if (r.ok) { modeles = modeles.filter((m) => m !== t); if (d.open) dessiner(); }
        return;
      }
      ecrireModele(() => { if (d.open) dessiner(); }, modeles.find((m) => m.id === x.dataset.ctEdit) || null);
    });
  }
  /** ancien : le modèle à corriger, sinon un nouveau. Les séances déjà proposées avec lui ne changent pas. */
  function ecrireModele(apres, ancien = null) {
    let neuf = null;
    const d = C.formulaire({
      titre: T(ancien ? "modeles.corriger" : "modeles.nouveau"), oui: T("enregistrer"), dit: T("modeles.garde"), relit: false,
      corps: `${P.champ({ id: "co-modele-nom", nom: "title", libelle: T("seance.nom"), valeur: ancien?.title || "", max: 100, requis: true, vide: T("erreurs.nom") })}${P.selecteur({ nom: "sport", libelle: T("seance.sport"), valeur: ancien?.sport || "running" })}${P.zone({ id: "co-modele-texte", nom: "instructions", libelle: T("seance.consignes"), valeur: ancien?.instructions || "" })}`,
      envoyer: async (f, _d, j) => { neuf = { id: await C.rpc("", { p_id: ancien?.id || null, p_title: f.get("title"), p_sport: f.get("sport"), p_instructions: f.get("instructions") || "" }, j, "titan_coach_template_save_v1", true), title: String(f.get("title")).trim(), sport: f.get("sport"), instructions: f.get("instructions") || "" }; },
      // La liste se relit. Si cette lecture échoue, le modèle qui vient d'être gardé s'y ajoute : elle ne se dit jamais vide à tort.
      apres: async (j) => { const avant = modeles || []; modeles = null; await lireModeles(j).catch(() => { modeles = [neuf, ...avant.filter((m) => m.id !== neuf.id)]; }); apres(); },
    });
    d?.querySelector("form").setAttribute("data-ct-tpl", "");
  }

  C.outils = { envoyerMot, messagesHtml, filHtml, pointHtml, pointsHtml, lireModeles, ouvrirModeles, descendre, POINTS };
}))(window);
