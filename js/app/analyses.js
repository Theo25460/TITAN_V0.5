/* TITAN · Comparer et Bilan (HUMAN DESIGN III, lot L3 : PRO-06, PRO-12). Deux feuilles ouvertes depuis les Statistiques. Le serveur
   calcule (titan_compare_periods, titan_practice_report) et décide de l'accès TITAN+ ; une réponse qui ne se tient pas n'est jamais
   montrée. Comparer 4 semaines est gratuit (F38) : sans TITAN+, l'appareil calcule la même réponse (TitanReports.comparison). Le choix d'un réglage recalcule tout seul. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, V = root.TitanProgres;
  const { ecrire, texte } = UI;
  const T = (cle, v) => texte(`analyses.${cle}`, v), P = (cle, v) => texte(`progres.${cle}`, v);
  const F = () => root.TitanFormat, SP = () => root.TitanSports, D = () => root.TitanData;
  const DELAI = 15000;
  const zoneHoraire = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  /* ---------- Demander au serveur ---------- */
  /** Le compte et la connexion d'une demande : sa réponse ne vaut que pour eux. */
  const contexte = () => ({ owner: D().owner(), epoque: root.titanAccountTransition?.epoch, client: root.titanClient });
  const encore = (c) => c.owner === D().owner() && !D().isGuest() && c.client === root.titanClient && c.epoque === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
  /** Ce qui empêche de demander : une phrase, et parfois un bouton. */
  function empeche(phrases) {
    if (root.titanAccountTransition?.active) return { phrase: T("session") };
    if (D().isGuest()) return { phrase: phrases.invite, bouton: { libelle: texte("reglages.creer"), href: "/login?mode=signup&next=%2Fstats" } };
    if (!navigator.onLine) return { phrase: phrases.horsLigne };
    return root.titanClient ? null : { phrase: T("session"), reessayer: true };
  }
  /** Une réponse, ou une erreur : celle du serveur, ANNULE, ou DELAI après quinze secondes. */
  async function appeler(nom, options, arret = new AbortController()) {
    let demande = root.titanClient.rpc(nom, options), minuterie = null;
    if (typeof demande?.abortSignal === "function") demande = demande.abortSignal(arret.signal);
    const fin = new Promise((_, refuser) => {
      arret.signal.addEventListener("abort", () => refuser(new Error("ANNULE")), { once: true });
      minuterie = setTimeout(() => { refuser(new Error("DELAI")); arret.abort(); }, DELAI);
    });
    try {
      const { data, error } = await Promise.race([Promise.resolve(demande), fin]);
      if (error) throw error;
      return data;
    } finally { clearTimeout(minuterie); }
  }
  /** La mesure d'usage ne casse jamais ce qu'elle mesure. */
  const suivre = (...a) => { try { root.TitanAnalytics?.track(...a); } catch { /* sans mesure */ } };
  /** Un autre compte : tout ce qui est ouvert appartient au précédent. */
  const toutFermer = () => { for (const x of [...document.querySelectorAll("dialog[open]")].reverse()) /** @type {HTMLDialogElement} */ (x).close(); };
  const absente = (e) => e?.code === "PGRST202" || String(e?.message || "").includes("Could not find");
  const refus = (e) => (absente(e) ? { phrase: T("absent") } : { phrase: T(e?.message === "DELAI" ? "delai" : "erreur"), reessayer: true });

  /* ---------- Les jours des réponses ---------- */
  const midi = (cle) => new Date(`${cle}T12:00:00Z`);
  const veille = (cle) => { const d = midi(cle); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
  const jour = (cle, forme = { day: "numeric", month: "short" }) => midi(cle).toLocaleDateString("fr-FR", { timeZone: "UTC", ...forme });
  const duree = (n) => V.valeur("min", n);
  const seances = (n) => (n ? P("seances", { n }) : T("aucuneSeance"));
  /** Les séances d'une période, dans le carnet. */
  const versCarnet = (n, du, a, sport) => V.versListe({ du, au: veille(a), sport: sport || "", comptees: n });
  const estimees = (n) => (n ? `<p class="t-legende">${ecrire(T("estimees", { n }))}</p>` : "");

  /* ---------- Comparer ---------- */
  const SEMAINES = [4, 12, 26];
  const phraseComparaison = ({ recent: a, previous: b }) => (a.sessions + b.sessions ? T("contre", { recent: seances(a.sessions), avant: b.sessions ? F().number(b.sessions) : T("aucune") }) : T("contreRien"));
  function htmlComparaison(j) {
    const { recent: a, previous: b } = j, seul = (cle) => jour(cle).replace(/ /g, "\u00A0"), dates = (p) => `${seul(p.from)}\u00A0– ${seul(veille(p.to))}`;
    const lignes = [["seances", a.sessions, b.sessions, (n) => F().number(n)], ["jours", a.active_days, b.active_days, (n) => F().number(n)], ["temps", a.minutes, b.minutes, duree]];
    const difference = (x, y, dire) => (x === y ? T("egal") : `${x > y ? "+" : "−"}${dire(Math.abs(x - y))}`);
    return `<h3 class="t-section" data-titre tabindex="-1">${ecrire(phraseComparaison(j))}</h3>
      <table class="valeurs comparaison"><thead><tr><td></td><th scope="col">${ecrire(dates(a))}</th><th scope="col">${ecrire(dates(b))}</th><th scope="col">${ecrire(T("difference"))}</th></tr></thead>
      <tbody>${lignes.map(([cle, x, y, dire]) => `<tr><th scope="row">${ecrire(T(`colonnes.${cle}`))}</th><td class="n">${ecrire(dire(x))}</td><td class="n">${ecrire(dire(y))}</td><td class="n">${ecrire(difference(x, y, dire))}</td></tr>`).join("")}</tbody></table>
      <p class="t-legende">${ecrire(T("semainesEntieres"))}</p>${estimees(a.estimated_sessions + b.estimated_sessions)}
      ${UI.rangee({ titre: T("parSemaine"), action: true, attrs: { "data-detail": true, "aria-haspopup": "dialog" } })}${versCarnet(a.sessions + b.sessions, b.from, a.to, j.sport)}`;
  }
  function detailComparaison(j) {
    const rangs = [...j.previous.series, ...j.recent.series].reverse();
    UI.feuille({ titre: T("parSemaine"), contenu: `<table class="valeurs"><thead><tr><th scope="col">${ecrire(T("semaine"))}</th><th scope="col">${ecrire(T("colonnes.seances"))}</th><th scope="col">${ecrire(T("colonnes.temps"))}</th></tr></thead><tbody>${rangs.map((s) =>
      `<tr><th scope="row">${ecrire(jour(s.from))}</th><td class="n">${ecrire(F().number(s.sessions))}</td><td class="n">${ecrire(duree(s.minutes))}</td></tr>`).join("")}</tbody></table>` });
  }

  /* ---------- Bilan ---------- */
  const BILANS = ["month:0", "month:1", "year:0", "year:1"];
  const nomPeriode = (j) => (j.period === "year" ? j.from.slice(0, 4) : jour(j.from, { month: "long" }));
  const phraseBilan = (j) => T("en", { seances: seances(j.sessions), periode: nomPeriode(j) });
  function valeursBilan(j) {
    const mois = j.period === "year", noms = j.series.map((s) => jour(s.from, mois ? { month: "long" } : { weekday: "long", day: "numeric" }));
    return { mois, noms, minutes: j.series.map((s) => s.minutes) };
  }
  function htmlBilan(j) {
    const titre = `<h3 class="t-section" data-titre tabindex="-1">${ecrire(phraseBilan(j))}</h3>`;
    if (!j.sessions) return titre;
    const { mois, noms, minutes } = valeursBilan(j), k = minutes.indexOf(Math.max(...minutes)), n = noms.length;
    const phrase = T(mois ? "grosMois" : "grosJour", { jour: noms[k], duree: duree(minutes[k]) });
    const reperes = [0, Math.floor((n - 1) / 2), n - 1].filter((i, r, tous) => tous.indexOf(i) === r).map((index) => ({ index, texte: jour(j.series[index].from, mois ? { month: "short" } : undefined) }));
    const sports = j.sports.slice().sort((x, y) => y.minutes - x.minutes).map((s) => UI.rangee({ visuel: UI.sport({ icone: SP().iconOf(s.sport), famille: SP().familyOf(s.sport) }), titre: SP().label(s.sport), detail: P("seances", { n: s.sessions }), complement: duree(s.minutes), attrs: { "data-bilan-sport": s.sport } })).join("");
    return `${titre}${V.chiffres([["seances", P("total.seances", { n: j.sessions }), F().number(j.sessions)], ["jours", P("total.jours", { n: j.active_days }), F().number(j.active_days)], ["temps", P("total.temps"), duree(j.minutes)]])}${estimees(j.estimated_sessions)}
      <section class="reponse">${UI.barres({ phrase, ...V.enHeures(minutes), libelles: noms, reperes, enCours: j.current, niveau: 4, tableau: false })}${UI.boutonIcone({ icone: "chevron", nom: P("valeurs", { phrase }), attrs: { "data-detail": true, "aria-haspopup": "dialog" } })}</section>
      <h4 class="t-ligne">${ecrire(T("parSport"))}</h4>${sports}${versCarnet(j.sessions, j.from, j.to, null)}`;
  }
  function detailBilan(j) {
    const { mois, noms, minutes } = valeursBilan(j), titre = T(mois ? "parMois" : "parJour");
    UI.feuille({ titre, contenu: V.lignesValeurs(titre, noms.map((nom, k) => [nom, minutes[k] ? duree(minutes[k]) : P("rien")]).reverse()) });
  }
  function telecharger(j) {
    const url = URL.createObjectURL(new Blob([root.TitanReports.csv(j, (id) => SP().label(id))], { type: "text/csv;charset=utf-8" })), a = document.createElement("a");
    a.href = url; a.download = `titan-bilan-${j.period}-${j.from}.csv`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ---------- Les deux genres d'analyse, avec ce qui les distingue ---------- */
  const compte = () => root.state?.user?.id || "";
  const nomSemaines = (n) => T("semaines", { n });
  const abonne = () => root.state?.user?.is_elite === true;
  /** La réponse calculée sur cet appareil ; null si le carnet n'y est pas encore pour les deux périodes. */
  function comparerIci(demande, owner) {
    const j = root.TitanReports.comparison(root.state?.history || [], demande, owner);
    return j && root.TitanHistoryWindow?.covers?.(root.titanHistoryCoverageOf?.(compte()), Date.parse(`${j.previous.from}T00:00:00`)) !== false ? j : null;
  }
  const GENRES = {
    comparison: {
      titre: "comparer", fonction: "titan_compare_periods", visite: "analysis_comparison_viewed", plus: "plusComparer",
      depart: () => ({ weeks: 4, sport: V.lireFiltre(compte()).sport || null }), libre: (o) => o.weeks === root.TitanReports.FREE_WEEKS,
      demande: (o) => ({ p_weeks: o.weeks, p_sport: o.sport, p_timezone: zoneHoraire() }),
      valide: (j, o, owner) => root.TitanReports.validComparison(j, o, owner),
      phrase: phraseComparaison, html: htmlComparaison, detail: detailComparaison,
      reglages: (o) => [["sport", V.nomSport(o.sport), o.sport ? SP().iconOf(o.sport) : ""], ["semaines", nomSemaines(o.weeks), ""]],
      choix: {
        sport: (o) => ({ titre: P("choisirSport"), options: V.optionsSport(root.state?.history || []), actif: o.sport || "", poser: (id) => ({ ...o, sport: id || null }) }),
        semaines: (o) => ({ titre: T("choisirSemaines"), options: SEMAINES.map((n) => ({ id: String(n), libelle: nomSemaines(n), note: n === root.TitanReports.FREE_WEEKS || abonne() ? "" : P("titanPlus") })), actif: String(o.weeks), poser: (id) => ({ ...o, weeks: Number(id) }) }),
      },
    },
    report: {
      titre: "bilan", fonction: "titan_practice_report", visite: "analysis_report_viewed", plus: "plusBilan",
      depart: () => ({ period: "month", offset: 0 }), libre: () => false,
      demande: (o) => ({ p_period: o.period, p_offset: o.offset, p_timezone: zoneHoraire() }),
      valide: (j, o, owner) => root.TitanReports.valid(j, o, owner),
      phrase: phraseBilan, html: htmlBilan, detail: detailBilan,
      reglages: (o) => [["bilan", T(`bilans.${o.period}:${o.offset}`), ""]],
      choix: { bilan: (o) => ({ titre: T("choisirBilan"), options: BILANS.map((id) => ({ id, libelle: T(`bilans.${id}`) })), actif: `${o.period}:${o.offset}`, poser: (id) => ({ period: id.split(":")[0], offset: Number(id.split(":")[1]) }) }) },
    },
  };
  /** « 4 semaines, course », « Le mois dernier » : le nom d'un réglage. */
  const decrire = (genre, o) => (genre === "report" ? T(`bilans.${o.period}:${o.offset}`) : texte("vuesGardees.decrire", { n: o.weeks, sport: V.minuscule(V.nomSport(o.sport)) }));

  /* ---------- La feuille ---------- */
  function ouvrir(genre, options = null) {
    const G = GENRES[genre], fin = new AbortController();
    let reglage = options || G.depart(), resultat = null, ecrit = "", acces = true, vues = [];
    /** @type {AbortController | null} */
    let arret = null;
    const d = UI.feuille({ titre: T(G.titre), large: true, surFermeture: () => { arret?.abort(); fin.abort(); },
      contenu: `<div class="puces" data-reglages></div><p class="hors-ecran" role="status" data-dit></p><div data-corps aria-busy="false"></div><div data-suite></div>` });
    d.dataset.analyse = genre;
    const ou = (s) => /** @type {HTMLElement} */ (d.querySelector(s)), corps = ou("[data-corps]"), dire = (t) => { ou("[data-dit]").textContent = t; };

    function autour() {
      ou("[data-reglages]").innerHTML = acces || genre === "comparison" ? G.reglages(reglage).map(([id, libelle, icone]) => UI.filtre({ libelle, icone, actif: id === "sport" && Boolean(reglage.sport), choix: true, attrs: { "data-choisir": id } })).join("") : "";
      const cle = (o) => JSON.stringify([o.weeks, o.sport, o.period, o.offset]), gardee = vues.some((v) => v.kind === genre && cle(v.options) === cle(reglage));
      const garder = resultat && acces && !gardee ? UI.bouton({ libelle: texte("vuesGardees.garder"), genre: "second", attrs: { "data-garder": true } }) : "";
      const fichier = resultat && genre === "report" && resultat.sessions ? UI.bouton({ libelle: T("telecharger"), genre: "second", attrs: { "data-telecharger": true } }) : "";
      ou("[data-suite]").innerHTML = `${vues.length ? UI.rangee({ titre: texte("vuesGardees.titre"), complement: F().number(vues.length), action: true, attrs: { "data-mes-vues": true, "aria-haspopup": "dialog" } }) : ""}${garder || fichier ? `<div class="pg-suite">${fichier}${garder}</div>` : ""}`;
    }
    /** Le focus reste sur la même commande ; si elle a disparu, il va au titre de la feuille. */
    function garderFocus(changer) {
      const actif = document.activeElement, cle = actif && d.contains(actif) ? ["data-choisir", "data-detail", "data-garder", "data-telecharger", "data-mes-vues", "href"].map((a) => (actif.hasAttribute(a) ? `[${a}="${CSS.escape(actif.getAttribute(a) || "")}"]` : "")).find(Boolean) : null;
      const dedans = Boolean(actif) && d.contains(actif);
      changer();
      if (dedans && !actif.isConnected) /** @type {HTMLElement | null} */ ((cle && d.querySelector(cle)) || d.querySelector("h2"))?.focus({ preventScroll: true });
    }
    const peindre = (html) => garderFocus(() => { corps.innerHTML = ecrit = html; autour(); });
    /** calme : une offre, pas une panne. Elle s'annonce sans alerte. */
    function montrerRefus({ phrase, bouton = null, reessayer = false, calme = false }) {
      resultat = null;
      peindre(`<p class="t-texte"${calme ? "" : ' role="alert"'}>${ecrire(phrase)}</p>${reessayer ? UI.bouton({ libelle: texte("commun.reessayer"), genre: "second", attrs: { "data-reessayer": true } }) : bouton ? UI.bouton(bouton) : ""}`);
    }
    async function compterVues() {
      const c = contexte(), liste = await root.TitanVues?.lire(fin)?.catch(() => null);
      if (d.open && encore(c) && liste) { vues = liste.views; garderFocus(autour); }
    }
    const gardee = (vue) => { vues = [vue, ...vues]; garderFocus(autour); dire(texte("vuesGardees.gardee")); compterVues(); };

    function montrer(j, geste) {
      resultat = j;
      const html = G.html(j);
      if (html !== ecrit) peindre(html); else autour();
      dire(G.phrase(j));
      if (geste) suivre(G.visite);
    }
    /** Les 4 semaines gratuites : le carnet de cet appareil suffit, avec ou sans réseau. */
    function montrerIci(geste) {
      const demande = G.demande(reglage), owner = D().owner(), j = comparerIci(demande, owner);
      corps.setAttribute("aria-busy", "false");
      if (!j) { const phrase = texte("commun.journal.encore"); dire(phrase); return montrerRefus({ phrase, calme: true }); }
      if (!G.valide(j, demande, owner)) return montrerRefus({ phrase: T("erreur"), reessayer: true });
      montrer(j, geste);
    }

    /** geste : la personne vient de le demander. Sinon, une mise à jour : l'ancien résultat reste en place jusqu'au nouveau, et une panne se tait. */
    async function calculer(geste, { fichier = false } = {}) {
      const bloque = empeche({ invite: T("invite"), horsLigne: T("horsLigne") });
      arret?.abort();
      if (G.libre(reglage) && !D().isGuest() && !root.titanAccountTransition?.active && (!abonne() || !navigator.onLine)) { acces = abonne(); return montrerIci(geste); }
      if (bloque) { corps.setAttribute("aria-busy", "false"); if (geste || !resultat) montrerRefus(bloque); return; }
      const c = contexte(), mien = arret = new AbortController(), demande = G.demande(reglage), actuel = () => arret === mien && d.open && encore(c);
      corps.setAttribute("aria-busy", "true");
      if (!fichier && (geste || !resultat)) { resultat = null; peindre(UI.squelette()); }
      if (geste) dire(T("calcul"));
      try {
        const j = await appeler(G.fonction, demande, mien);
        if (!actuel()) return;
        if (j?.version !== 1 || j.owner !== c.owner) throw new Error("REPONSE");
        if (j.available === false && j.reason === "premium_required") {
          acces = false;
          if (G.libre(reglage)) return montrerIci(geste);
          dire(T(G.plus));
          return montrerRefus({ calme: true, phrase: T(G.plus), bouton: { libelle: T("voirPlus"), genre: "second", href: "/profile#titan-plus" } });
        }
        if (!G.valide(j, demande, c.owner)) throw new Error("REPONSE");
        acces = true;
        montrer(j, geste && !fichier);
        if (fichier) { telecharger(j); UI.message({ texte: T("telecharge") }); suivre("analysis_report_exported"); }
      } catch (e) {
        if (!actuel()) return;
        dire("");
        const r = refus(e);
        if (fichier) UI.message({ texte: r.phrase }); else if (geste || !resultat) montrerRefus(r);
      } finally { if (arret === mien) corps.setAttribute("aria-busy", "false"); }
    }

    async function choisir(quoi) {
      const { titre, options: liste, actif, poser } = G.choix[quoi](reglage), choix = await UI.choisir({ titre, options: liste, actif });
      if (!d.open) return;
      if (choix !== null && choix !== actif) { reglage = poser(choix); autour(); calculer(true); }
      /** @type {HTMLElement | null} */ (d.querySelector(`[data-choisir="${quoi}"]`))?.focus({ preventScroll: true });
    }
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-choisir], [data-detail], [data-reessayer], [data-garder], [data-telecharger], [data-mes-vues]") : null;
      if (!(b instanceof HTMLElement)) return;
      const q = b.dataset;
      if (q.choisir) choisir(q.choisir);
      else if ("detail" in q) G.detail(resultat);
      else if ("reessayer" in q) calculer(true);
      else if ("telecharger" in q) calculer(false, { fichier: true });
      else if ("garder" in q) root.TitanVues.garder(genre, reglage, gardee);
      else root.TitanVues.ouvrir({ surOuverture: () => d.close(), surChangement: compterVues });
    });
    root.addEventListener("titan:account-changing", toutFermer, { signal: fin.signal });
    const actualiser = () => { if (!document.hidden) calculer(false); };
    for (const ev of ["titan:history-updated", "online"]) root.addEventListener(ev, actualiser, { signal: fin.signal });
    document.addEventListener("visibilitychange", actualiser, { signal: fin.signal });
    calculer(true);
    if (!empeche({})) compterVues();
    return d;
  }

  root.TitanAnalyses = { contexte, encore, empeche, appeler, absente, suivre, toutFermer, decrire, ouvrir };
  root.TitanComparer = { ouvrir: (options = null) => ouvrir("comparison", options) };
  root.TitanBilan = { ouvrir: (options = null) => ouvrir("report", options) };
})(window);
