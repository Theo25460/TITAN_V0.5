/* TITAN · Amis (HUMAN DESIGN III, lot L6) : les demandes, la semaine de chacun, le classement entre amis, inviter, chercher, retirer,
   bloquer. Une amitié demande toujours les deux accords ; ce qu'un ami n'a pas choisi de montrer ne s'affiche pas, même vide. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, UI = root.TitanUI;
  if (!C || !UI) return;
  const { T, rpc, faire, feuille, portrait, gestes, formes, vues } = C;
  const { esc, ecrire } = UI;
  const F = () => root.TitanFormat;
  /** Les liens personnels s'ouvrent avec le drapeau du serveur ; un lien reçu se lit toujours. */
  const liensOuverts = () => C.drapeau("screens.friendlinks");
  /** En pause dans la Cordée : ni compte de jours ni dernier jour, même gardés d'une lecture plus ancienne. */
  const amis = () => (C.donnees()?.friends || []).map((f) => (root.TitanCommune?.auRefuge?.(f.id) ? { ...f, week_days: null, last_active: null } : f));
  const ami = (id) => amis().find((f) => f.id === id) || null;
  const partage = (v) => v !== null && v !== undefined;
  /** Les plus réguliers d'abord, moi à ma place ; qui ne montre pas sa semaine vient après, par ordre alphabétique. */
  const ranges = () => [...amis()].sort((a, b) => (partage(b.week_days) ? Number(b.week_days) : -1) - (partage(a.week_days) ? Number(a.week_days) : -1) || String(a.name).localeCompare(String(b.name), "fr"));
  let tableau = "semaine";

  /* ---------- Cette semaine ---------- */
  const mesJours = () => root.TitanProgress.activeDays(root.TitanProgress.activeLogs(root.state?.history || []).filter((l) => root.TitanTraining.at(l) >= F().weekStart())).size;
  /** Sept pastilles : autant de pleines que de jours actifs. Le nombre est écrit à côté. */
  const pastilles = (n) => `<span class="cm-semaine" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => `<i${i < n ? ' class="on"' : ""}></i>`).join("")}</span>`;
  const direJours = (n) => (n > 0 ? T("jours", { n }) : T("amiPage.repos"));
  function rangAmi(p, moi = false) {
    const n = partage(p.week_days) ? Math.min(7, Number(p.week_days) || 0) : null;
    const dedans = `${portrait(p)}<span class="c"><span class="t-ligne">${ecrire(moi ? T("toi") : p.name)}</span>${n === null ? "" : pastilles(n)}</span>${n === null ? "" : `<span class="t-ligne">${ecrire(direJours(n))}</span>`}`;
    return moi ? `<div class="lig cm-ami moi" data-moi>${dedans}</div>` : `<button type="button" class="lig cm-ami" data-geste="personne" data-id="${esc(p.id)}" aria-haspopup="dialog">${dedans}</button>`;
  }
  function semaineHtml(nombre) {
    const liste = ranges(), n = mesJours(), montres = liste.slice(0, nombre), rang = montres.filter((f) => partage(f.week_days) && Number(f.week_days) > n).length;
    return `<div class="cm-liste">${[...montres.slice(0, rang).map((f) => rangAmi(f)), rangAmi({ ...C.moiMeme(), week_days: n }, true), ...montres.slice(rang).map((f) => rangAmi(f))].join("")}</div>${liste.length > nombre ? UI.bouton({ libelle: T("amiPage.tous", { n: liste.length }), genre: "texte", petit: true, attrs: { "data-geste": "tous-amis", "aria-haspopup": "dialog" } }) : ""}`;
  }
  gestes["tous-amis"] = () => feuille({ titre: T("amiPage.tes"), html: () => `<div class="cm-liste">${ranges().map((f) => rangAmi(f)).join("")}</div>` });

  /* ---------- La page Amis ---------- */
  function demandesHtml() {
    const liste = C.donnees()?.requests_in || [];
    return liste.map((r, i) => `<div class="cm-demande" data-demande="${esc(r.id)}"><div class="lig">${portrait(r)}<span class="c"><span class="t-ligne">${ecrire(r.name)}</span><span class="t-secondaire">${ecrire(T("amiPage.demande"))}</span></span></div><div class="duo">${UI.bouton({ libelle: T("amiPage.accepter"), genre: i || invitationHtml() ? "second" : "principal", petit: true, attrs: { "data-geste": "accepter", "data-id": r.id, "aria-label": T("amiPage.accepterDe", { nom: r.name }) } })}${UI.bouton({ libelle: T("amiPage.refuser"), genre: "second", petit: true, attrs: { "data-geste": "refuser", "data-id": r.id, "aria-label": T("amiPage.refuserDe", { nom: r.name }) } })}</div></div>`).join("");
  }
  /** Le lien personnel ouvert : qui invite, puis accepter ou ignorer. Rien ne se passe sans « Accepter ». */
  function invitationHtml() {
    const v = C.invitation();
    if (!v || v.faite) return "";
    const nom = v.inviter?.name || T("personne");
    const phrase = !v.valid ? C.dire("LINK_INVALID") : v.own ? C.dire("LINK_OWN") : v.friends ? T("invitation.deja", { nom }) : "";
    if (phrase) return `<div class="cm-invitation" data-invitation><p class="t-texte" role="status">${ecrire(phrase)}</p></div>`;
    return `<div class="bloc cm-invitation" data-invitation role="group" aria-labelledby="cm-invitation"><div class="lig">${portrait(v.inviter)}<span class="c"><span class="t-ligne" id="cm-invitation">${ecrire(T("invitation.titre", { nom }))}</span><span class="t-secondaire">${ecrire(T("invitation.phrase"))}</span></span></div><div class="duo">${UI.bouton({ libelle: T("invitation.accepter"), attrs: { "data-geste": "accepter-invitation" } })}${UI.bouton({ libelle: T("invitation.ignorer"), genre: "second", attrs: { "data-geste": "ignorer-invitation" } })}</div></div>`;
  }
  /** La régularité (N8) prend la place du classement quand la Cordée commune est ouverte. */
  const autour = () => (root.TitanCommune?.ouverte?.() ? root.TitanProfilSportif || null : null);
  const segments = (attrs) => UI.segments({ nom: T("amiPage.vues"), actif: tableau, vues: [{ id: "semaine", libelle: T("amiPage.semaine") }, { id: "classement", libelle: autour() ? UI.texte("commune.regularite.titre") : T("amiPage.classement") }], attrs });
  const avecClassement = () => Boolean(autour()) || root.TitanRanking?.ouvert?.() === true;
  const lireClassement = (force) => (autour() ? autour().lireRegularite(force) : root.TitanRanking?.demander?.(force));
  /** Les deux vues des amis. nombre : combien d'amis avant « Voir tes amis ». */
  function vuesHtml(nombre) {
    const classement = avecClassement();
    if (!classement) tableau = "semaine";
    return `${classement ? segments({ "data-amis-vues": true }) : ""}<div data-amis-vue="${tableau}">${tableau === "classement" ? (autour() ? autour().regulariteHtml() : root.TitanRanking.html()) : semaineHtml(nombre)}</div>`;
  }
  /** La place des amis à venir : ma semaine telle qu'elle est, puis celle de deux personnes. */
  const amisAVenir = () => `<div class="a-venir" inert aria-hidden="true">${[C.moiMeme().id, "ami-8", null].map((p, i) => `<div class="lig cm-ami">${p ? portrait({ id: p }, "gris") : '<span class="av libre"></span>'}<span class="c">${UI.trace([22, 40, 30][i])}${pastilles(0)}</span></div>`).join("")}</div>`;
  const lien = (libelle, href, attrs = {}) => UI.bouton({ libelle, genre: "texte", petit: true, href, attrs });
  function amisHtml() {
    const invitation = invitationHtml(), recues = demandesHtml(), rien = !amis().length;
    return `${invitation}${recues ? `<section class="cm-demandes" aria-label="${esc(T("amisAttente", { n: C.donnees().requests_in.length }))}">${recues}</section>` : ""}
      ${rien ? `<section class="cm-accueil"><p class="t-texte">${ecrire(T("fil.phrase"))}</p></section>${autour() ? root.TitanCommune.aDeuxHtml() : amisAVenir()}` : `<section class="cm-vues">${vuesHtml(enAttente() ? 3 : 4)}</section>`}
      <div class="cm-suite">${UI.bouton({ libelle: T("amiPage.chercher"), genre: "second", icone: "search", attrs: { "data-geste": "chercher", "aria-haspopup": "dialog" } })}${lien(T("amiPage.voient"), "/reglages#confidentialite")}</div>`;
  }
  const enAttente = () => Boolean((C.donnees()?.requests_in || []).length || invitationHtml());
  vues.amis = {
    titre: () => T("amis"),
    outils: () => `${UI.bouton({ libelle: T("amiPage.inviter"), genre: enAttente() ? "second" : "principal", petit: true, attrs: { "data-geste": "inviter", "aria-haspopup": "dialog" } })}${UI.boutonIcone({ icone: "more", nom: T("options"), attrs: { "data-geste": "options-amis", "aria-haspopup": "dialog" } })}`,
    html: amisHtml,
    // À côté du Fil, les mêmes amis ne se rangent pas une seconde fois par nombre de jours : la page Amis garde ses vues.
    // Au large, « Amis » est dans la colonne de navigation : quand le Fil montre déjà leurs visages, il ne reste ici qu'à chercher (F39).
    cote: () => {
      const vus = C.ici().vue === "" && (C.semaine?.la() || C.semaine?.aVenir()), chercher = UI.bouton({ libelle: T("amiPage.chercher"), genre: "second", icone: "search", attrs: { "data-geste": "chercher", "aria-haspopup": "dialog" } });
      return vus ? `<section class="cm-vues" aria-label="${esc(T("amiPage.tes"))}">${chercher}</section>`
        : `<section class="cm-vues" aria-labelledby="cm-tes-amis"><h2 class="t-section" id="cm-tes-amis">${ecrire(T("amiPage.tes"))}</h2>${amis().length ? vuesHtml(4) : `<p class="t-secondaire">${ecrire(T("amiPage.vide"))}</p>`}${chercher}</section>`;
    },
    oublier: () => { tableau = "semaine"; },
    ouvrir: (quoi, code) => (quoi === "code" ? chercher(code) : quoi === "inviter" ? inviter() : null),
    lire: (force) => { if (tableau === "classement") lireClassement(force); },
  };
  document.addEventListener("titan:vue", (e) => {
    if (!(e.target instanceof Element) || !e.target.matches("[data-amis-vues]")) return;
    tableau = e.detail.vue === "classement" ? "classement" : "semaine";
    if (tableau === "classement") lireClassement();
    C.dessiner();
  });
  gestes["options-amis"] = () => feuille({ titre: T("options"), html: () => `<div class="cm-liste">${autour()?.optionsHtml() || ""}${UI.rangee({ titre: T("amiPage.voient"), href: "/reglages#confidentialite" })}${UI.rangee({ titre: T("amiPage.bloques"), action: true, attrs: { "data-geste": "bloques", "aria-haspopup": "dialog" } })}${UI.rangee({ titre: T("amiPage.regles"), href: "/regles-communaute" })}</div>${C.signalerRangee("demande", "", T("signalement.demande"))}` });

  gestes.accepter = (b) => { const r = (C.donnees().requests_in || []).find((x) => x.id === b.dataset.id); return r && faire(b, (j) => rpc("titan_social_respond", { p_user: r.id, p_accept: true }, j), { dit: T("amiPage.accepte", { nom: r.name }), social: true }); };
  gestes.refuser = (b) => faire(b, (j) => rpc("titan_social_respond", { p_user: b.dataset.id, p_accept: false }, j), { dit: T("amiPage.refusee") });
  gestes["accepter-invitation"] = async (b) => {
    const nom = C.invitation()?.inviter?.name || T("personne"), jeton = C.jeton();
    const { ok } = await faire(b, (j) => rpc("titan_friend_link_accept_v1", { p_token: jeton }, j).then((r) => { C.invitation({ faite: true }); return r; }), { social: true });
    if (ok) UI.message({ texte: T("invitation.acceptee", { nom }), action: { libelle: T("invitation.jour"), faire: () => C.aller("") } });
  };
  gestes["ignorer-invitation"] = () => { C.invitation({ faite: true }); C.dessiner(); };

  /* ---------- Chercher : le code d'un ami, et les demandes qui attendent ---------- */
  function envoyeesHtml() {
    const liste = C.donnees()?.requests_out || [];
    return liste.length ? `<div class="cm-liste" data-envoyees>${liste.map((r) => `<div class="lig">${portrait(r)}<span class="c"><span class="t-ligne">${ecrire(r.name)}</span><span class="t-secondaire">${ecrire(r.expires_at ? T("amiPage.attenteJour", { jour: new Date(r.expires_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) }) : T("amiPage.attente"))}</span></span>${UI.bouton({ libelle: T("amiPage.annuler"), genre: "second", petit: true, attrs: { "data-geste": "annuler-demande", "data-id": r.id, "aria-label": T("amiPage.annulerDe", { nom: r.name }) } })}</div>`).join("")}</div>` : "";
  }
  function chercher(code = "") {
    return feuille({ titre: T("code.titre"), html: () => `<form class="cm-forme" data-forme="code" novalidate>${UI.champ({ id: "cm-code", libelle: T("code.champ"), valeur: code, gris: T("code.gris"), taille: "texte", clavier: "text", attrs: { name: "code", maxlength: 13, autocapitalize: "characters" } })}<p class="t-secondaire e" role="alert" data-erreur></p>${UI.bouton({ libelle: T("code.demander"), envoi: true })}</form><p class="t-secondaire">${ecrire(T("code.lien"))}</p>${envoyeesHtml()}` });
  }
  gestes.chercher = () => chercher();
  formes.code = async (f, lire) => {
    const code = lire("code").toUpperCase();
    if (!code) { f.querySelector("[data-erreur]").textContent = C.dire("INVALID_FRIEND_CODE"); return f.elements.namedItem("code").focus(); }
    const { ok, valeur } = await faire(f.querySelector("[type=submit]"), (j) => rpc("titan_social_request", { p_code: code }, j), { social: true });
    if (!ok) return;
    C.fermer(f);
    UI.message({ texte: T(valeur?.status === "friends" ? "code.amis" : "code.envoyee") });
  };
  gestes["annuler-demande"] = (b) => faire(b, (j) => rpc("titan_social_remove", { p_user: b.dataset.id }, j), { dit: T("amiPage.annulee") });

  /* ---------- Inviter : un lien, un code, trois touches depuis l'Accueil ---------- */
  const lienCode = () => `${location.origin}/social?ami=${encodeURIComponent(C.donnees()?.me?.friend_code || "")}`;
  function inviterHtml() {
    const moi = C.donnees()?.me || {}, personnel = liensOuverts();
    return `<p class="t-texte">${ecrire(T(personnel ? "inviter.phrase" : "inviter.phraseCode"))}</p>${UI.bouton({ libelle: T("inviter.lien"), icone: "share", attrs: { "data-geste": "envoyer-lien" } })}<p class="t-secondaire e" role="alert" data-erreur></p><div data-lien-pret hidden></div>
      <div class="cm-liste"><div class="lig"><span class="c"><span class="t-secondaire">${ecrire(T("inviter.code"))}</span><span class="t-chiffre-rangee" data-mon-code>${esc(moi.friend_code || "—")}</span>${moi.findable ? "" : `<span class="t-secondaire">${ecrire(T("inviter.introuvable"))}</span>`}</span>${UI.boutonIcone({ icone: "copy", nom: T("inviter.copierCode"), attrs: { "data-geste": "copier-code" } })}</div>${moi.findable ? "" : UI.rangee({ titre: T("inviter.reglage"), href: "/reglages#confidentialite" })}${UI.rangee({ titre: T("inviter.sonCode"), action: true, attrs: { "data-geste": "chercher", "aria-haspopup": "dialog" } })}</div>`;
  }
  const inviter = () => feuille({ titre: T("inviter.titre"), html: inviterHtml, attrs: { "data-inviter": "" } });
  gestes.inviter = () => inviter();
  /** Envoie une adresse par le partage du téléphone, sinon la copie, sinon la montre : elle ne se perd jamais. */
  async function transmettre({ texte, url }, d, dire = (phrase) => UI.message({ texte: phrase })) {
    if (navigator.share) {
      try { await navigator.share({ title: "TITAN", text: texte, url }); dire(T("inviter.envoye")); return true; }
      catch (e) { if (e?.name === "AbortError") { montrerLien(d, url); return false; } }
    }
    try { await navigator.clipboard.writeText(url); dire(T("inviter.lienCopie")); return true; }
    catch { montrerLien(d, url); return false; }
  }
  function montrerLien(d, url) {
    const zone = d?.isConnected ? d.querySelector("[data-lien-pret]") : null;
    if (!zone) return;
    zone.hidden = false;
    zone.innerHTML = `<p class="t-secondaire" id="cm-lien-dit">${ecrire(T("inviter.aCopier"))}</p><div class="cm-lien"><input class="t-texte" readonly value="${esc(url)}" aria-labelledby="cm-lien-dit">${UI.boutonIcone({ icone: "copy", nom: T("liens.copier"), attrs: { "data-geste": "copier-lien" } })}</div>`;
  }
  gestes["envoyer-lien"] = async (b) => {
    const d = b.closest("dialog"), j = C.job();
    if (!liensOuverts()) return transmettre({ texte: T("inviter.texteCode", { code: C.donnees().me?.friend_code || "" }), url: lienCode() }, d);
    const { ok, valeur } = await faire(b, (k) => rpc("titan_friend_link_create_v1", {}, k), { relire: false, social: true });
    if (ok && valeur?.token && C.courant(j)) return transmettre({ texte: T("inviter.texte"), url: `${location.origin}/social?invitation=${valeur.token}` }, d);
    return null;
  };
  gestes["copier-lien"] = async (b) => {
    const champ = b.closest(".cm-lien")?.querySelector("input");
    // La coche remplace l'icône : un message en bas de cette petite feuille cacherait le lien.
    try { await navigator.clipboard.writeText(champ.value); b.innerHTML = UI.icone("check"); b.setAttribute("aria-label", T("inviter.lienCopie")); } catch { champ?.select(); }
  };
  gestes["copier-code"] = async () => {
    const code = C.donnees().me?.friend_code || "";
    try { await navigator.clipboard.writeText(code); UI.message({ texte: T("inviter.copie") }); } catch { UI.message({ texte: T("inviter.copieImpossible", { code }) }); }
  };

  /* ---------- Une personne : ce qu'elle partage, et ce que l'on peut faire ---------- */
  gestes.personne = (b) => ouvrirPersonne(b.dataset.id);
  function ouvrirPersonne(id) {
    if (!ami(id)) return;
    feuille({ titre: ami(id).name, attrs: { "data-personne": id }, html: () => {
      const p = ami(id);
      if (!p) return null;
      const dits = [p.level ? T("amiPage.niveau", { n: p.level }) : "", partage(p.week_days) ? T("personneFeuille.jours", { jours: T("jours", { n: Number(p.week_days) || 0 }) }) : "", p.last_active ? T("personneFeuille.actif", { jour: F().relativeDay(`${p.last_active}T12:00:00`) }) : ""].filter(Boolean);
      const recents = (C.donnees()?.moments || []).filter((m) => !m.mine && m.author?.id === id).slice(0, 2);
      return `<div class="cm-personne">${portrait(p, "grand")}${dits.length ? `<ul class="t-secondaire">${dits.map((x) => `<li>${ecrire(x)}</li>`).join("")}</ul>` : ""}</div>${UI.bouton({ libelle: T("personneFeuille.defier"), icone: "bolt", attrs: { "data-geste": "defier", "data-id": id } })}${root.TitanProfilSportif?.personneHtml?.(id) || ""}
        ${recents.length ? `<div class="cm-liste">${recents.map((m) => UI.rangee({ titre: m.title, detail: m.detail || F().relativeDay(m.created_at) })).join("")}</div>` : ""}
        <div class="cm-liste">${UI.rangee({ titre: T("personneFeuille.retirer"), action: true, chevron: false, attrs: { "data-geste": "retirer", "data-id": id } })}${UI.rangee({ titre: T("personneFeuille.bloquer"), action: true, chevron: false, attrs: { "data-geste": "bloquer", "data-id": id } })}${rangeeCible({ type: "profile", id, nom: p.name }, T("personneFeuille.signaler"), "signaler-personne")}</div>`;
    } });
  }
  gestes.defier = (b) => { C.fermer(b); if (autour()) root.TitanDefisCommuns?.nouveau("jours", b.dataset.id); else vues.defis?.nouveau?.("face", b.dataset.id); };
  gestes.retirer = async (b) => { const p = ami(b.dataset.id); if (p && (await C.confirmer({ titre: T("personneFeuille.retirerTitre", { nom: p.name }), phrase: T("personneFeuille.retirerPhrase"), oui: T("personneFeuille.retirerOui") }, (j) => rpc("titan_social_remove", { p_user: p.id }, j), { dit: T("personneFeuille.retire", { nom: p.name }) })).ok) root.TitanCommune?.gensChanges?.(); };
  gestes.bloquer = async (b) => {
    const p = ami(b.dataset.id) || (b.dataset.nom ? { id: b.dataset.id, name: b.dataset.nom } : null), k = C.job();
    if (!p) return;
    const { ok } = await C.confirmer({ titre: T("personneFeuille.bloquerTitre", { nom: p.name }), phrase: T("personneFeuille.bloquerPhrase"), oui: T("personneFeuille.bloquerOui") }, (j) => rpc("titan_block_user", { p_blocked_id: p.id, p_reason: "blocked_from_community" }, j));
    if (!ok) return;
    root.TitanCommune?.gensChanges?.();
    UI.message({ texte: T("personneFeuille.bloque", { nom: p.name }), action: { libelle: T("personneFeuille.debloquer"), faire: () => C.courant(k) && faire(null, (j) => rpc("titan_unblock_user", { p_blocked_id: p.id }, j), { dit: T("personneFeuille.debloque") }) } });
  };
  /** Les quatre motifs d'un signalement, partout les mêmes. */
  const motifs = () => ["spam", "harassment", "inappropriate", "other"].map((id) => ({ id, libelle: T(`motifs.${id}`) }));
  /* R7 : tout ce qu'une autre personne montre se signale. Un drapeau fermé sur le serveur : « Signaler » mène aux règles, qui disent à qui écrire. */
  const ouvert = (type) => C.drapeau({ message: "guild_report_v1" }[type] || "content_report_v1");
  const nomCible = (c) => (c.type === "profile" ? c.nom : ["outing", "work"].includes(c.type) ? UI.texte(`commune.signalement.${c.type}`) : T(`signalement.${c.type}`));
  const rangeeCible = (c, titre = nomCible(c), geste = "signaler-cible") => (ouvert(c.type) ? UI.rangee({ titre, action: true, attrs: { "data-geste": geste, "data-type": c.type, "data-id": c.id, "data-nom": c.nom || "", "aria-haspopup": "dialog" } }) : UI.rangee({ titre, href: "/regles-communaute" }));
  /** Ce qui se signale à cet endroit, un nom d'écran à la fois : le contenu, puis les personnes. Chaque vue remplit la sienne. */
  C.signalables.demande = () => (C.donnees()?.requests_in || []).map((r) => ({ type: "profile", id: r.id, nom: r.name }));
  gestes.signaler = (b) => {
    const { dans, id } = b.dataset, cibles = () => (C.signalables[dans]?.(id) || []).filter((c) => c.id);
    if (cibles().length) feuille({ titre: T("signalement.titre"), attrs: { "data-signalement": dans }, html: () => {
      const la = cibles(), gens = la.filter((c) => c.type === "profile" && !ami(c.id));
      return la.length ? `<p class="t-secondaire">${ecrire(T("signalement.phrase", { h: root.TitanAccords.SIGNALEMENT_HEURES }))}</p><div class="cm-liste">${la.map((c) => rangeeCible(c)).join("")}</div>${gens.length ? `<div class="cm-liste">${gens.map((c) => UI.rangee({ titre: T("signalement.bloquer", { nom: c.nom }), action: true, chevron: false, attrs: { "data-geste": "bloquer", "data-id": c.id, "data-nom": c.nom } })).join("")}</div>` : ""}` : null;
    } });
  };
  /** Un motif, un seul envoi. Le serveur retrouve l'auteur et copie le texte lui-même. */
  gestes["signaler-cible"] = gestes["signaler-personne"] = async (b) => {
    const { type, id, nom } = b.dataset, j = C.job(), envoi = { p_reason: "", p_details: null };
    const motif = await UI.choisir({ titre: T("personneFeuille.signalerTitre", { nom: nomCible({ type, nom }).replace(/^C(?=e)/, type === "profile" ? "C" : "c") }), options: motifs() });
    if (!motif || !C.courant(j)) return;
    envoi.p_reason = motif;
    faire(null, (k) => (type === "message" ? rpc("titan_guild_message_report_v1", { p_message: id, ...envoi }, k)
      : rpc("titan_content_report_v1", { p_kind: type, p_target_user: type === "profile" ? id : null, p_target_id: type === "profile" ? null : id, ...envoi }, k)), { dit: T("personneFeuille.signale", { h: root.TitanAccords.SIGNALEMENT_HEURES }), relire: false });
  };

  /* ---------- Les comptes bloqués ---------- */
  gestes.bloques = async (b) => {
    const { ok, valeur } = await faire(b, (j) => rpc("titan_blocks_v1", {}, j), { relire: false });
    if (!ok) return;
    const liste = Array.isArray(valeur) ? [...valeur] : [];
    const d = feuille({ titre: T("amiPage.bloques"), html: () => (liste.length ? `<p class="t-secondaire">${ecrire(T("bloques.phrase"))}</p><div class="cm-liste">${liste.map((x) => `<div class="lig"><span class="c"><span class="t-ligne">${ecrire(x.name)}</span><span class="t-secondaire">${ecrire(T("bloques.depuis", { jour: F().relativeDay(x.at) }))}</span></span>${UI.bouton({ libelle: T("personneFeuille.debloquer"), genre: "second", petit: true, attrs: { "data-debloquer": x.id } })}</div>`).join("")}</div>` : `<p class="t-texte">${ecrire(T("bloques.vide"))}</p>`) });
    d?.addEventListener("click", async (e) => {
      const bouton = e.target instanceof Element ? e.target.closest("[data-debloquer]") : null;
      if (!bouton) return;
      const fait = await faire(bouton, (j) => rpc("titan_unblock_user", { p_blocked_id: bouton.dataset.debloquer }, j), { dit: T("personneFeuille.debloque") });
      if (fait.ok) { liste.splice(liste.findIndex((x) => x.id === bouton.dataset.debloquer), 1); C.dessiner(); }
    });
  };

  Object.assign(C, { ami, amis, inviter, chercher, transmettre, motifs, ouvrirPersonne });
})(window);
