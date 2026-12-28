/* TITAN · Les trois défis entre personnes qui ont accepté (mission N8 ; HUMAN DESIGN III, lot L6) : des jours actifs, un même parcours, une
   même épreuve de l'Atlas. D'une à quatre semaines. À deux, les jours actifs se montent sur la montagne à deux versants. Les défis lancés
   avant vont jusqu'à leur fin, puis restent dans « Terminés ». Demandé avec js/app/commune.js. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, G = root.TitanCommune, UI = root.TitanUI, K = root.TitanCordeeCommune, S = root.TitanSorties;
  if (!C || !G || !UI || !K || !S) return;
  const { rpc, faire, gestes, formes, portrait, vues } = C;
  const { esc, ecrire } = UI;
  const { bouton, DIALOGUE } = G;
  const T = (cle, v) => UI.texte(`commune.defis.${cle}`, v);
  const F = () => root.TitanFormat;
  const lu = G.lire("titan_defis_v1", (r) => (Array.isArray(r) ? r : []));
  const atlas = () => root.titanFlags?.enabled?.("screens.atlas", false) === true;
  /** Les textes de l'Atlas ne se demandent que pour une épreuve : ses noms et ses gestes. */
  let textes = null;
  const textesAtlas = () => (textes ||= (root.TITAN_TEXTES?.atlas ? Promise.resolve() : S.charger("/js/textes/atlas.js?v=1")).then(() => { C.redessinerFeuilles(); C.dessiner(); }, () => { textes = null; }));
  const A = (cle) => { if (!root.TITAN_TEXTES?.atlas) { void textesAtlas(); return ""; } return UI.texte(`atlas.${cle}`); };

  /* ---------- Les mots ---------- */
  const tous = () => lu.valeur() || [];
  const trouver = (id) => tous().find((d) => d.id === id) || null;
  const recus = () => tous().filter((d) => !d.ended && d.me === "invited");
  const enCours = () => tous().filter((d) => !d.ended && d.me === "joined").sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt));
  const termines = () => tous().filter((d) => d.ended && d.me === "joined");
  const dedans = (d) => (d.members || []).filter((m) => m.status === "joined");
  const moi = (d) => (d.members || []).find((m) => m.me) || {};
  const sport = (d) => (d.sport ? S.sport(d.sport) : "");
  const nom = (d) => (d.format === "jours" ? T("nom.jours", { n: Math.round(d.target / d.weeks) }) : d.format === "parcours" ? T("nom.parcours", { sport: S.minuscule(sport(d)), distance: F().distance((d.distanceM || 0) / 1000) }) : A(`epreuve.${d.trial}`) || T("nom.epreuve"));
  const joursRestants = (d) => Math.max(0, Math.ceil((Date.parse(d.endsAt) - Date.now()) / 86400000));
  const fin = (d) => T("encore", { n: Math.max(1, joursRestants(d)) });
  const jours = (n) => C.T("jours", { n: Number(n) || 0 });
  /** Une personne en pause : là, sans aucun compte. */
  const cache = (m) => !m.me && (m.hidden === true || Boolean(root.TitanCommune.auRefuge?.(m.id)));
  const repos = (m) => (m.resting || root.TitanCommune.auRefuge?.(m.id) ? UI.texte("commune.auRefuge") : "");
  const etat = (d, m) => (m.status === "invited" ? C.T("defis.invite") : cache(m) ? repos(m) : d.format === "jours" ? jours(m.progress) : !m.day ? T("pasEncore") : m.minutes ? T("faitEn", { duree: F().duration(m.minutes) }) : T("fait"));
  const icone = { jours: "calendar", parcours: "route", epreuve: "mountain" };

  /* ---------- La montagne à deux versants ---------- */
  const L = 1080, H = 720;
  const points = (liste) => liste.map((p) => `${Math.round(p.x * L)},${Math.round(p.y * H)}`).join(" ");
  /** Le bout de sentier déjà monté : ses angles, puis la place exacte. */
  function monte(cote, part) {
    const ligne = K.versants()[cote], bout = K.surVersant(cote, part), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), total = ligne.slice(1).reduce((s, p, i) => s + dist(p, ligne[i]), 0);
    let vu = 0; const garde = [ligne[0]];
    for (let i = 1; i < ligne.length; i++) { vu += dist(ligne[i], ligne[i - 1]); if (vu / total < Math.min(1, part)) garde.push(ligne[i]); }
    return { ligne: [...garde, bout], bout };
  }
  function montagneHtml(d) {
    const [a, b] = dedans(d), but = Number(d.target) || 1, parts = [["gauche", a, "moi"], ["droite", b, "autre"]];
    const trait = ([cote, m, ton]) => { if (cache(m)) return `<polyline class="reste" points="${points(K.versants()[cote])}"/>`; const x = monte(cote, (Number(m.progress) || 0) / but); return `<polyline class="reste" points="${points(K.versants()[cote])}"/><polyline class="${ton}" points="${points(x.ligne)}"/><circle class="${ton}" cx="${Math.round(x.bout.x * L)}" cy="${Math.round(x.bout.y * H)}" r="15"/>`; };
    const dit = ([, m, ton]) => `<li class="${ton}"><i aria-hidden="true"></i><span class="t-ligne">${ecrire(G.nomDe(m))}</span><span class="t-secondaire">${ecrire(cache(m) ? repos(m) : T("sur", { jours: jours(m.progress), but }))}</span></li>`;
    return `<span class="cv-versants"><img src="${G.IMAGES}versants.webp" alt="" width="1080" height="720" decoding="async"><svg viewBox="0 0 ${L} ${H}" aria-hidden="true">${parts.map(trait).join("")}</svg></span><ul class="cv-cotes">${parts.map(dit).join("")}</ul>`;
  }
  const estVersants = (d) => d.format === "jours" && dedans(d).length === 2 && (d.members || []).length === 2;

  /* ---------- La même séance, chacun son sport (mission F18) ----------
     Ses deux fichiers ne se demandent que si son drapeau est ouvert ; il peut s'ouvrir après l'écran. Un serveur qui ne la connaît pas n'en
     montre rien. attendre : au premier dessin seulement, pour ne pas montrer l'écran sans elle puis avec elle. */
  let venue = null, dessine = false;
  const memesVoulue = () => venue !== false && C.drapeau("screens.meme_seance");
  function memes() {
    if (!memesVoulue()) return null;
    if (!root.TitanMemes) venue ||= S.charger("/js/core/meme-seance.js?v=1").then(() => S.charger("/js/app/meme-seance.js?v=1")).then(() => root.TitanMemes.demander(), () => { venue = false; }).then(() => C.dessiner());
    return root.TitanMemes?.ouverte() ? root.TitanMemes : null;
  }
  const attendre = () => memesVoulue() && (!root.TitanMemes || !root.TitanMemes.prete());

  /* ---------- La vue ---------- */
  /** Une ligne : ce que j’ai déjà fait, puis le temps qui reste. Rien de fait : seulement le temps. */
  const avance = (d) => { const m = moi(d); return [d.format === "jours" ? `${T("sur", { jours: jours(m.progress), but: d.target })}.` : m.day ? `${etat(d, m)}.` : "", `${fin(d)}.`].filter(Boolean).join(" "); };
  function rang(d) {
    const autres = dedans(d).filter((m) => !m.me), face = autres[0] || (d.members || []).find((m) => !m.me);
    const detail = d.ended ? resultat(d) : avance(d);
    return UI.rangee({ visuel: d.ended ? C.icone(icone[d.format]) : face ? portrait(G.visage(face)) : C.icone(icone[d.format]), titre: nom(d), detail, action: true, attrs: { "data-geste": "dc-ouvrir", "data-id": d.id, ...DIALOGUE } });
  }
  /** À la fin d'un défi : ce que j'ai fait, sans dire ce qui manque. */
  const resultat = (d) => (d.format === "jours" ? T(Number(moi(d).progress) >= d.target ? "reussi" : "bilan", { jours: jours(moi(d).progress) }) : etat(d, moi(d)));
  const repondre = (d, premier) => `<div class="duo">${bouton(C.T("defis.relever"), "dc-repondre", { genre: premier ? "principal" : "second", petit: true, attrs: { "data-id": d.id, "data-action": "join" } })}${bouton(C.T("defis.refuser"), "dc-repondre", { genre: "second", petit: true, attrs: { "data-id": d.id, "data-action": "decline" } })}</div>`;
  const recusHtml = () => recus().map((d, i) => `<div class="cm-demande" data-defi-recu="${esc(d.id)}"><div class="lig">${portrait(G.visage(d.from))}<span class="c"><span class="t-ligne">${ecrire(T("recu", { nom: C.prenom(d.from?.name) }))}</span><span class="t-secondaire">${ecrire(`${nom(d)}, ${T("semaines", { n: d.weeks })}`)}</span></span></div>${repondre(d, i === 0)}</div>`).join("");
  const formats = () => K.FORMATS.filter((f) => f !== "epreuve" || atlas());
  /** « Pierre après pierre » (F15) : avec les défis en cours une fois sa mesure choisie, sinon avec ceux qui se lancent. */
  const cairn = (enCours) => (Boolean(root.TitanCairnVue?.enCours()) === enCours && root.TitanCairnVue?.rangHtml()) || "";
  const lancerHtml = (M) => `<section aria-labelledby="dc-lancer"><h2 class="t-section" id="dc-lancer">${ecrire(C.T("defis.lancer"))}</h2><div class="cm-liste">${cairn(false)}${M?.entreeHtml() || ""}${formats().map((f) => UI.rangee({ visuel: C.icone(icone[f]), titre: T(`format.${f}`), detail: T(`formatDetail.${f}`), action: true, attrs: { "data-geste": "dc-nouveau", "data-format": f, ...DIALOGUE } })).join("")}</div></section>`;
  const carte = (d) => `<button type="button" class="bloc cm-bloc cv-duel" data-geste="dc-ouvrir" data-id="${esc(d.id)}" aria-haspopup="dialog"><span class="cm-bloc-tete"><span class="t-section">${ecrire(nom(d))}</span><span class="t-secondaire">${ecrire(fin(d))}</span></span>${montagneHtml(d)}</button>`;
  const anciens = () => vues.defis.anciens;
  function html() {
    const M = memes();
    if ((!lu.lue() && !lu.panne()) || (!dessine && attendre())) return UI.squelette({ nombre: 4 });
    dessine = true;
    const attente = `${recusHtml()}${M?.recuesHtml(!recus().length) || ""}${anciens().recus()}`, meme = M?.carteHtml() || "", liste = enCours(), vieux = anciens().courants();
    // Un duo commencé avant la Cordée garde sa place jusqu'à sa fin : un nouveau défi se lit alors avec les autres.
    const devant = !attente && !meme && !vieux.bloc ? liste.find(estVersants) : null, autres = liste.filter((d) => d !== devant);
    const rangs = [cairn(true), ...(M?.rangs() || []), ...autres.map(rang), ...vieux.rangees].filter(Boolean), finis = termines(), rien = !meme && !devant && !rangs.length && !vieux.bloc && !attente;
    const amis = (C.donnees()?.friends || []).length;
    const passe = finis.length || M?.finies().length || anciens().finis().length || anciens().archives().length;
    return `${attente ? `<section class="cm-demandes" aria-label="${esc(C.T("defis.recus"))}">${attente}</section>` : ""}
      ${lu.panne() ? C.enPanne(T("erreur"), "defisCommuns") : ""}${M?.panne() || ""}
      ${rien ? `<p class="t-texte">${ecrire(T(amis ? "vide" : "videSeul"))}</p>` : `<section class="cm-encours" aria-label="${esc(C.T("defis.encours"))}" data-ancre="defis">${meme}${devant ? carte(devant) : ""}${vieux.bloc}${rangs.length ? `<div class="cm-liste">${rangs.slice(0, 4).join("")}</div>` : ""}${rangs.length > 4 ? bouton(C.T("defis.voirTous", { n: rangs.length }), "dc-tous", { genre: "texte", petit: true, attrs: DIALOGUE }) : ""}</section>`}
      ${amis ? lancerHtml(M) : bouton(C.T("amiPage.inviterQuelquun"), "inviter", { attrs: DIALOGUE })}${amis || !cairn(false) ? "" : `<div class="cm-liste">${cairn(false)}</div>`}
      ${passe ? `<div class="cm-liste">${UI.rangee({ visuel: C.icone("trophy"), titre: C.T("defis.termines"), action: true, attrs: { "data-geste": "dc-termines", ...DIALOGUE } })}</div>` : ""}`;
  }
  gestes["dc-tous"] = () => C.feuille({ titre: C.T("defis.tes"), html: () => `<div class="cm-liste">${[cairn(true), ...(memes()?.rangs() || []), ...enCours().map(rang), ...anciens().courants().rangees].join("")}</div>` });
  /** Les défis finis, puis les résultats gardés de la quête commune et de l'objectif mondial, que l'ouvrage de la Cordée remplace. */
  gestes["dc-termines"] = () => { root.TitanDuels?.demander?.(); C.feuille({ titre: C.T("defis.termines"), attrs: { "data-termines": "" }, html: () => {
    const archives = anciens().archives(), liste = [...(memes()?.finies() || []), ...termines().map(rang), ...anciens().finis().map((x) => x.html)];
    return `${liste.length ? `<div class="cm-liste">${liste.join("")}</div>` : ""}${archives.length ? `<section class="cm-groupe" data-archives><h3 class="t-ligne">${ecrire(T("archives"))}</h3><div class="cm-liste">${archives.join("")}</div></section>` : ""}`;
  } }); };

  /* ---------- Un défi, dans sa feuille ---------- */
  const agir = (b, id, action, suite) => faire(b, (j) => rpc("titan_challenge_respond", { p_id: id, p_action: action }, j).then((r) => lu.demander(true).then(() => r)), { relire: false, social: action === "join", ...suite }).then((r) => { C.redessinerFeuilles(); C.dessiner(); return r; });
  gestes["dc-repondre"] = async (b) => {
    const { id, action } = b.dataset;
    if (action === "leave" && (await UI.demander({ danger: true, titre: T("quitterTitre"), phrase: C.T("defis.quitterPhrase"), oui: C.T("defis.quitterOui") })) !== true) return;
    void agir(action === "leave" ? null : b, id, action, { dit: C.T(`defis.${{ join: "releve", decline: "refuse", leave: "quitte" }[action]}`) });
  };
  const membreHtml = (d, m) => `<li class="lig cm-part${m.me ? " moi" : ""}">${portrait(G.visage(m), "petit")}<span class="c"><span class="t-ligne">${ecrire(G.nomDe(m))}</span>${d.format === "jours" && m.status === "joined" && !cache(m) ? UI.barre({ valeur: Number(m.progress) || 0, max: d.target, nom: C.T("defis.progression", { nom: G.nomDe(m) }), ton: m.me ? "espace" : "autre" }) : ""}</span><span class="t-secondaire">${ecrire(etat(d, m))}</span></li>`;
  /** Les gestes de chacun, côte à côte : ils ne se lisent qu'une fois son propre passage fait. */
  const cheminHtml = (m) => (Array.isArray(m.moves) && m.moves.length ? `<div class="cm-groupe"><h3 class="t-ligne">${ecrire(G.nomDe(m))}</h3><ol class="cv-gestes">${m.moves.map((g) => `<li class="t-secondaire">${ecrire(A(`coup.${g}`) || String(g))}</li>`).join("")}</ol></div>` : "");
  /** Mes séances confirmées de ce sport, faites pendant le défi. */
  const candidates = (d) => (root.state?.history || []).filter((l) => /^[0-9a-f-]{36}$/.test(String(l?.id)) && (!l.syncStatus || l.syncStatus === "confirmed") && (!d.sport || l.sport === d.sport) && Date.parse(l.date) >= Date.parse(d.startsAt) && Date.parse(l.date) <= Date.parse(d.endsAt)).slice(0, 6);
  let montrer = false;
  function aFaire(d) {
    const m = moi(d);
    if (d.me !== "joined" || d.format === "jours") return "";
    if (d.format === "epreuve") return d.ended || !atlas() ? "" : bouton(T(m.day ? "rejouer" : "jouer"), "", { genre: m.day ? "second" : "principal", href: `/adventure?defi=${encodeURIComponent(d.id)}&epreuve=${encodeURIComponent(d.trial)}` });
    if (Date.now() > Date.parse(d.endsAt) + 7 * 86400000) return "";
    const siennes = candidates(d);
    return `<section class="cm-groupe"><h3 class="t-ligne">${ecrire(T(m.day ? "changer" : "associer"))}</h3>${siennes.length ? `${UI.interrupteur({ libelle: T("montrerTemps"), detail: T("montrerDetail"), coche: montrer, attrs: { "data-geste": "dc-temps" } })}<div class="cm-liste">${siennes.map((l) => UI.rangee({ visuel: S.visuel(l.sport), titre: `${S.majuscule(F().relativeDay(l.date))}, ${F().time(l.date).replace(/^0/, "")}`, action: true, chevron: false, attrs: { "data-geste": "dc-associer", "data-id": d.id, "data-log": l.id } })).join("")}</div>` : `<p class="t-secondaire">${ecrire(T("aucuneSeance"))}</p>`}</section>`;
  }
  gestes["dc-temps"] = () => { montrer = !montrer; };
  gestes["dc-associer"] = async (b) => {
    const { ok, valeur } = await faire(b, (j) => rpc("titan_defi_result_v1", { p_challenge: b.dataset.id, p: { log: b.dataset.log, showTime: montrer } }, j), { relire: false, dit: T("associee") });
    if (ok) { if (Array.isArray(valeur)) lu.poser(valeur); else await lu.demander(true); C.redessinerFeuilles(); C.dessiner(); }
  };
  gestes["dc-ouvrir"] = (b) => {
    const id = b.dataset.id;
    if (!trouver(id)) return;
    montrer = false;
    C.feuille({ titre: nom(trouver(id)), attrs: { "data-defi-commun": id }, html: () => {
      const d = trouver(id);
      if (!d) return null;
      const chemins = d.format === "epreuve" ? dedans(d).map(cheminHtml).join("") : "";
      return `<p class="t-secondaire">${ecrire(d.ended ? C.T("defis.termines") : `${T(`regle.${d.format}`)} ${fin(d)}.`)}</p>${estVersants(d) ? montagneHtml(d) : ""}${S.dessin(d.line, { metres: d.distanceM })}${estVersants(d) ? "" : `<ul class="cm-liste">${(d.members || []).map((m) => membreHtml(d, m)).join("")}</ul>`}${chemins ? `<div class="cm-deux">${chemins}</div>` : ""}${d.me === "invited" ? repondre(d, true) : aFaire(d)}${!d.ended && d.me === "joined" ? bouton(C.T("defis.quitter"), "dc-repondre", { genre: "texte", petit: true, attrs: { "data-id": id, "data-action": "leave" } }) : ""}${C.signalerRangee("commun", id)}`;
    } });
  };
  C.signalables.commun = (id) => { const d = trouver(id); return d ? [...(d.mine ? [] : [{ type: "challenge", id }]), ...(d.members || []).filter((m) => !m.me && m.id).map((m) => ({ type: "profile", id: m.id, nom: m.name }))] : []; };

  /* ---------- Lancer un défi ---------- */
  const EPREUVES = ["renard", "cerf", "pierres", "veilleur"];
  let n = {};
  function formulaire() {
    const amis = C.donnees()?.friends || [], parcours = S.mesParcours.valeur() || [];
    const quoi = n.format === "jours" ? S.puces(T("joursSemaine"), [1, 2, 3, 4, 5].map((x) => ({ id: x, libelle: String(x) })), n.days, "dc-jours")
      : n.format === "epreuve" ? S.puces(T("epreuve"), EPREUVES.map((id) => ({ id, libelle: A(`epreuve.${id}`) || "…" })), n.trial, "dc-epreuve")
        : parcours.length ? S.puces(T("parcours"), parcours.slice(0, 5).map((r) => ({ id: r.id, libelle: r.name || C.T("defis.objectif", { valeur: F().distance(Number(r.distanceM) / 1000) }).replace(/^.*? /, "") })), n.route, "dc-parcours") : S.mesParcours.lue() ? `<p class="t-texte">${ecrire(T("sansParcours"))}</p>` : UI.squelette({ nombre: 1 });
    return `<form class="cm-forme" data-forme="dc-lancer" novalidate><p class="t-texte">${ecrire(T(`regle.${n.format}`))}</p>${quoi}${S.puces(T("duree"), [1, 2, 3, 4].map((x) => ({ id: x, libelle: T("semaines", { n: x }) })), n.weeks, "dc-duree")}
      <div class="cm-groupe"><p class="t-secondaire">${ecrire(T("avecQui"))}</p><div class="puces" role="group" aria-label="${esc(T("avecQui"))}">${amis.map((f) => UI.filtre({ libelle: C.prenom(f.name), actif: n.amis.has(f.id), attrs: { "data-geste": "dc-ami", "data-id": f.id, "aria-label": f.name } })).join("")}</div></div>${C.REFUS}${UI.bouton({ libelle: T("lancer"), envoi: true })}</form>`;
  }
  const change = () => C.redessinerFeuilles();
  gestes["dc-jours"] = (b) => { n.days = Number(b.dataset.id); change(); };
  gestes["dc-duree"] = (b) => { n.weeks = Number(b.dataset.id); change(); };
  gestes["dc-epreuve"] = (b) => { n.trial = b.dataset.id; change(); };
  gestes["dc-parcours"] = (b) => { n.route = b.dataset.id; change(); };
  gestes["dc-ami"] = (b) => { if (n.amis.has(b.dataset.id)) n.amis.delete(b.dataset.id); else n.amis.add(b.dataset.id); change(); };
  function nouveau(format, ami = "", trial = "renard") {
    n = { format, weeks: format === "jours" ? 2 : 1, days: 3, trial, route: null, amis: new Set(ami ? [ami] : []) };
    if (format === "epreuve") void textesAtlas();
    if (format === "parcours") void S.mesParcours.demander().then(() => { n.route ||= S.mesParcours.valeur()?.[0]?.id || null; change(); });
    return C.feuille({ titre: T(`format.${format}`), attrs: { "data-defi-nouveau": format }, html: () => formulaire() });
  }
  gestes["dc-nouveau"] = (b) => nouveau(b.dataset.format);
  /** « Laisser en défi », depuis une épreuve de l'Atlas (/social?vue=defis&epreuve=…) : la feuille s'ouvre une fois, sur cette épreuve. */
  let laissee = new URLSearchParams(root.location.search).get("epreuve") || "";
  function ouvrirLaissee() {
    if (!laissee || !lu.lue() || C.ici().vue !== "defis" || C.etat() !== "pret" || !atlas()) return;
    const id = laissee; laissee = "";
    root.history.replaceState(root.history.state, "", "/social?vue=defis");
    if (EPREUVES.includes(id) && (C.donnees()?.friends || []).length) nouveau("epreuve", "", id);
  }
  formes["dc-lancer"] = async (f) => {
    const refus = !n.amis.size ? T("autreAmi") : n.amis.size > 9 ? T("neuf") : n.format === "parcours" && !n.route ? T("choisirParcours") : "";
    f.querySelector("[data-erreur]").textContent = refus;
    if (refus) return;
    const p = { format: n.format, weeks: n.weeks, friends: [...n.amis], ...(n.format === "jours" ? { days: n.days } : n.format === "parcours" ? { route: n.route } : { trial: n.trial }) };
    const { ok, valeur } = await faire(f.querySelector("[type=submit]"), (j) => rpc("titan_defi_create_v1", { p }, j), { relire: false, social: true, dit: T("lance") });
    if (ok) { lu.poser(valeur); C.fermer(f); C.dessiner(); }
  };

  C.relectures.defisCommuns = () => lu.demander(true);
  /** La Cordée se lit aussi : elle dit si ce serveur connaît la suite, et ce que la cloche annonce. */
  const lireDefis = (force) => { void G.lireClubs(false); root.TitanCommonQuest?.demander?.(force); root.TitanWorldGoal?.demander?.(force); void memes()?.demander(force); return lu.demander(force).then((r) => { ouvrirLaissee(); return r; }); };
  root.addEventListener("titan:community-updated", () => root.setTimeout(ouvrirLaissee, 0));
  G.vues.defis = { html, lire: lireDefis, cote: () => "" };
  root.TitanDefisCommuns = { nouveau, demander: (force) => lu.demander(force), oublier: () => { lu.oublier(); root.TitanMemes?.oublier(); dessine = false; n = {}; montrer = false; }, attend: () => recus().length + (memes()?.attend() || 0) };
})(window);
