/* TITAN · Progrès, Séances (HUMAN DESIGN III, lot L3 : PRO-01, PRO-12, PRO-34 à PRO-36). La liste par mois, un filtre, la recherche, le
   calendrier ; les archives et une période sont des pages de la même liste. Au téléphone, une séance est une page ; sur un ordinateur, un
   panneau à droite de la liste. L'adresse dit ce qui est affiché ; l'étape d'historique garde la place dans la liste, et à qui elle est.
   La page d'une séance est dans js/app/detail-seance.js. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, V = root.TitanProgres, K = root.TitanFiche, D = root.TitanDetail;
  const { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`progres.${cle}`, v);
  const SP = () => root.TitanSports, X = () => root.TitanSessions, F = () => root.TitanFormat, W = () => root.TitanHistoryWindow;
  const page = document.getElementById("contenu"), zone = document.getElementById("seances");
  const large = root.matchMedia("(min-width: 1100px)");
  const PAR_PAGE = 60, MAISON = "/journal";
  const majuscule = (s) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1);
  const visiteur = () => String(root.state?.user?.id || "").startsWith("guest_");

  /* ---------- À qui sont ces séances ---------- */
  const contexte = () => ({ compte: root.state?.user?.id || "", client: root.titanClient, epoque: root.titanAccountTransition?.epoch });
  const encore = (c) => { const ici = contexte(); return Boolean(c && ici.compte) && c.compte === ici.compte && c.client === ici.client && c.epoque === ici.epoque && !root.titanAccountTransition?.active; };
  /** @type {any} */
  let vu = null;
  /** Le lien des Réglages mène à ce qui attend : le curseur y va quand la ligne se dessine, puis n'y revient plus. */
  let versAttente = location.hash === "#attente";
  /** Entre deux comptes, puis jusqu'à l'arrivée de ses séances : rien. */
  let attend = false, panne = false;

  /* ---------- L'adresse et l'étape d'historique ----------
     La liste : /journal, ?archives=1, ?du=&au=, avec ?q= et, sur une page à elle, ?sport=. Une séance : ?session= seul (?log= des anciens
     liens est lu aussi). L'étape garde { compte, liste, place, etape } : revenir rend la même liste, à la même hauteur. */
  const TOUTES = { q: "", archives: false, periode: null, sport: "" };
  let liste = { ...TOUTES }, ouverte = "", filtre = null, premiere = true;
  const etapeIci = () => { const e = history.state?.titanSeances; return e && typeof e === "object" ? e : null; };
  const connu = (sport) => (sport && root.SPORTS_CONFIG?.[sport] ? sport : "");
  const vraiJour = (s) => { const d = /^\d{4}-\d{2}-\d{2}$/.test(s || "") ? new Date(`${s}T12:00:00`) : null; return d && !Number.isNaN(d.getTime()) && F().dateKey(d) === s; };
  /** Les deux jours compris, à l'heure de l'endroit. Une période impossible est ignorée, jamais devinée. */
  const plage = (q) => { const du = q.get("du"), au = q.get("au"); return vraiJour(du) && vraiJour(au) && du <= au ? { du, au } : null; };
  const aPart = (l = liste) => l.archives || Boolean(l.periode);
  function adresseListe(l) {
    const q = new URLSearchParams();
    if (l.archives) q.set("archives", "1");
    if (l.periode) { q.set("du", l.periode.du); q.set("au", l.periode.au); }
    if (aPart(l) && l.sport) q.set("sport", l.sport);
    if (l.q) q.set("q", l.q);
    return q.size ? `${MAISON}?${q}` : MAISON;
  }
  const demandee = () => { const q = new URLSearchParams(location.search); return q.get("session") || q.get("log") || ""; };
  function lire() {
    const { compte } = contexte(), etape = etapeIci();
    // Une étape d'un autre compte (une séance, une recherche) ne se rouvre pas pour celui-ci.
    if (etape?.compte && etape.compte !== compte) { history.replaceState({ ...history.state, titanSeances: null }, "", MAISON); return lire(); }
    if (!filtre) filtre = V.lireFiltre(compte);
    ouverte = demandee();
    if (ouverte) { liste = { ...TOUTES, ...etape?.liste }; return; }
    const q = new URLSearchParams(location.search), sport = connu(q.get("sport"));
    liste = { q: q.get("q") || "", archives: q.get("archives") === "1", periode: null, sport: "" };
    if (!liste.archives) liste.periode = plage(q);
    if (aPart()) liste.sport = sport;
    else if (q.has("sport")) {
      if (sport) filtre = V.garderFiltre(compte, { sport });
      history.replaceState(history.state, "", adresseListe(liste));
    }
  }
  const sportActif = () => (aPart() ? liste.sport : filtre?.sport || "");
  /** Change ce que la liste montre sans ajouter d'étape. La séance ouverte à droite reste si on le demande. */
  function changer(choix, { garder = false } = {}) {
    liste = { ...liste, ...choix };
    montrees = PAR_PAGE; lacher();
    history.replaceState({ ...history.state, titanSeances: { ...etapeIci(), liste } }, "", garder && ouverte ? K.adresse(ouverte) : adresseListe(liste));
  }

  /* ---------- Les séances, triées une fois par changement ---------- */
  let version = 0, signes = null, liens = [], cleLiens = "";
  const index = new WeakMap();
  const cherchable = (l) => [SP().label(l.sport), root.TitanNouvelle?.titre(l), l.details?.note, ...(l.details?.exercises || []).map((e) => `${e.name} ${e.variant || ""}`), l.details?.extras?.max_done, l.details?.extras?.location].join(" ");
  function indexer(source) {
    const garde = index.get(source);
    if (garde?.version === version && garde.taille === source.length) return garde.index;
    const neuf = W().buildIndex(source, { textOf: cherchable });
    index.set(source, { index: neuf, version, taille: source.length });
    return neuf;
  }
  const source = () => (liste.archives ? root.state?.archivedHistory : root.state?.history) || [];
  function lignes() {
    const sport = sportActif(), p = liste.periode;
    return W().select(indexer(source()), { q: liste.q }).filter((l) => {
      if (sport && l.sport !== sport && !(root.TitanStructure?.sportsDe(l) || []).includes(sport)) return false;
      if (!p) return true;
      const jour = root.TitanTraining.dayOf(l);
      return jour >= p.du && jour <= p.au;
    });
  }
  /** Les séances qui portent une marque encore valable. Lu une fois par changement de l'historique. */
  function records() {
    if (signes) return signes;
    signes = new Set();
    const R = root.TitanReponses, siennes = root.state?.history || [];
    for (const { sport } of R.sports(siennes)) for (const r of R.marques(siennes, { sport })) signes.add(K.idOf(r.log));
    return signes;
  }
  /** Les imports réunis ou à confirmer : une lecture pour toute la liste. */
  function lireLiens() {
    const cle = `${root.state?.user?.id || ""}:${version}`;
    if (cle === cleLiens || !root.TitanMatches) return;
    cleLiens = cle;
    const c = vu;
    root.TitanMatches.recent().then((rangs) => {
      if (cle !== cleLiens || !encore(c) || JSON.stringify(rangs) === JSON.stringify(liens)) return;
      liens = rangs;
      rendre();
    });
  }
  function rangee(l, now) {
    const lien = root.TitanMatches?.etat(l, liens), alertes = [];
    if (l.syncStatus && !["confirmed", "local"].includes(l.syncStatus)) {
      const id = K.idOf(l), item = (root.TitanQueue?.list?.() || []).find((i) => String(i.payload?.details?.client_event_id || "") === id) || null;
      const { state } = root.TitanSyncState.describe({ log: l, item, guest: visiteur(), online: navigator.onLine });
      if (!["confirmed", "local"].includes(state)) alertes.push(T(`fiche.envoiEtat.${state}`));
    }
    if (lien?.kind === "review") alertes.push(T("aVerifier"));
    return K.rangee(l, { now, record: records().has(K.idOf(l)), alerte: alertes.join(", "), sources: lien?.kind === "split" ? T("separee") : lien?.kind === "linked" ? T("nSources", { n: lien.sources }) : "" });
  }

  /* ---------- La liste ---------- */
  let montrees = PAR_PAGE, cherche = false;
  const ecrits = new WeakMap();
  /** N'écrit que ce qui change : le curseur du clavier et la lecture restent où ils sont. */
  function poser(el, html) { if (ecrits.get(el) !== html) { el.innerHTML = html; ecrits.set(el, html); } }
  const morceau = (nom) => /** @type {HTMLElement} */ (zone.querySelector(`[data-${nom}]`));
  function charpente() {
    if (morceau("vue-liste")) return;
    zone.innerHTML = `<div data-vue-liste><div data-notes></div><div data-filtres></div><p class="hors-ecran" role="status" data-compte></p><div data-liste><div data-mois-tous></div><div data-fin></div></div></div><div data-vue-fiche></div>`;
    observer.observe(morceau("fin"));
  }
  const attendues = () => (root.TitanQueue?.list?.() || []).filter((i) => !i.ownerId || i.ownerId === root.state?.user?.id);
  /** Ce qui attend un envoi, puis ce qui a été refusé. */
  function attenteHtml() {
    const file = aPart() ? [] : attendues(), refusees = file.filter((i) => i.status === "error" && !i.deferred), n = file.length - refusees.length;
    if (!file.length) return "";
    const ligne = (phrase, bouton) => `<div class="bandeau ${bouton.refus ? "e" : "w"}"><span>${ecrire(phrase)}</span>${UI.bouton({ genre: "texte", petit: true, ...bouton })}</div>`;
    return `<section id="attente" tabindex="-1" aria-label="${esc(T("envoi.titre"))}">${n ? ligne(T("envoi.attend", { n }), { libelle: T("envoi.envoyer"), inactif: envoiEnCours() || !navigator.onLine, attrs: { "data-retry": true, "aria-busy": envoiEnCours() ? "true" : null } }) : ""}
      ${refusees.length ? ligne(T("envoi.refusee", { n: refusees.length, motif: refusees[0].reason || T("envoi.motif") }), { refus: true, libelle: T("envoi.retirer"), attrs: { "data-discard-refused": true } }) : ""}</section>`;
  }
  /** La place des séances à venir : quatre rangées d'un mois et, sur un ordinateur, la fiche ouverte à côté. */
  const A_VENIR = [["running", 44, 30, 46], ["strength", 56, 26, 34], ["swimming", 34, 32, 50], ["cycling", 26, 28, 38], ["yoga", 30, 24, 42]];
  function seancesAVenir() {
    const SP = root.TitanSports, dessin = (id) => UI.sport({ icone: SP.iconOf(id), famille: SP.familyOf(id) });
    const rangees = UI.aVenir({ titre: 30, rangs: A_VENIR.map(([id, nom, detail, valeur]) => ({ visuel: dessin(id), nom, detail, valeur })) });
    if (!large.matches) return rangees;
    const mesure = `<span class="c">${UI.trace(58, "n")}${UI.trace(42)}</span>`;
    return `<div class="pg-a-venir">${rangees}<div class="a-venir pg-fiche-a-venir" inert aria-hidden="true">${dessin("running")}${UI.trace(36, "h")}${UI.trace(48)}<div class="pg-trois">${mesure.repeat(3)}</div><div class="tr-graphique"></div></div></div>`;
  }
  function vide(tout) {
    const sport = sportActif(), tousSports = () => UI.bouton({ libelle: T("tousSports"), genre: "second", attrs: { "data-tous-sports": true } }), nomme = (cle) => T(cle, { sport: ` ${V.de(V.nomCourt(sport))}` }), phrase = (p, bouton = "") => `<div class="pg-vide" data-vide><p class="t-texte">${ecrire(p)}</p>${bouton}</div>`;
    if (tout.length && liste.q) return sport ? phrase(nomme("aucunResultatSport"), tousSports()) : phrase(T("aucunResultat"));
    if (liste.archives && !sport) return phrase(T("sansArchives"));
    if (tout.length && sport) return phrase(nomme("sansSeancesSport"), tousSports());
    if (liste.periode) return phrase(T("sansSeance"));
    if (root.state?.archivedHistory?.length) return phrase(T("toutArchive"), UI.bouton({ libelle: T("voirArchives"), genre: "second", attrs: { "data-voir-archives": true } }));
    return `<div data-vide>${UI.vide({ phrase: T("sansSeances"), bouton: { libelle: T("noter"), seance: true, icone: "plus", href: "/training" }, formes: seancesAVenir() })}</div>`;
  }
  /** « Décembre », puis « Décembre 2025 ». Le total est celui du mois entier, même quand toutes ses séances ne sont pas encore dessinées. */
  function parMois(toutes) {
    const mois = new Map(), cetteAnnee = new Date().getFullYear(), P = root.TitanProgress;
    // Le même temps que dans Statistiques et le Profil : les séances comptées, et une durée estimée quand elle manque.
    const comptees = liste.archives ? null : new Set(P.activeLogs(toutes));
    toutes.forEach((l, k) => {
      const d = root.TitanTraining.at(l), cle = `${d.getFullYear()}-${d.getMonth() + 1}`;
      if (!mois.has(cle)) mois.set(cle, { cle, nom: majuscule(d.toLocaleDateString("fr-FR", { month: "long", ...(d.getFullYear() === cetteAnnee ? {} : { year: "numeric" }) })), n: 0, minutes: 0, rangs: [] });
      const m = mois.get(cle);
      m.n += 1; if (!comptees || comptees.has(l)) m.minutes += P.minutesOf(l).minutes || 0;
      if (k < montrees) m.rangs.push(l);
    });
    return [...mois.values()].filter((m) => m.rangs.length);
  }
  const rang = (id) => /** @type {HTMLElement | null} */ (zone.querySelector(`[data-liste] [data-open="${CSS.escape(id)}"]`));
  function dessinerListe() {
    const tout = source(), toutes = lignes(), now = new Date(), actif = document.activeElement, gardee = actif instanceof HTMLElement && morceau("liste").contains(actif) ? actif.dataset.open : "";
    const vierge = !tout.length && !aPart();
    // Rien n'est encore arrivé dans ce compte : ni « première séance », ni total.
    const inconnu = !tout.length && !visiteur() && !root.titanCloudHistoryLoadedAt;
    const surAttente = actif?.id === "attente" || versAttente;
    poser(morceau("notes"), `${liste.archives ? "" : V.couverture()}${attenteHtml()}`);
    const bloc = document.getElementById("attente");
    if (surAttente && bloc && !document.activeElement?.closest("#attente")) { if (versAttente) bloc.scrollIntoView({ block: "nearest" }); versAttente = false; bloc.focus({ preventScroll: true }); }
    const sport = sportActif(), ouvert = cherche && !vierge;
    poser(morceau("filtres"), vierge ? "" : `${ouvert ? `<div class="pg-recherche">${UI.icone("search")}<input type="search" class="t-texte" data-champ aria-label="${esc(T("chercher"))}" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search">${UI.boutonIcone({ icone: "close", nom: T("fermerRecherche"), attrs: { "data-outil": "fermer-recherche" } })}</div>` : ""}${ouvert && !sport ? "" : V.etiquettes({ sport }, { periode: false })}`);
    const saisi = /** @type {HTMLInputElement | null} */ (zone.querySelector("[data-champ]"));
    if (saisi && saisi.value !== liste.q) saisi.value = liste.q;

    const cadre = morceau("mois-tous"), la = new Map([...cadre.children].map((e) => [/** @type {HTMLElement} */ (e).dataset.mois, e])), blocs = parMois(toutes);
    blocs.forEach((m, k) => {
      let s = /** @type {HTMLElement} */ (la.get(m.cle));
      if (!s) { s = document.createElement("section"); s.dataset.mois = m.cle; }
      la.delete(m.cle);
      poser(s, `<header><h2 class="t-section">${ecrire(m.nom)}</h2><p class="t-secondaire">${ecrire([T("seances", { n: m.n }), m.minutes ? F().duration(m.minutes) : ""].filter(Boolean).join(", "))}</p></header>${m.rangs.map((l) => rangee(l, now)).join("")}`);
      if (cadre.children[k] !== s) cadre.insertBefore(s, cadre.children[k] || null);
    });
    la.forEach((e) => e.remove());
    poser(morceau("fin"), inconnu ? (panne || !navigator.onLine ? `<p class="t-texte" role="status">${ecrire(T("nonArrivees"))}</p>` : UI.squelette({ nombre: 6 }))
      : !toutes.length ? vide(tout)
      : `${toutes.length > montrees ? UI.bouton({ libelle: T("plusSeances"), genre: "second", attrs: { "data-more": true } }) : ""}${liste.periode ? UI.bouton({ libelle: T("toutesLesSeances"), genre: "texte", href: MAISON, attrs: { "data-toutes": true } }) : ""}`);
    if (gardee && document.activeElement !== actif) rang(gardee)?.focus({ preventScroll: true });
    zone.setAttribute("aria-busy", String(inconnu && !panne && navigator.onLine));
    dire(ouvert && liste.q ? (toutes.length ? T("trouvees", { n: toutes.length }) : T("aucunResultat")) : "");
    return toutes;
  }
  /** Le nombre de séances trouvées se dit quand la personne cesse d'écrire. */
  let annonce = 0;
  function dire(phrase) {
    clearTimeout(annonce);
    annonce = root.setTimeout(() => { const p = morceau("compte"); if (p && p.textContent !== phrase) p.textContent = phrase; }, phrase ? 700 : 0);
  }
  function outils() {
    const o = page.querySelector("[data-outils]"), rien = (ouverte && !large.matches) || (!source().length && !aPart());
    const icone = (id, nom, cle) => UI.boutonIcone({ icone: nom, nom: T(cle), attrs: { "data-outil": id, ...(id === "chercher" ? {} : { "aria-haspopup": "dialog" }) } });
    if (o) poser(o, rien ? "" : `${cherche ? "" : icone("chercher", "search", "chercher")}${icone("calendrier", "calendar", "calendrier")}${aPart() ? "" : icone("menu", "more", "menu")}`);
  }
  function plus(depuisLeBouton) {
    const avant = montrees;
    montrees += PAR_PAGE;
    dessinerListe(); marquer();
    if (depuisLeBouton) /** @type {HTMLElement | null} */ (zone.querySelectorAll("[data-liste] [data-open]")[avant])?.focus();
  }
  // En descendant, la suite se dessine avant d'être en vue. Au clavier, le bouton attend qu'on le presse.
  const observer = new IntersectionObserver((vus) => {
    const b = zone?.querySelector("[data-more]");
    if (vus.some((v) => v.isIntersecting) && b && b !== document.activeElement && encore(vu)) { plus(false); observer.unobserve(morceau("fin")); observer.observe(morceau("fin")); }
  }, { rootMargin: "800px 0px" });

  /* ---------- La place dans la liste ---------- */
  const seule = () => Boolean(ouverte) && !large.matches;
  let arret = 0, attendue = null;
  /** Note dans l'étape la première séance en vue, ou celle qu'on ouvre, et sa hauteur dans l'écran. */
  function garderPlace(id = "") {
    clearTimeout(arret);
    if (!vu || !encore(vu) || seule() || history.state?.titanCouche || !morceau("vue-liste")) return;
    const r = (id && rang(id)) || [...zone.querySelectorAll("[data-liste] [data-open]")].find((e) => e.getBoundingClientRect().bottom > 0);
    const place = r ? { id: /** @type {HTMLElement} */ (r).dataset.open, haut: r.getBoundingClientRect().top, y: root.scrollY, n: montrees, touchee: Boolean(id) } : null;
    history.replaceState({ ...history.state, titanSeances: { ...etapeIci(), compte: vu.compte, liste, place } }, "");
    history.scrollRestoration = "manual";
  }
  /** La place à rendre reste due jusqu'au premier geste : le compte, ses séances ou la police peuvent arriver après elle. */
  const GESTES = ["wheel", "touchstart", "pointerdown", "keydown"];
  function lacher() { attendue = null; for (const g of GESTES) root.removeEventListener(g, lacher, true); }
  function tenir(place) {
    lacher();
    if (!place) return;
    attendue = { ...place, compte: etapeIci()?.compte || contexte().compte };
    for (const g of GESTES) root.addEventListener(g, lacher, { capture: true, passive: true });
    if (document.fonts.status !== "loaded") void document.fonts.ready.then(() => { if (attendue && vu) rendre(); });
  }
  /** Rend la même liste à la même hauteur ; une séance arrivée entre-temps ne déplace pas celle qu'on lisait. */
  function replacer(p) {
    root.scrollTo(0, p.y);
    const r = rang(p.id), saut = r ? r.getBoundingClientRect().top - p.haut : 0;
    if (Math.abs(saut) >= 1) root.scrollBy(0, saut);
    return r;
  }

  /* ---------- La séance ouverte ---------- */
  let horsListe = null, absente = null, demande = 0;
  const trouver = (id) => {
    const l = X().find(id), moi = root.state?.user?.id;
    if (l && (!l.user_id || l.user_id === moi)) return l;
    return horsListe && horsListe.id === id && horsListe.compte === moi ? horsListe.log : null;
  };
  /** L'historique d'un compte est complet quand sa lecture est finie ; avant, un lien attend la prochaine nouvelle, ou quatre secondes. */
  const nouvelle = () => new Promise((fini) => {
    const noms = ["titan:history-updated", "titan:history-error", "titan:account-changed"], bout = () => { clearTimeout(limite); noms.forEach((n) => root.removeEventListener(n, bout)); fini(null); };
    const limite = root.setTimeout(bout, 4000);
    noms.forEach((n) => root.addEventListener(n, bout));
  });
  /** Un lien vers une séance que cet appareil n'a pas : elle se demande au compte avant de se dire introuvable. */
  async function chercher(id, seconde = false) {
    const tour = ++demande, c = vu, la = () => tour === demande && encore(c) && demandee() === id;
    let lu = { log: null, checked: "device" }, echec = null;
    try { lu = await X().lookup(id); } catch (e) { echec = e; }
    if (!la()) return;
    if (lu.log) { horsListe = { compte: c.compte, id, log: lu.log }; return rendre(); }
    if (!seconde && !root.titanCloudHistoryLoadedAt) {
      await nouvelle();
      if (la() && !trouver(id)) void chercher(id, true);
      return;
    }
    absente = { id, genre: echec ? "indisponible" : "introuvable", aide: echec ? (echec.code === "OFFLINE" ? "horsLigne" : "panneAide") : lu.checked === "account" ? "introuvableAide" : "introuvableAppareil" };
    rendre();
    /** @type {HTMLElement | null} */ (zone.querySelector("[data-absente] h2"))?.focus({ preventScroll: true });
  }
  function absenteHtml() {
    const A = (cle) => T(`absente.${cle}`), { genre, aide } = absente;
    if (genre === "recherche") return `<section data-absente="recherche"><h2 class="t-section" role="status">${ecrire(A("recherche"))}</h2>${UI.squelette({ forme: "graphique" })}</section>`;
    const boutons = genre === "indisponible" ? UI.bouton({ libelle: A("reessayer"), attrs: { "data-reessayer": true } }) : UI.bouton({ libelle: T("voirArchives"), genre: "second", attrs: { "data-voir-archives": true } });
    return `<section class="pg-vide" data-absente="${genre}"><h2 class="t-titre" tabindex="-1">${ecrire(A(genre === "indisponible" ? "panne" : "introuvable"))}</h2><p class="t-texte">${ecrire(A(aide))}</p><div class="question">${boutons}${large.matches ? "" : UI.bouton({ libelle: A("voirSeances"), genre: "texte", href: MAISON, attrs: { "data-toutes": true } })}</div></section>`;
  }
  /** La ligne de la séance ouverte à droite. */
  function marquer() {
    const id = zone.querySelector("[data-vue-fiche] [data-fiche]")?.getAttribute("data-fiche") || "";
    for (const r of zone.querySelectorAll('[data-liste] [aria-current="true"]')) if (/** @type {HTMLElement} */ (r).dataset.open !== id) r.removeAttribute("aria-current");
    if (large.matches && id) rang(id)?.setAttribute("aria-current", "true");
  }
  function dessinerFiche(toutes) {
    const cadre = morceau("vue-fiche"), log = ouverte ? trouver(ouverte) : large.matches ? toutes[0] : null;
    zone.classList.toggle("pg-deux", large.matches && Boolean(log || ouverte));
    if (!ouverte || log) absente = null;
    if (log) {
      let article = /** @type {HTMLElement | null} */ (cadre.querySelector("article"));
      if (!article) { article = document.createElement("article"); cadre.replaceChildren(article); ecrits.delete(cadre); }
      const pour = vu; // le compte de cette séance, pas celui que la page montrera plus tard
      D.afficher(article, log, { encore: () => encore(pour), ouvrir, retour: revenir, surTrace: (trace) => page.classList.toggle("avec-trace", trace && seule()) });
      return;
    }
    D.quitter();
    page.classList.remove("avec-trace");
    if (!ouverte) return poser(cadre, "");
    if (absente?.id !== ouverte) { absente = { id: ouverte, genre: "recherche" }; void chercher(ouverte); }
    poser(cadre, absenteHtml());
  }

  /* ---------- L'écran ---------- */
  const jourMois = (cle, avec) => { const d = new Date(`${cle}T12:00:00`), jour = d.getDate() === 1 ? "1er" : d.getDate(), suite = d.toLocaleDateString("fr-FR", avec); return suite ? `${jour} ${suite}` : String(jour); };
  function titrePeriode({ du, au }) {
    const annee = String(new Date().getFullYear()), long = au.startsWith(annee) && du.startsWith(annee) ? { month: "long" } : { month: "long", year: "numeric" };
    if (du === au) return T("leJour", { du: jourMois(du, long) });
    return T("duAu", { du: du.slice(0, 7) === au.slice(0, 7) ? jourMois(du, {}).replace(/ .*/, "") : jourMois(du, du.slice(0, 4) === au.slice(0, 4) ? { month: "long" } : long), au: jourMois(au, long) });
  }
  const vueIci = () => (seule() ? "seance" : liste.archives ? "archives" : liste.periode ? "periode" : "");
  let vueAvant = "";
  function rendre({ place = null } = {}) {
    if (!zone || !root.state?.user) return;
    if (attend || root.titanAccountTransition?.active) return effacer();
    vu = contexte();
    lire();
    charpente();
    const vue = vueIci(), p = seule() ? null : place || (attendue?.compte === vu.compte ? attendue : null);
    if (p) montrees = Math.max(montrees, p.n || PAR_PAGE, lignes().findIndex((l) => K.idOf(l) === p.id) + 1);
    V.entete(page, vue ? { vue, titre: vue === "seance" ? T("fiche.titre") : vue === "archives" ? T("archives") : titrePeriode(liste.periode), retour: MAISON } : null);
    outils();
    morceau("vue-liste").hidden = seule();
    morceau("vue-fiche").hidden = !seule() && !large.matches;
    let toutes = [];
    if (seule()) zone.setAttribute("aria-busy", "false"); else toutes = dessinerListe();
    dessinerFiche(toutes);
    marquer();
    if (!seule()) lireLiens();
    if (p) { const r = replacer(p); if (place?.touchee) r?.focus({ preventScroll: true }); }
    vueAvant = vue;
  }
  function effacer() {
    if (vu) versAttente = false;
    attend = true; vu = null; filtre = null; absente = null; horsListe = null; demande++; liens = []; cleLiens = ""; signes = null; cherche = false; montrees = PAR_PAGE; vueAvant = "";
    clearTimeout(arret); dire("");
    for (const d of [...document.querySelectorAll("dialog[open]")].reverse()) /** @type {HTMLDialogElement} */ (d).close();
    D.quitter();
    page.classList.remove("avec-trace");
    const o = page.querySelector("[data-outils]");
    if (o) poser(o, "");
    if (zone) { zone.classList.remove("pg-deux"); zone.innerHTML = UI.ouverture(zone, { nombre: 6 }); zone.setAttribute("aria-busy", "true"); }
  }

  /* ---------- Aller et revenir ---------- */
  /** Une séance : une étape de plus. Sur un ordinateur, passer de l'une à l'autre n'en ajoute pas. */
  const ouvrir = (id) => UI.surLaPage(() => {
    if (!encore(vu)) return effacer();
    const avant = demandee();
    if (avant === id) return;
    lacher();
    if (avant && large.matches) history.replaceState({ ...history.state, titanSeances: { ...etapeIci(), compte: vu.compte, liste } }, "", K.adresse(id));
    else {
      garderPlace(id);
      history.pushState({ titanSeances: { compte: vu.compte, liste, etape: true } }, "", K.adresse(id));
      history.scrollRestoration = "auto";
    }
    rendre();
    if (large.matches) return;
    root.scrollTo(0, 0);
    /** @type {HTMLElement | null} */ (zone.querySelector("[data-vue-fiche] h2"))?.focus({ preventScroll: true });
  });
  /** Les archives, ou toutes les séances : une autre page de la même liste. */
  const aller = (adresse) => UI.surLaPage(() => {
    if (!encore(vu)) return effacer();
    lacher(); garderPlace();
    history.pushState({ titanSeances: { compte: vu.compte, etape: true } }, "", adresse);
    cherche = false; montrees = PAR_PAGE;
    rendre();
    root.scrollTo(0, 0);
    const h1 = page.querySelector("h1");
    h1.tabIndex = -1; h1.focus({ preventScroll: true });
  });
  /** La séance affichée n'est plus là où elle était (archivée, retirée) : la liste, sans l'étape de trop. */
  function revenir() {
    if (!ouverte) return rendre();
    if (etapeIci()?.etape) return UI.reculer();
    history.replaceState(null, "", adresseListe(liste));
    rendre();
  }

  /* ---------- Le filtre, la recherche, le calendrier, le menu ---------- */
  async function choisirSport() {
    const c = vu, choix = await UI.choisir({ titre: T("choisirSport"), actif: sportActif(), options: V.optionsSport(source()) });
    if (choix !== null && encore(c)) poserSport(choix);
    /** @type {HTMLElement | null} */ (zone.querySelector("[data-filtre]"))?.focus({ preventScroll: true });
  }
  function poserSport(sport) {
    if (!aPart()) filtre = V.garderFiltre(vu.compte, { sport: sport || null });
    changer({ sport: aPart() ? sport : "" });
    rendre();
  }
  function ouvrirRecherche() {
    cherche = true;
    rendre();
    /** @type {HTMLElement | null} */ (zone.querySelector("[data-champ]"))?.focus();
  }
  function fermerRecherche() {
    cherche = false;
    changer({ q: "" }, { garder: true });
    rendre();
    /** @type {HTMLElement | null} */ (page.querySelector('[data-outil="chercher"]'))?.focus();
  }
  function ecrireRecherche(e) {
    if (!(e.target instanceof HTMLInputElement) || !("champ" in e.target.dataset)) return;
    if (!encore(vu)) return effacer();
    changer({ q: e.target.value });
    rendre();
  }
  function menu() {
    const parcours = root.TitanRoutes && ["screens.routes", "screens.gps"].some((f) => root.titanFlags?.enabled?.(f, false) === true);
    const d = UI.feuille({ titre: T("menu"), contenu: `<div>${UI.rangee({ visuel: UI.icone("archive"), titre: T("archives"), complement: T("seances", { n: (root.state?.archivedHistory || []).length }), action: true, attrs: { "data-menu": "archives" } })}${parcours ? UI.rangee({ visuel: UI.icone("route"), titre: T("parcours"), action: true, attrs: { "data-menu": "parcours" } }) : ""}</div>` });
    d.classList.add("titan");
    d.addEventListener("click", (e) => {
      const quoi = e.target instanceof Element ? e.target.closest("[data-menu]")?.getAttribute("data-menu") : "";
      if (!quoi) return;
      d.close();
      if (!encore(vu)) return;
      if (quoi === "archives") aller(`${MAISON}?archives=1`); else void root.TitanRoutes.openLibrary();
    });
  }

  /* ---------- Envoyer ce qui attend ---------- */
  /** Un envoi à la fois, et il est au compte qui l'a lancé : un autre compte trouve son bouton libre, et rien ne lui est dit. */
  let envoi = null;
  const envoiEnCours = () => Boolean(envoi && encore(envoi.c));
  async function envoyer() {
    if (envoiEnCours() || !root.flushPendingTrainingLogs) return;
    const moi = envoi = { c: vu }, n = attendues().length;
    rendre();
    let phrase;
    try { const r = await root.flushPendingTrainingLogs({ retry: true }); phrase = r?.remaining ? T("envoi.incomplet") : T("envoi.parti", { n: r?.sent || n }); } catch { phrase = T("envoi.rate"); }
    if (envoi === moi) envoi = null;
    if (!encore(moi.c)) return;
    UI.message({ texte: phrase });
    rendre();
  }
  async function retirerRefusees() {
    const c = vu, n = attendues().filter((i) => i.status === "error" && !i.deferred).length;
    if (!n || !await UI.demander({ titre: T("envoi.retirerTitre", { n }), phrase: T("envoi.retirerPhrase", { n }), oui: T("envoi.retirer"), non: T("envoi.garder"), danger: true }) || !encore(c)) return;
    await root.titanDiscardRefusedSessions?.();
    if (encore(c)) rendre();
  }

  /* ---------- Départ ---------- */
  const GESTES_LISTE = ["outil", "filtre", "open", "more", "retry", "discard-refused", "tous-sports", "toutes", "voir-archives", "reessayer"];
  function toucher(e) {
    const cible = e.target instanceof Element ? e.target : null;
    if (!cible || e.defaultPrevented) return;
    const b = cible.closest(["a[data-retour]", ...GESTES_LISTE.map((g) => `[data-${g}]`), "[data-fiche] :is(a, button)"].join());
    if (!(b instanceof HTMLElement)) return;
    // Le compte a changé sans prévenir : ce qui est à l'écran n'est plus à cette personne.
    if (!encore(vu)) { e.preventDefault(); return effacer(); }
    if (D.toucher(cible)) return;
    const d = b.dataset;
    if (b instanceof HTMLAnchorElement && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button)) return;
    if ("retour" in d) { if (etapeIci()?.etape) { e.preventDefault(); UI.reculer(); } }
    else if (d.open) { e.preventDefault(); ouvrir(d.open); }
    else if (d.outil === "chercher") ouvrirRecherche();
    else if (d.outil === "fermer-recherche") fermerRecherche();
    else if (d.outil === "calendrier") root.TitanCalendrier.ouvrir({ lignes: lignes(), ouvrir });
    else if (d.outil === "menu") menu();
    else if (d.filtre) void choisirSport();
    else if ("more" in d) plus(true);
    else if ("retry" in d) void envoyer();
    else if ("discardRefused" in d) void retirerRefusees();
    else if ("tousSports" in d) { poserSport(""); /** @type {HTMLElement | null} */ (zone.querySelector("[data-filtre]"))?.focus({ preventScroll: true }); }
    else if ("toutes" in d) { e.preventDefault(); aller(MAISON); }
    else if ("voirArchives" in d) aller(`${MAISON}?archives=1`);
    else if ("reessayer" in d) { absente = null; rendre(); }
  }
  /** Échap ferme la recherche ; sur un ordinateur, haut et bas passent d'une séance à l'autre. */
  function clavier(e) {
    if (e.defaultPrevented || !(e.target instanceof HTMLElement)) return;
    if (e.key === "Escape" && "champ" in e.target.dataset) { e.preventDefault(); return fermerRecherche(); }
    const pas = { ArrowDown: 1, ArrowUp: -1 }[e.key], id = e.target.dataset.open;
    if (!pas || !large.matches || !id || !morceau("liste")?.contains(e.target) || !encore(vu) || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    const suivante = lignes()[lignes().findIndex((l) => K.idOf(l) === id) + pas];
    if (!suivante) return;
    if (!rang(K.idOf(suivante))) plus(false);
    ouvrir(K.idOf(suivante));
    const r = rang(K.idOf(suivante));
    r?.focus({ preventScroll: true });
    r?.scrollIntoView({ block: "nearest" });
  }
  let parti = false;
  function partir() {
    if (!zone || !root.state?.user) return;
    if (parti) return rendre();
    parti = true;
    SP().ensure();
    // La page rouverte (rechargement, retour depuis une autre page) reprend sa place.
    tenir(demandee() ? null : etapeIci()?.place);
    cherche = Boolean(new URLSearchParams(location.search).get("q"));
    page.addEventListener("click", toucher);
    zone.addEventListener("input", ecrireRecherche);
    zone.addEventListener("keydown", clavier);
    large.addEventListener("change", () => { if (vu) rendre(); });
    root.addEventListener("popstate", () => {
      if (!vu) return;
      if (!encore(vu)) return effacer();
      const place = demandee() && !large.matches ? null : etapeIci()?.place || null, avant = vueAvant;
      lire();
      cherche = Boolean(liste.q);
      tenir(vueIci() === avant ? null : place);
      rendre({ place: vueIci() === avant ? null : place });
      if (!place && vueIci() !== avant) root.scrollTo(0, 0);
    });
    root.addEventListener("scroll", () => { clearTimeout(arret); arret = root.setTimeout(garderPlace, 400); }, { passive: true });
    for (const ev of ["beforeunload", "pagehide"]) root.addEventListener(ev, () => garderPlace());
    // La file se lit après la page : le lien des Réglages lui laisse quatre secondes, une seule fois.
    if (versAttente) root.setTimeout(() => { versAttente = false; }, 4000);
    rendre();
  }
  let prevu = false;
  const plusTard = () => { if (prevu) return; prevu = true; requestAnimationFrame(() => { prevu = false; if (!attend) partir(); }); };
  for (const ev of ["titan:account-changing", "titan:account-changed"]) root.addEventListener(ev, effacer);
  root.addEventListener("titan:history-updated", () => { version++; signes = null; if (root.titanAccountTransition?.active) return effacer(); if (vu && !encore(vu)) effacer(); attend = false; panne = false; partir(); });
  root.addEventListener("titan:history-error", () => { panne = true; if (attend) { attend = false; } plusTard(); });
  for (const ev of ["titan:pending-changed", "titan:flags-updated", "online", "offline"]) root.addEventListener(ev, plusTard);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(partir, 0)); else setTimeout(partir, 0);
})(window);
