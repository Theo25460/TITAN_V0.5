/* TITAN · La Cordée commune (mission N8 ; HUMAN DESIGN III, lot L6) : une page pour le groupe, de deux à dix personnes. Un ouvrage à
   construire, une pierre par jour actif, trois au plus par semaine et par personne. Des jours, jamais des minutes ni des distances.
   Demandé par js/app/communaute.js quand le drapeau « screens.cordee_commune » est ouvert ; tant que le serveur ne connaît pas
   titan_crew_v1, les anciens écrans restent. Les règles sont dans js/core/cordee-commune.js, les textes dans js/textes/commune.js. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, UI = root.TitanUI, K = root.TitanCordeeCommune;
  if (!C || !UI || !K) return;
  const { rpc, faire, gestes, formes, portrait } = C;
  const { esc, ecrire } = UI;
  const T = (cle, v) => UI.texte(`commune.${cle}`, v);
  const F = () => root.TitanFormat, SP = () => root.TitanSports;
  const FLAG = "screens.cordee_commune", IMAGES = "/assets/atlas/ouvrages/";

  /* ---------- Les lectures ---------- */
  const lire = (nom, recevoir, o = {}) => C.lecture({ nom, flag: FLAG, recevoir, ...o });
  const objet = (r) => (r && typeof r === "object" && !Array.isArray(r) ? r : {});
  const lu = lire("titan_crew_v1", objet, { evenement: "titan:commune-updated" });
  /** Le fil, page par page. Une relecture de la première page garde les suivantes déjà ouvertes. */
  let fil = { liste: [], suite: null }, montres = 0;
  const premiere = lire("titan_feed_v1", (r) => {
    const page = Array.isArray(r?.moments) ? r.moments : [], borne = page.at(-1)?.created_at;
    const anciens = r?.next ? fil.liste.filter((m) => m.created_at < borne) : [];
    fil = { liste: [...page, ...anciens], suite: anciens.length ? fil.suite : r?.next || null };
    return fil;
  });
  const ouverte = () => lu.ouverte();
  const vue = () => lu.valeur() || {};
  const cordee = () => vue().crew || null;
  const ouvrage = () => cordee()?.work || null;
  const bati = () => vue().built || [];
  const invitations = () => vue().invites || [];
  /** Une action de la Cordée rend l'état entier : l'écran le montre sans relire. */
  const agir = (b, action, p, { dit = "", social = false } = {}) => faire(b, (j) => rpc("titan_crew_act_v1", { p_action: action, p }, j), { dit, relire: false, social })
    .then(async (r) => { if (r.ok) lu.poser(r.valeur); else if (!r.ferme && navigator.onLine) await lu.demander(true); C.dessiner(); return r; });

  /* ---------- Les mots ---------- */
  const nomDe = (p) => (p?.me ? C.T("toi") : p?.name || T("membre"));
  const visage = (p) => (p?.me ? C.moiMeme() : C.connue(p?.id) || p || {});
  /** « Lina, Noé et toi » */
  const enumerer = (liste) => (liste.length < 2 ? liste[0] || "" : T("et", { debut: liste.slice(0, -1).join(", "), fin: liste.at(-1) }));
  const noms = (gens) => enumerer([...gens.filter((p) => !p.me).map((p) => C.prenom(p.name)), ...(gens.some((p) => p.me) ? [C.T("toi").toLowerCase()] : [])]);
  const jourLong = (iso) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  const mois = (iso) => new Date(iso).toLocaleDateString("fr-FR", { month: "long" });
  const nomOuvrage = (id) => T(`ouvrage.${id}`);
  const sur = (o) => T("sur", { n: o.stones, but: o.goal });
  /** Une personne en pause ne montre aucun compte de jours, même si une réponse plus ancienne en gardait un. */
  const auRefuge = (id) => Boolean(id) && (cordee()?.members || []).some((m) => m.id === id && m.resting);
  /** Sans personne encore : un ouvrage bâti à deux, et ce qu'on fait à deux dès la première semaine. */
  function aDeuxHtml() {
    const x = K.OUVRAGES.find((o) => o.id === "four");
    return `<section class="cm-vues" data-a-deux><div class="cv-carte">${image(`${IMAGES}four-3.webp`)}<span class="cv-sur"><span class="cv-bas"><span class="t-ligne">${ecrire(nomOuvrage(x.id))}</span><span class="t-secondaire">${ecrire(T("duree", { n: x.semaines }))}, ${ecrire(T("pierres", { n: 2 * K.REGLES.objectifSemaine * x.semaines }))}</span></span></span></div><p class="t-texte">${ecrire(T("aDeux"))}</p></section>`;
  }
  const etape = (o) => (o.finishedAt ? 3 : Math.min(2, K.etape(o.stones, o.goal)));
  const source = (o) => `/${K.image(o.work, etape(o))}`;
  const image = (src, classe = "") => `<img${classe ? ` class="${classe}"` : ""} src="${src}" alt="" width="1080" height="720" decoding="async">`;
  const vignette = (src) => `<span class="cm-vignette">${image(src)}</span>`;
  const bouton = (libelle, geste, o = {}) => UI.bouton({ libelle, ...o, attrs: { ...(geste ? { "data-geste": geste } : {}), ...(o.attrs || {}) } });
  const DIALOGUE = { "aria-haspopup": "dialog" };

  /* ---------- Le Fil : une ligne pour l'ouvrage, la prochaine sortie, puis les séances partagées ---------- */
  function ligneHtml() {
    const c = cordee(), o = ouvrage(), i = invitations()[0], page = "/social?vue=equipe";
    if (!lu.lue()) return "";
    const rang = (x) => `<div class="cm-liste cv-ligne" data-ouvrage-ligne>${UI.rangee(x)}</div>`;
    if (c && o) return rang({ visuel: vignette(source(o)), titre: nomOuvrage(o.work), detail: `${sur(o)}, ${c.name}`, href: page });
    if (c) return rang({ visuel: vignette(`${IMAGES}salle-0.webp`), titre: c.big ? c.name : T(c.count < 2 ? "ligne.seul" : "ligne.choisir"), detail: c.big ? C.T("personnes", { n: c.count }) : c.name, href: page });
    if (i) return rang({ visuel: vignette(`${IMAGES}salle-0.webp`), titre: T("invite", { nom: C.prenom(i.from?.name), cordee: i.name }), detail: C.T("personnes", { n: i.count }), href: "/social?vue=clubs" });
    return rang({ visuel: vignette(`${IMAGES}salle-3.webp`), titre: T("ligne.sans"), detail: T("ligne.lien"), action: true, attrs: { "data-geste": "inviter", ...DIALOGUE } });
  }
  function reponseHtml(m, r) {
    const retirer = r.who?.me || m.mine;
    return `<li class="cv-reponse">${portrait(visage(r.who), "petit")}<div><p class="t-secondaire">${ecrire(nomDe(r.who))}, <time datetime="${esc(r.at)}">${ecrire(F().relativeDay(r.at))}</time></p><p class="t-texte">${ecrire(r.text)}</p></div>${r.who?.me ? "" : C.signalerBouton("reponse", r.id, nomDe(r.who))}${retirer && r.who?.me ? UI.boutonIcone({ icone: "close", nom: T("reponse.retirer"), attrs: { "data-geste": "cv-reponse-retirer", "data-moment": m.id, "data-id": r.id } }) : ""}</li>`;
  }
  const texteEncourager = (n, titre) => `<span>${ecrire(n ? T("fil.encourages", { n: F().number(n) }) : T("fil.encourager"))}</span><span class="hors-ecran">, ${esc(titre)}</span>`;
  function partageHtml(m) {
    const auteur = m.mine ? C.moiMeme() : m.author || {}, nom = m.mine ? C.T("toi") : auteur.name || C.T("personne"), n = Number(m.cheers) || 0, titre = String(m.title).replaceAll(" · ", ", ");
    const qui = `${portrait(auteur)}<span class="c"><span class="t-ligne">${ecrire(nom)}</span><time class="t-secondaire" datetime="${esc(m.created_at)}">${ecrire(F().relativeDay(m.created_at))}</time></span>`;
    const ouvre = m.mine ? "cv-sien" : C.connue(auteur.id) ? "personne" : "";
    const tete = ouvre ? `<button type="button" class="cm-qui" data-geste="${ouvre}" data-id="${esc(m.mine ? m.id : auteur.id)}" aria-haspopup="dialog">${qui}</button>` : `<div class="cm-qui">${qui}</div>`;
    const sport = m.sport && SP()?.iconOf ? UI.sport({ icone: SP().iconOf(m.sport), famille: SP().familyOf(m.sport) }) : "", rep = m.replies || [];
    const dernieres = rep.slice(-2), toutes = rep.length > 2 ? bouton(T("reponse.toutes", { n: rep.length }), "cv-repondre", { genre: "texte", petit: true, attrs: { "data-id": m.id, ...DIALOGUE } }) : "";
    const action = (libelle, geste, attrs = {}) => `<button type="button" class="cv-action" data-geste="${geste}" data-id="${esc(m.id)}"${UI.attributs(attrs)}>${libelle}</button>`;
    const actions = [action(`<span>${ecrire(T("fil.repondre"))}</span><span class="hors-ecran">, ${esc(titre)}</span>`, "cv-repondre", DIALOGUE),
      m.mine ? "" : action(texteEncourager(n, titre), "cv-encourager", { "aria-pressed": String(m.cheered === true) }),
      m.mine || !C.connue(auteur.id) ? "" : action(`<span>${ecrire(T("fil.proposer"))}</span><span class="hors-ecran">, ${esc(nom)}</span>`, "cv-proposer", { "data-qui": auteur.id, "data-sport": m.sport || "", ...DIALOGUE })].join("");
    return `<article class="cm-partage" data-partage="${esc(m.id)}" aria-labelledby="partage-${esc(m.id)}"><div class="cm-tete">${tete}${sport}${m.mine ? "" : C.signalerBouton("partage", m.id, nom)}</div><div class="cm-dit"><h2 class="t-section" id="partage-${esc(m.id)}">${ecrire(titre)}</h2>${m.detail ? `<p class="t-texte">${ecrire(String(m.detail).replaceAll(" · ", ", "))}</p>` : ""}${m.mine && n ? `<p class="t-secondaire" data-recus>${ecrire(T("fil.recus", { n }))}</p>` : ""}</div>
      ${toutes}${dernieres.length ? `<ul class="cv-reponses">${dernieres.map((r) => reponseHtml(m, r)).join("")}</ul>` : ""}<div class="cv-actions">${actions}</div></article>`;
  }
  function filHtml(f) {
    const seul = !(C.amis?.() || []).length && !cordee() && !invitations().length && lu.lue();
    // Sans personne encore : inviter, et l'Aventure, qui se joue en entier seul.
    if (seul && premiere.lue() && !fil.liste.length) return f.sansAmi(`${aDeuxHtml()}<div class="cm-liste">${UI.rangee({ visuel: C.icone("compass"), titre: T("aventure"), detail: T("aventureSeul"), href: "/adventure" })}</div>`);
    const haut = `<div class="cv-haut">${ligneHtml()}${root.TitanSorties?.prochaineHtml?.() || ""}${root.TitanSorties?.propositionsHtml?.() || ""}</div>`;
    if (!premiere.lue()) return `${f.semaine}${haut}${premiere.panne() ? C.enPanne(C.T("etats.erreur"), "fil") : UI.squelette({ nombre: 3 })}`;
    if (!fil.liste.length) return `${f.semaine}${haut}${f.vide()}`;
    return `${f.semaine}${haut}<section class="cm-fil" aria-label="${esc(C.T("fil.nom"))}">${fil.liste.slice(0, visibles()).map(partageHtml).join("")}</section>${fil.suite || fil.liste.length > visibles() ? bouton(C.T("fil.precedents"), "cv-precedents", { genre: "second" }) : ""}`;
  }
  /** Sur un téléphone, une sortie ou une proposition au-dessus prend la place d'un partage, et la semaine des amis (F11) celle d'un autre. */
  const visibles = () => Math.max(montres, C.grand.matches ? 5 : 3 - (root.TitanSorties?.prochaineHtml?.() || root.TitanSorties?.propositionsHtml?.() ? 1 : 0) - (C.semaine?.la() ? 1 : 0));
  const moment = (id) => fil.liste.find((m) => m.id === id) || null;
  const signales = (id) => fil.liste.flatMap((m) => (m.replies || []).map((r) => ({ m, r }))).find((x) => x.r.id === id);
  C.signalables.reponse = (id) => { const x = signales(id); return x && !x.r.who?.me ? [{ type: "reply", id }, { type: "profile", id: x.r.who.id, nom: x.r.who.name }] : []; };
  const partageDe = C.signalables.partage;
  C.signalables.partage = (id) => { const m = ouverte() ? moment(id) : null; return m && !m.mine ? [{ type: "moment", id }, { type: "profile", id: m.author?.id, nom: m.author?.name }] : partageDe(id); };
  /** « Voir les précédents » : ce qui est déjà lu, puis la page suivante du serveur. */
  gestes["cv-precedents"] = async (b) => {
    const avant = visibles(), montrer = () => {
      montres = avant + 10;
      C.dessiner();
      const premier = fil.liste[avant];
      if (premier) document.querySelector(`[data-partage="${CSS.escape(premier.id)}"] button`)?.focus({ preventScroll: true });
    };
    if (fil.liste.length > avant || !fil.suite) return montrer();
    const { ok, valeur } = await faire(b, (j) => rpc("titan_feed_v1", { p_before: fil.suite }, j), { relire: false });
    if (!ok) return;
    const deja = new Set(fil.liste.map((m) => m.id)), neufs = (valeur?.moments || []).filter((m) => !deja.has(m.id));
    fil = { liste: [...fil.liste, ...neufs], suite: valeur?.next || null };
    montrer();
  };
  gestes["cv-encourager"] = async (b) => {
    const { ok, valeur } = await faire(b, (j) => rpc("titan_moment_cheer", { p_id: b.dataset.id }, j), { relire: false, muet: true, social: true }), m = moment(b.dataset.id);
    if (ok && m) { m.cheered = valeur?.cheered === true; m.cheers = Number(valeur?.count) || 0; C.dessiner(); }
  };
  /** Son propre partage : ce qu'il montre, et l'effacer. */
  gestes["cv-sien"] = (b) => {
    const id = b.dataset.id;
    C.feuille({ titre: C.T("fil.sien"), html: () => { const m = moment(id); return m ? `<p class="t-ligne">${ecrire(m.title)}</p>${m.detail ? `<p class="t-secondaire">${ecrire(m.detail)}</p>` : ""}` : null; },
      pied: () => bouton(C.T("fil.supprimer"), "cv-supprimer", { genre: "danger", attrs: { "data-id": id } }) });
  };
  gestes["cv-supprimer"] = async (b) => {
    const m = moment(b.dataset.id);
    if (!m) return;
    const { ok } = await C.confirmer({ titre: C.T("fil.supprimerTitre", { titre: m.title }), phrase: C.T("fil.supprimerPhrase"), oui: C.T("fil.supprimerOui") }, (j) => rpc("titan_moment_delete", { p_id: m.id }, j), { dit: C.T("fil.supprime"), relire: false });
    if (ok) { fil.liste = fil.liste.filter((x) => x.id !== m.id); C.redessinerFeuilles(); C.dessiner(); }
  };
  /** Les réponses d'un partage, et de quoi répondre. */
  gestes["cv-repondre"] = (b) => {
    const id = b.dataset.id;
    C.feuille({ titre: T("reponse.titre"), attrs: { "data-reponses": id }, html: () => {
      const m = moment(id);
      if (!m) return null;
      const rep = m.replies || [];
      return `<p class="t-secondaire">${ecrire(`${m.mine ? C.T("toi") : m.author?.name}, ${String(m.title).replaceAll(" · ", ", ")}`)}</p>${rep.length ? `<ul class="cv-reponses">${rep.map((r) => reponseHtml(m, r)).join("")}</ul>` : ""}<form class="cm-forme" data-forme="cv-reponse" novalidate><label class="t-secondaire" for="cv-reponse">${ecrire(T("reponse.champ"))}</label><textarea class="cm-texte t-texte" id="cv-reponse" name="texte" rows="3" maxlength="${K.REGLES.reponseMax}" data-id="${esc(id)}"></textarea>${C.REFUS}${UI.bouton({ libelle: C.T("envoyer"), envoi: true })}</form><p class="t-secondaire">${ecrire(T("reponse.voient"))}</p>`;
    } });
  };
  const poserReponses = (id, liste) => { const m = moment(id); if (m && Array.isArray(liste)) m.replies = liste; C.redessinerFeuilles(); C.dessiner(); };
  formes["cv-reponse"] = async (f, lireChamp) => {
    const champ = f.elements.namedItem("texte"), id = champ.dataset.id;
    if (!lireChamp("texte")) return champ.focus();
    const { ok, valeur } = await faire(f.querySelector("[type=submit]"), (j) => rpc("titan_reply_v1", { p_moment: id, p_body: lireChamp("texte"), p_delete: null }, j), { relire: false, social: true, dit: T("reponse.envoyee") });
    if (ok) { C.fermer(f); poserReponses(id, valeur); }
  };
  gestes["cv-reponse-retirer"] = async (b) => {
    const { ok, valeur } = await faire(b, (j) => rpc("titan_reply_v1", { p_moment: b.dataset.moment, p_body: null, p_delete: b.dataset.id }, j), { relire: false, dit: T("reponse.retiree") });
    if (ok) poserReponses(b.dataset.moment, valeur);
  };

  /* ---------- Dans Clubs : la Cordée, à la place de « Ton équipe » ---------- */
  const barre = (o) => UI.barre({ valeur: o.stones, max: o.goal, nom: T("barre"), ton: "espace" });
  const invitationsHtml = () => invitations().map((i, n) => `<div class="cm-demande" data-cordee-invite="${esc(i.crew)}"><div class="lig">${portrait(visage(i.from))}<span class="c"><span class="t-ligne">${ecrire(T("invite", { nom: C.prenom(i.from?.name), cordee: i.name }))}</span><span class="t-secondaire">${ecrire(C.T("personnes", { n: i.count }))}</span></span></div><div class="duo">${bouton(T("rejoindre"), "cv-invite", { genre: n || cordee() ? "second" : "principal", petit: true, attrs: { "data-crew": i.crew, "data-oui": "true" } })}${bouton(C.T("amiPage.refuser"), "cv-invite", { genre: "second", petit: true, attrs: { "data-crew": i.crew, "data-oui": "false" } })}</div></div>`).join("");
  function blocHtml() {
    const c = cordee(), o = ouvrage(), recues = invitationsHtml();
    if (!lu.lue()) return `<section class="cm-vues">${lu.panne() ? C.enPanne(T("erreur"), "commune") : UI.squelette({ nombre: 2 })}</section>`;
    const demandes = recues ? `<div class="cm-demandes">${recues}</div>` : "";
    if (!c) {
      const duo = vue().duo ? bouton(T("duo", { nom: C.prenom(vue().duo.name) }), "cv-former", { genre: recues ? "second" : "principal", attrs: { "data-avec": vue().duo.id, ...DIALOGUE } }) : "";
      return `<section class="cm-vues" aria-labelledby="cv-cordee" data-ancre="guilde"><h2 class="t-section" id="cv-cordee">${ecrire(T("nom"))}</h2>${demandes || `<div class="cv-carte">${image(`${IMAGES}salle-3.webp`)}</div><p class="t-texte">${ecrire(T("sansPhrase"))}</p>`}${duo}<div class="cm-boutons">${bouton(T("former"), "cv-former", { genre: recues || duo ? "second" : "principal", attrs: DIALOGUE })}${bouton(T("code"), "cv-code", { genre: "second", attrs: DIALOGUE })}</div></section>`;
    }
    const src = o ? source(o) : bati()[0] ? `${IMAGES}${bati()[0].work}-3.webp` : `${IMAGES}salle-0.webp`;
    return `<section class="cm-vues" aria-labelledby="cv-cordee" data-ancre="guilde">${demandes}<a class="cv-carte lien" href="/social?vue=equipe" data-cordee-lien>${image(src)}<span class="cv-sur"><span class="cm-ligne-tete"><span class="t-section" id="cv-cordee" role="heading" aria-level="2">${ecrire(c.name)}</span><span class="t-secondaire">${ecrire(C.T("personnes", { n: c.count }))}</span></span><span class="cv-bas"><span class="cm-ligne-tete"><span class="t-ligne">${ecrire(o ? nomOuvrage(o.work) : T(c.big ? "discussion" : c.count < 2 ? "ligne.seul" : "ligne.choisir"))}</span>${o ? `<span class="t-ligne">${ecrire(sur(o))}</span>` : ""}</span>${o ? barre(o) : ""}</span></span></a></section>`;
  }
  gestes["cv-invite"] = async (b) => {
    const oui = b.dataset.oui === "true", { ok } = await agir(b, "answer", { crew: b.dataset.crew, yes: oui }, { dit: T(oui ? "bienvenue" : "refusee"), social: oui });
    if (ok && oui) C.aller("equipe");
  };

  /* ---------- La page du groupe ---------- */
  const DEUX_CHIFFRES = (d) => (d || []).filter(Boolean).length;
  function membreHtml(m) {
    const n = m.days ? DEUX_CHIFFRES(m.days) : 0, nom = nomDe(m);
    // Une personne en pause se lit « au refuge » : ni point vide, ni jour manquant.
    const dit = m.days ? C.T("jours", { n }) : m.resting ? T("auRefuge") : "";
    const points = m.days ? `<span class="cv-points" aria-hidden="true">${m.days.map((x) => `<i${x ? ' class="on"' : ""}></i>`).join("")}</span>` : "";
    const dedans = `<span class="t-ligne cv-nom">${ecrire(nom)}</span>${points}<span class="t-secondaire">${ecrire(dit)}</span>`;
    return `<li>${m.me || !m.id ? `<div class="cv-membre${m.me ? " moi" : ""}">${dedans}</div>` : `<button type="button" class="cv-membre" data-geste="cv-membre" data-id="${esc(m.id)}" aria-haspopup="dialog">${dedans}</button>`}</li>`;
  }
  const rythme = (o) => {
    const jours = Math.round((Date.now() - Date.parse(`${o.startsOn}T00:00:00`)) / 86400000), n = K.semainesRestantes({ reste: o.goal - o.stones, posees: o.stones, jours });
    return n ? T("rythme", { n }) : "";
  };
  /** Ma pause se lit et se termine aussi entre deux ouvrages. */
  const maPause = () => cordee()?.pausedUntil || ouvrage()?.mine?.pausedUntil || null;
  function monEtat() {
    if (maPause()) return `<div class="cm-panne" data-ma-pause><p class="t-texte">${ecrire(T("pause.jusquau", { jour: jourLong(`${maPause()}T12:00:00`) }))}</p>${bouton(T("pause.finir"), "cv-pause-finir", { genre: "second", petit: true })}</div>`;
    return "";
  }
  function ouvrageHtml(c, o) {
    if (o) return `<section class="cv-ouvrage" data-ouvrage="${esc(o.work)}"><div class="cm-ligne-tete"><h2 class="t-section">${ecrire(nomOuvrage(o.work))}</h2><p class="t-section">${ecrire(sur(o))}</p></div>${barre(o)}<p class="t-secondaire">${ecrire([T("regles.pierre"), rythme(o)].filter(Boolean).join(" "))}</p>${o.inscription ? `<p class="t-texte cv-inscription">${ecrire(T("cite", { texte: o.inscription }))}</p>` : ""}${monEtat()}</section>`;
    if (c.big) return `<section class="cm-vues"><p class="t-texte">${ecrire(T("refus.CREW_TOO_BIG"))}</p></section>`;
    if (c.count < 2) return `<section class="cm-vues"><h2 class="t-section">${ecrire(T("ligne.seul"))}</h2><p class="t-texte">${ecrire(T("seulPhrase"))}</p>${bouton(C.T("amiPage.inviter"), "cv-inviter", { attrs: DIALOGUE })}</section>`;
    return `${monEtat()}<section class="cm-vues" aria-labelledby="cv-choisir"><h2 class="t-section" id="cv-choisir">${ecrire(T("choisirTitre"))}</h2><p class="t-texte">${ecrire(T("regles.pierre"))}</p><ul class="cv-choix">${K.OUVRAGES.map((x) => `<li><button type="button" class="cv-carte" data-geste="cv-commencer" data-id="${x.id}" aria-haspopup="dialog">${image(`${IMAGES}${x.id}-3.webp`)}<span class="cv-sur"><span class="cv-bas"><span class="t-ligne">${ecrire(nomOuvrage(x.id))}</span><span class="t-secondaire">${ecrire(T("duree", { n: x.semaines }))}, ${ecrire(T("pierres", { n: Math.max(K.REGLES.objectifMin, c.count * K.REGLES.objectifSemaine * x.semaines) }))}</span></span></span></button></li>`).join("")}</ul></section>`;
  }
  function pageHtml({ id }) {
    const c = cordee(), o = ouvrage();
    if (!lu.lue()) return lu.panne() ? C.enPanne(T("erreur"), "commune") : UI.squelette({ nombre: 5 });
    if (!c) return UI.vide({ phrase: T("sansPhrase"), bouton: { libelle: T("nom"), genre: "second", href: "/social?vue=clubs" } });
    if (id === "discussion") return discussionHtml(c);
    const dernier = (c.messages || []).at(-1), chronique = bati().length || (root.TitanCordeeView?.finies?.() || []).length;
    const gens = c.members || [];
    const rangs = [
      root.TitanCairnVue?.rangHtml?.() || "",
      UI.rangee({ visuel: dernier ? portrait(visage(dernier.who)) : C.icone("send"), titre: dernier ? nomDe(dernier.who) : T("discussion"), detail: dernier ? C.debut(dernier.text) : C.T("equipe.aucun"), href: "/social?vue=equipe&id=discussion", attrs: { "data-dernier": true } }),
      chronique ? UI.rangee({ visuel: C.icone("trophy"), titre: T("chronique.titre"), detail: bati().length ? T("chronique.batis", { n: bati().length }) : "", action: true, attrs: { "data-geste": "cv-chronique", ...DIALOGUE } }) : "",
    ].join("");
    return `<div class="cv-page" data-cordee-commune="${esc(c.id)}">${o || bati().length ? `<div class="cv-vue">${image(o ? source(o) : `${IMAGES}${bati()[0].work}-3.webp`)}</div>` : ""}
      <p class="t-texte cv-depuis">${ecrire(T("depuis", { personnes: C.T("personnes", { n: c.count }), mois: mois(c.since) }))}</p>
      ${ouvrageHtml(c, o)}
      ${c.big ? "" : `<section aria-label="${esc(T("semaine"))}"><ul class="cv-membres">${gens.map(membreHtml).join("")}</ul></section>`}
      ${o || c.count < K.REGLES.membresMax ? `<div class="cm-boutons">${o ? bouton(T("role.titre"), "cv-role", { genre: "second", attrs: DIALOGUE }) : ""}${c.count > 1 && c.count < K.REGLES.membresMax ? bouton(C.T("amiPage.inviter"), "cv-inviter", { genre: "second", attrs: DIALOGUE }) : ""}</div>` : ""}
      ${root.TitanSorties?.prochaineHtml?.({ proposer: true }) || ""}
      <div class="cm-liste">${rangs}</div></div>`;
  }
  gestes["cv-membre"] = (b) => {
    const id = b.dataset.id, trouver = () => (cordee()?.members || []).find((m) => m.id === id);
    if (!trouver()) return;
    C.feuille({ titre: trouver().name, attrs: { "data-cordee-membre": id }, html: () => {
      const m = trouver(), ami = C.connue(id);
      if (!m) return null;
      return `<div class="cm-personne">${portrait(visage(m), "grand")}<p class="t-texte">${ecrire(m.days ? C.T("personneFeuille.jours", { jours: C.T("jours", { n: DEUX_CHIFFRES(m.days) }) }) : m.resting ? T("auRefuge") : "")}</p></div>${ami ? bouton(T("fil.proposer"), "cv-proposer", { attrs: { "data-qui": id, ...DIALOGUE } }) : ""}<div class="cm-liste">${ami ? UI.rangee({ titre: T("saPage"), action: true, attrs: { "data-geste": "personne", "data-id": id, ...DIALOGUE } }) : ""}${cordee().owner ? UI.rangee({ titre: T("retirer"), action: true, chevron: false, attrs: { "data-geste": "cv-retirer", "data-id": id } }) : ""}</div>${C.signalerRangee("membre", id)}`;
    } });
  };
  C.signalables.membre = (id) => (cordee()?.members || []).filter((m) => m.id === id && !m.me).map((m) => ({ type: "profile", id: m.id, nom: m.name }));
  gestes["cv-retirer"] = async (b) => {
    const m = (cordee()?.members || []).find((x) => x.id === b.dataset.id);
    if (!m || (await UI.demander({ danger: true, titre: T("retirerTitre", { nom: m.name }), phrase: T("retirerPhrase"), oui: C.T("personneFeuille.retirerOui") })) !== true) return;
    const { ok } = await agir(null, "remove", { user: m.id }, { dit: T("retiree", { nom: m.name }) });
    if (ok) C.redessinerFeuilles();
  };

  /* ---------- Commencer un ouvrage ---------- */
  gestes["cv-commencer"] = (b) => {
    const x = K.OUVRAGES.find((o) => o.id === b.dataset.id), n = Math.max(K.REGLES.objectifMin, cordee().count * K.REGLES.objectifSemaine * x.semaines);
    C.feuille({ titre: nomOuvrage(x.id), attrs: { "data-commencer": x.id }, html: () => (cordee() && !ouvrage() ? `<div class="cv-carte">${image(`${IMAGES}${x.id}-3.webp`)}</div><p class="t-texte">${ecrire(T("commencerPhrase", { duree: T("duree", { n: x.semaines }), pierres: T("pierres", { n }) }))}</p><ul class="cm-lignes t-secondaire">${["pierre", "baisse", "noms"].map((k) => `<li>${ecrire(T(`regles.${k}`))}</li>`).join("")}</ul>` : null),
      pied: () => `${C.REFUS}${bouton(T("commencer"), "cv-commencer-oui", { attrs: { "data-id": x.id } })}` });
  };
  gestes["cv-commencer-oui"] = async (b) => { const { ok } = await agir(b, "start", { work: b.dataset.id }, { dit: T("commence") }); if (ok) C.fermer(b); };

  /* ---------- Ta place : l'inscription, le décor, le feu, une pause ---------- */
  gestes["cv-role"] = () => C.feuille({ titre: T("role.titre"), attrs: { "data-role": "" }, html: () => {
    const o = ouvrage();
    if (!o) return null;
    return `<p class="t-texte">${ecrire(T("role.phrase"))}</p><div class="cm-liste">${UI.rangee({ titre: T("role.inscription"), detail: o.inscription ? T("cite", { texte: o.inscription }) : T("role.inscriptionDetail"), action: true, attrs: { "data-geste": "cv-inscription", ...DIALOGUE } })}${UI.rangee({ titre: T("role.decor"), detail: o.decor ? T(`decor.${o.decor}`) : T("role.decorDetail"), action: true, attrs: { "data-geste": "cv-decor", ...DIALOGUE } })}${UI.rangee({ titre: T("role.feu"), detail: T(o.fire ? "role.feuAllume" : "role.feuDetail"), action: true, chevron: false, attrs: { "data-geste": "cv-feu" } })}</div>
      <section class="cm-groupe"><h3 class="t-ligne">${ecrire(T("pause.titre"))}</h3><p class="t-secondaire">${ecrire(T("pause.phrase"))}</p>${maPause() ? monEtat() : `<div class="puces" role="group" aria-label="${esc(T("pause.titre"))}">${[1, 2, 3, 4].map((n) => UI.filtre({ libelle: T("duree", { n }), attrs: { "data-geste": "cv-pause", "data-n": n } })).join("")}</div>`}</section>`;
  } });
  gestes["cv-pause"] = (b) => agir(b, "pause", { weeks: Number(b.dataset.n) }, { dit: T("pause.posee") }).then(() => C.redessinerFeuilles());
  gestes["cv-pause-finir"] = (b) => agir(b, "pause", { weeks: 0 }, { dit: T("pause.finie") }).then(() => C.redessinerFeuilles());
  gestes["cv-feu"] = (b) => agir(b, "feu", {}, { dit: T("role.feuFait") }).then(() => C.redessinerFeuilles());
  gestes["cv-inscription"] = () => C.feuille({ titre: T("role.inscription"), html: () => (ouvrage() ? `<form class="cm-forme" data-forme="cv-inscription" novalidate>${UI.champ({ id: "cv-inscription", libelle: T("role.inscriptionChamp"), valeur: ouvrage().inscription || "", taille: "texte", clavier: "text", attrs: { name: "texte", maxlength: K.REGLES.inscriptionMax } })}${C.REFUS}${UI.bouton({ libelle: T("role.graver"), envoi: true })}</form><p class="t-secondaire">${ecrire(T("role.inscriptionVoient"))}</p>` : null) });
  formes["cv-inscription"] = async (f, lireChamp) => {
    if (!lireChamp("texte")) return f.elements.namedItem("texte").focus();
    const { ok } = await agir(f.querySelector("[type=submit]"), "inscription", { text: lireChamp("texte") }, { dit: T("role.gravee"), social: true });
    if (ok) C.fermer(f);
  };
  gestes["cv-decor"] = async () => {
    const o = ouvrage(), j = C.job();
    if (!o) return;
    const choix = await UI.choisir({ titre: T("role.decor"), actif: o.decor || "", options: K.DECORS.map((d) => ({ id: d, libelle: T(`decor.${d}`) })) });
    if (choix && C.courant(j)) agir(null, "decor", { decor: choix }, { dit: T("role.decorFait") }).then(() => C.redessinerFeuilles());
  };

  /* ---------- Former, rejoindre, inviter ---------- */
  const formulaire = (forme, champ, oui, phrase) => `<form class="cm-forme" data-forme="${forme}" novalidate><p class="t-texte">${ecrire(phrase)}</p>${UI.champ(champ)}${C.REFUS}${UI.bouton({ libelle: oui, envoi: true })}</form><p class="t-secondaire">${ecrire(T("voient"))}</p>`;
  let avec = "";
  gestes["cv-former"] = (b) => { avec = b.dataset.avec || ""; C.feuille({ titre: T("former"), html: () => (cordee() ? null : formulaire("cv-former", { id: "cv-nom", libelle: T("nomChamp"), taille: "texte", clavier: "text", attrs: { name: "nom", maxlength: 28 } }, T("former"), T("formerPhrase"))) }); };
  const parCode = (code = "") => C.feuille({ titre: T("code"), html: () => (cordee() ? null : formulaire("cv-code", { id: "cv-code", libelle: T("codeChamp"), valeur: code, gris: "G-AB12", taille: "texte", clavier: "text", attrs: { name: "code", maxlength: 16, autocapitalize: "characters" } }, T("rejoindre"), T("codePhrase"))) });
  gestes["cv-code"] = () => parCode();
  const entrer = (b, action, dit) => faire(b, (j) => action(j), { dit, social: true }).then(async (r) => { if (r.ok) { C.fermer(b); await lu.demander(true); C.aller("equipe"); } return r; });
  formes["cv-former"] = async (f, lireChamp) => {
    if (lireChamp("nom").length < 2) { f.querySelector("[data-erreur]").textContent = UI.texte("commune.refus.CREW_NAME"); return f.elements.namedItem("nom").focus(); }
    const invite = avec, { ok } = await entrer(f.querySelector("[type=submit]"), (j) => rpc("titan_create_guild", { p_name: lireChamp("nom"), p_motto: "" }, j), T("formee"));
    if (ok && invite) await agir(null, "invite", { user: invite }, { dit: T("inviteEnvoyee") });
    else if (ok) inviter();
  };
  formes["cv-code"] = (f, lireChamp) => (lireChamp("code") ? entrer(f.querySelector("[type=submit]"), (j) => rpc("titan_join_guild", { p_code: lireChamp("code").toUpperCase() }, j), T("bienvenue")) : f.elements.namedItem("code").focus());
  const inviter = () => C.feuille({ titre: T("inviterTitre"), attrs: { "data-cordee-inviter": "" }, html: () => {
    const c = cordee();
    if (!c) return null;
    const dedans = new Set((c.members || []).map((m) => m.id)), attendent = new Set((c.invited || []).map((m) => m.id)), libres = C.amis().filter((f) => !dedans.has(f.id));
    const rang = (f) => `<div class="lig">${portrait(f)}<span class="c"><span class="t-ligne">${ecrire(f.name)}</span></span>${attendent.has(f.id) ? `<span class="t-secondaire">${ecrire(T("attend"))}</span>` : bouton(C.T("amiPage.inviter"), "cv-inviter-ami", { genre: "second", petit: true, attrs: { "data-id": f.id, "aria-label": `${C.T("amiPage.inviter")}, ${f.name}` } })}</div>`;
    return `${libres.length ? `<div class="cm-liste">${libres.map(rang).join("")}</div>` : ""}${bouton(C.T("inviter.lien"), "cv-lien", { icone: "share", genre: libres.length ? "second" : "principal" })}<div data-lien-pret hidden></div><p class="t-secondaire">${ecrire(T("inviterPhrase", { code: c.code || "" }))}</p>`;
  } });
  gestes["cv-inviter"] = () => inviter();
  gestes["cv-inviter-ami"] = (b) => agir(b, "invite", { user: b.dataset.id }, { dit: T("inviteEnvoyee"), social: true }).then(() => C.redessinerFeuilles());
  gestes["cv-lien"] = (b) => C.transmettre({ texte: T("lienTexte", { nom: cordee()?.name || "" }), url: `${location.origin}/social?guilde=${encodeURIComponent(cordee()?.code || "")}` }, b.closest("dialog"));

  /* ---------- Les réglages du groupe ---------- */
  gestes["cv-reglages"] = () => C.feuille({ titre: T("reglages"), attrs: { "data-cordee-reglages": "" }, html: () => {
    const c = cordee(), o = ouvrage();
    if (!c) return null;
    return `<div class="cm-liste"><div class="lig"><span class="c"><span class="t-secondaire">${ecrire(T("codeDe"))}</span><span class="t-chiffre-rangee" data-cordee-code>${esc(c.code || "—")}</span></span>${UI.boutonIcone({ icone: "copy", nom: C.T("equipe.copierCode"), attrs: { "data-geste": "cv-copier" } })}${UI.boutonIcone({ icone: "share", nom: C.T("inviter.lien"), attrs: { "data-geste": "cv-lien" } })}</div></div><div data-lien-pret hidden></div>
      ${c.owner ? `<form class="cm-forme" data-forme="cv-renommer" novalidate>${UI.champ({ id: "cv-renommer", libelle: T("nomChamp"), valeur: c.name, taille: "texte", clavier: "text", attrs: { name: "nom", maxlength: 28 } })}${C.REFUS}${UI.bouton({ libelle: C.T("equipe.enregistrer"), genre: "second", envoi: true })}</form>` : ""}
      <ul class="cm-lignes t-secondaire"><li>${ecrire(C.T("equipe.conservation"))}</li><li>${ecrire(T("voient"))}</li></ul><div class="cm-liste">${c.owner && o ? UI.rangee({ titre: T("arreter"), action: true, chevron: false, attrs: { "data-geste": "cv-arreter" } }) : ""}${UI.rangee({ titre: T("quitter"), action: true, chevron: false, attrs: { "data-geste": "cv-quitter" } })}</div>${C.signalerRangee("commune", c.id)}`;
  } });
  C.signalables.commune = () => { const c = cordee(); return c ? [...(c.owner ? [] : [{ type: "guild", id: c.id }]), ...(ouvrage()?.inscription && !ouvrage().inscribedByMe ? [{ type: "work", id: ouvrage().id }] : []), ...(c.members || []).filter((m) => !m.me && m.id).map((m) => ({ type: "profile", id: m.id, nom: m.name }))] : []; };
  gestes["cv-copier"] = async () => { const code = cordee()?.code || ""; try { await navigator.clipboard.writeText(code); UI.message({ texte: C.T("equipe.codeCopie") }); } catch { UI.message({ texte: C.T("inviter.copieImpossible", { code }) }); } };
  formes["cv-renommer"] = (f, lireChamp) => agir(f.querySelector("[type=submit]"), "rename", { name: lireChamp("nom") }, { dit: T("renommee") }).then(() => C.redessinerFeuilles());
  gestes["cv-arreter"] = async () => { if ((await UI.demander({ danger: true, titre: T("arreterTitre"), phrase: T("arreterPhrase"), oui: T("arreter") })) === true) { await agir(null, "close", {}, { dit: T("arrete") }); C.redessinerFeuilles(); } };
  gestes["cv-quitter"] = async () => {
    const { ok } = await C.confirmer({ titre: T("quitterTitre", { nom: cordee()?.name || "" }), phrase: T("quitterPhrase"), oui: C.T("equipe.quitterOui") }, (j) => rpc("titan_leave_guild", {}, j).then((r) => { lu.oublier(); return r; }), { dit: T("quittee") });
    if (ok) { await lu.demander(true); if (C.ici().vue === "equipe") C.aller("clubs", "", { remplacer: true }); C.dessiner(); }
  };

  /* ---------- La chronique : ce qui a été bâti, puis les anciennes routes ---------- */
  function batiHtml(o) {
    const gens = o.names || [], autres = Number(o.others) || 0;
    return `<article class="cv-bati" data-bati="${esc(o.id)}"><div class="cv-carte">${image(`${IMAGES}${o.work}-3${o.decor ? `-${o.decor}` : ""}.webp`)}</div><h3 class="t-ligne">${ecrire(nomOuvrage(o.work))}</h3>${o.inscription ? `<p class="t-texte">${ecrire(T("cite", { texte: o.inscription }))}</p>` : ""}<p class="t-secondaire">${ecrire(T("chronique.par", { noms: [noms(gens), autres ? T("chronique.autres", { n: autres }) : ""].filter(Boolean).join(", "), jour: jourLong(o.finishedAt) }))}</p></article>`;
  }
  gestes["cv-chronique"] = () => C.feuille({ titre: T("chronique.titre"), attrs: { "data-chronique": "" }, html: () => {
    const routes = root.TitanCordeeView?.finies?.() || [];
    return `${bati().map(batiHtml).join("")}${routes.length ? `<section class="cm-groupe"><h3 class="t-ligne">${ecrire(T("chronique.routes"))}</h3><div class="cm-liste">${routes.map((x) => x.html).join("")}</div></section>` : ""}`;
  } });

  /* ---------- La discussion ---------- */
  let brouillon = "";
  C.signalables.mot = (id) => (cordee()?.messages || []).filter((m) => String(m.id) === id && !m.who?.me).flatMap((m) => [{ type: "message", id }, { type: "profile", id: m.who?.id, nom: m.who?.name }]);
  function discussionHtml(c) {
    let jour = "";
    const liste = c.messages || [], lignes = liste.map((m, i) => {
      const ceJour = F().relativeDay(m.at), suite = i > 0 && liste[i - 1].who?.id === m.who?.id && ceJour === jour, titre = ceJour === jour ? "" : `<li class="cm-jour t-secondaire">${ecrire(ceJour.replace(/^./, (l) => l.toUpperCase()))}</li>`, moi = m.who?.me === true;
      jour = ceJour;
      return `${titre}<li class="cm-message${moi ? " moi" : ""}${suite ? " suite" : ""}">${moi || suite ? "" : portrait(visage(m.who), "petit")}<div>${suite ? "" : `<p class="t-secondaire">${ecrire(nomDe(m.who))}, <time datetime="${esc(m.at)}">${ecrire(F().time(m.at).replace(/^0/, ""))}</time></p>`}<p class="t-texte cm-bulle">${ecrire(m.text)}</p></div>${moi || !m.who?.id ? "" : C.signalerBouton("mot", m.id, m.who.name)}</li>`;
    }).join("");
    return `<div class="cm-discussion" role="log" aria-label="${esc(T("discussion"))}">${lignes ? `<ol>${lignes}</ol>` : `<p class="t-texte">${ecrire(C.T("equipe.aucun"))}</p>`}</div><form class="cm-ecrire" data-forme="cv-message" novalidate><label class="hors-ecran" for="cv-message">${ecrire(C.T("equipe.message"))}</label><input id="cv-message" class="t-texte" name="contenu" maxlength="280" autocomplete="off" enterkeyhint="send" placeholder="${esc(C.T("equipe.message"))}" value="${esc(brouillon)}">${UI.boutonIcone({ icone: "send", nom: C.T("equipe.envoyerMessage"), attrs: { "data-envoyer": true } }).replace('type="button"', 'type="submit"')}</form>`;
  }
  document.addEventListener("input", (e) => { if (e.target.id === "cv-message") brouillon = e.target.value; });
  const enBas = () => { if (document.querySelector(".cm-discussion")) root.scrollTo(0, document.documentElement.scrollHeight); };
  formes["cv-message"] = async (f, lireChamp) => {
    const texte = lireChamp("contenu"), champ = f.elements.namedItem("contenu");
    if (!texte) return champ.focus();
    const { ok } = await faire(f.querySelector("[type=submit]"), (j) => rpc("titan_send_guild_message", { p_content: texte }, j).then(() => { brouillon = ""; champ.value = ""; return lu.demander(true); }), { relire: false, social: true });
    C.dessiner();
    document.getElementById("cv-message")?.focus({ preventScroll: true });
    if (ok) enBas();
  };

  /* ---------- Ce que la page demande ---------- */
  const lireTout = (force) => Promise.all([lu.demander(force), root.TitanSorties?.demander?.(force), root.TitanDefisCommuns?.demander?.(force), root.TitanCairnVue?.demander?.(force)]); // les défis reçus comptent dans la cloche
  C.relectures.commune = () => lireTout(true);
  C.relectures.fil = () => premiere.demander(true);
  const oublier = () => { fil = { liste: [], suite: null }; montres = 0; brouillon = ""; avec = ""; lu.oublier(); premiere.oublier(); root.TitanSorties?.oublier?.(); root.TitanDefisCommuns?.oublier?.(); root.TitanCairnVue?.oublier?.(); root.TitanProfilSportif?.oublier?.(); };
  /** Quelqu'un vient d'être bloqué ou retiré : ses partages, ses réponses et ses jours partent de l'écran tout de suite. */
  const gensChanges = () => { if (!ouverte()) return; fil = { liste: [], suite: null }; montres = 0; void premiere.demander(true).then(() => C.dessiner()); void lireTout(true); };
  const vues = {
    "": { html: (_, f) => filHtml(f), lire: (force) => { premiere.demander(force); C.semaine?.lire(force); lireTout(force); }, veiller: (force) => lu.demander(force), oublier },
    equipe: {
      titre: ({ id }) => (id === "discussion" ? T("discussion") : cordee()?.name || T("nom")),
      outils: ({ id }) => (cordee() && !id ? UI.boutonIcone({ icone: "settings", nom: T("reglages"), attrs: { "data-geste": "cv-reglages", ...DIALOGUE } }) : ""),
      html: pageHtml,
      lire: (force) => { root.TitanCordeeView?.demander?.(force); return lireTout(force).then(() => { if (C.ici().id === "discussion") enBas(); }); },
    },
  };
  /** Ce qui attend une réponse ici, pour la cloche. */
  const attend = () => (ouverte() ? invitations().length + (root.TitanSorties?.attend?.() || 0) + (root.TitanDefisCommuns?.attend?.() || 0) : 0);
  root.TitanCommune = { T, auRefuge, aDeuxHtml, lire, ouverte, gensChanges, lue: () => lu.lue(), relire: () => lu.demander(true), vues, blocHtml, cordee, ouvrage, bati, vue, attend, enumerer, noms, nomDe, visage, bouton, image, IMAGES, DIALOGUE, jourLong, parCode, nomOuvrage, lireTout, fil: () => fil.liste,
    lireClubs: (force) => lireTout(force), page: (nom) => vues[nom] || null };
})(window);
