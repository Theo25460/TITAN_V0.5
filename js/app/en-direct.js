/* TITAN · Une séance en direct (HUMAN DESIGN III, lot L2 : SEA-14 à SEA-20). Un seul écran pour tous les sports : le temps en très
   grand, quatre mesures au plus, trois boutons. Le moteur (js/core/live-engine.js) ne change pas et n'est jamais recopié ici : ce
   fichier l'affiche, lui transmet les gestes et garde la séance sur l'appareil (titan_live_v1). La saisie et l'enregistrement sont
   dans js/app/seance.js, qui ouvre « Terminer ». Le GPS (js/app/sortie.js) part du même bouton quand il est possible ; sinon, rien
   ne le promet et la séance se chronomètre. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const V = () => root.TitanLiveVoies;
  const L = () => root.TitanLiveEngine;
  const S_ = () => root.TitanSports;
  const t = (cle, valeurs) => texte(`direct.${cle}`, valeurs);
  const virgule = (v) => String(v ?? "").replace(".", ",");
  const nombre = (v) => { const n = Number(String(v ?? "").replace(",", ".")); return String(v ?? "").trim() !== "" && Number.isFinite(n) ? n : null; };
  const majuscule = (m) => String(m).charAt(0).toUpperCase() + String(m).slice(1);
  /** 5:00, puis 1:05:00. */
  const horloge = (s) => { const n = Math.max(0, Math.floor(s)), h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60); return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(n % 60).padStart(2, "0")}`; };

  /* ---------- Les mots du sport ----------
     Le moteur nomme certaines unités avec des mots d'aventure (une borne, une frappe) : pendant l'effort, on dit un tour, une série. */
  const MOTS = { frappe: "serie", palier: "serie", tableau: "passage", lecture: "passage", borne: "tour", refuge: "tour", relais: "tour", amer: "tour", ilot: "tour", souffle: "tour" };
  function mot(conf, n) {
    const { id, one, many } = conf.beat, cle = MOTS[id] || (one === "vague" ? "tour" : "");
    return cle ? t(`mots.${cle}`, { n }) : majuscule(n > 1 ? many : one);
  }
  /** Le bouton du milieu : ce que ce sport compte. Une cloche compte seule ses rounds ; on y note alors un tour, comme ailleurs. */
  const GENRES = { sets: "set", wall: "attempt", legs: "leg" };
  function geste(sport) {
    const c = V().resolve(sport);
    let genre = GENRES[c.panel] || "lap";
    if (c.panel === "score") genre = { joute: "game", cible: "end" }[c.voie] || "period";
    if (c.panel === "rounds" && !c.plan.workS) genre = "attempt";
    if (c.panel === "flow" && c.plan.kind === "routine") genre = "routine";
    const nom = genre !== "lap" || ["log"].includes(c.panel) ? mot(c, 1) : t("mots.tour", { n: 1 });
    // Ces gestes demandent une précision : le bouton ouvre une feuille.
    return { genre, nom, feuille: ["set", "game", "end", "routine"].includes(genre) || (genre === "attempt" && c.panel === "wall") };
  }

  /* ---------- Partir ----------
     Sans aucun réglage, la séance part comme elle partait : « atteindre », sans objectif, sans mission, plan habituel du sport. */
  function creer(sport, reglages, { logs = [], graine, proprietaire = null, maintenant = Date.now() }) {
    const r = reglages || {}, conf = V().resolve(sport), ctx = root.TitanLivePrepare.context(sport, logs, { now: maintenant });
    const intention = V().INTENTS[r.intention] ? r.intention : "atteindre", libre = intention === "explorer", prevu = Math.round(nombre(r.nombre) || 0);
    return L().create({
      sportId: sport, intent: intention, immersion: r.audio ? "audio" : conf.defaultImmersion, seed: graine, owner: proprietaire, recovery: false, project: false,
      baseline: ctx.baseline, echo: intention === "depasser" ? ctx.echo : null, reference: libre ? null : ctx.reference,
      goal: !libre && r.objectif && nombre(r.valeur) > 0 ? { kind: r.objectif, value: nombre(r.valeur) } : null,
      plan: prevu > 0 && conf.plan.count ? { count: Math.min(99, prevu) } : undefined, knownExercises: ctx.knownExercises,
    });
  }

  /* ---------- L'écran ---------- */
  /** Quatre mesures au plus, celles du sport. action : la mesure se touche. */
  function mesures(etat, maintenant, saisie = {}) {
    const c = V().resolve(etat.sport), v = L().view(etat, maintenant), liste = [], g = geste(etat.sport).genre;
    const poser = (cle, valeur, nom, plus = {}) => liste.push({ cle, valeur: String(valeur), nom, ...plus });
    const de = (genre) => etat.beats.filter((b) => b.kind === genre);
    const compte = (genre, prevu = 0) => { const n = de(genre).length; poser("compte", prevu > 1 ? t("sur", { n, de: prevu }) : n, mot(c, n)); };
    const repos = () => { if (v.restLeftS !== null) poser("repos", horloge(v.restLeftS), t("repos")); };
    if (g === "set") {
      const charge = nombre(saisie.load) > 0 ? ` × ${virgule(saisie.load)}` : "";
      poser("exercice", saisie.reps ? `${saisie.reps}${charge}` : "–", saisie.exercise || t("exercice"), { unite: charge ? "kg" : "", action: "exercice", large: true });
      compte("set"); repos();
    } else if (c.panel === "wall") {
      compte("attempt"); poser("reussis", de("attempt").filter((b) => ["send", "flash"].includes(b.data.result)).length, t("reussis")); repos();
    } else if (g === "attempt") { compte("attempt"); repos(); }
    else if (g === "game") {
      poser("moi", Number(v.fields.pointsWon) || 0, t("moi"), { action: "point-moi", dit: t("point.moi") });
      poser("adversaire", Number(v.fields.pointsLost) || 0, t("adversaire"), { action: "point-adversaire", dit: t("point.adversaire") });
      const gagnees = de("game").filter((b) => b.data.won).length;
      poser("compte", `${gagnees}–${de("game").length - gagnees}`, mot(c, 2));
    } else if (g === "period") compte("period", v.planCount);
    else if (g === "end") {
      const scores = de("end").map((b) => b.data.score).filter(Number.isFinite);
      compte("end");
      if (scores.length) { poser("dernier", virgule(scores[scores.length - 1]), t("dernierScore")); poser("score", virgule(Math.round(scores.reduce((a, b) => a + b, 0) * 100) / 100), t("score")); }
    } else if (g === "routine") compte("routine");
    else if (g === "leg") {
      compte("leg", v.planCount);
      const dernier = de("leg").pop();
      poser("encours", horloge(v.activeS - (dernier ? dernier.at : 0)), t("segment"));
    } else {
      if (v.bell && v.bell.phase !== "done") { poser("cloche", t("sur", { n: v.bell.round, de: v.bell.of }), mot(c, 1)); poser("phase", horloge(v.bell.leftS), t(v.bell.phase === "work" ? "effort" : "repos")); }
      const tours = de("lap");
      if (tours.length) {
        if (!v.bell) poser("compte", tours.length, c.panel === "log" ? mot(c, tours.length) : t("mots.tour", { n: tours.length }));
        poser("tour", horloge(tours[tours.length - 1].at - (tours.length > 1 ? tours[tours.length - 2].at : 0)), t("dernierTour"));
      }
    }
    return liste.slice(0, 4);
  }
  const chiffre = (m) => `<span class="n t-chiffre"><span data-valeur>${ecrire(m.valeur)}</span>${m.unite ? `<small>${ecrire(m.unite)}</small>` : ""}</span><span class="t-secondaire">${ecrire(m.nom)}</span>`;
  const dessinerMesures = (liste) => liste.map((m) => (m.action
    ? `<button type="button" class="mesure-direct${m.large ? " large" : ""}" data-mesure-direct="${m.cle}" data-direct="${m.action}"${m.dit ? ` aria-label="${esc(`${m.dit} : ${m.valeur}`)}"` : ' aria-haspopup="dialog"'}>${chiffre(m)}</button>`
    : `<div class="mesure-direct${m.large ? " large" : ""}" data-mesure-direct="${m.cle}">${chiffre(m)}</div>`)).join("");
  const signature = (liste) => liste.map((m) => `${m.cle}|${m.nom}|${m.unite || ""}`).join("/");

  /** L'objectif choisi : une barre et ce qui reste, en une ligne. */
  function reste(etat, maintenant) {
    const g = L().view(etat, maintenant).goal;
    if (!g || !etat.goal || etat.goal.kind !== "time") return "";
    const manque = Math.ceil(g.target - g.value);
    return `${UI.barre({ valeur: g.value, max: g.target, nom: t("objectif") })}<p class="t-secondaire">${ecrire(manque > 0 ? t("encore", { v: root.TitanFormat.duration(manque) }) : t("atteint"))}</p>`;
  }
  const pictogramme = (sport) => UI.sport({ icone: S_().iconOf(sport), famille: S_().familyOf(sport) });

  /** Tout l'écran pendant la séance. absence : la page était fermée, on demande si ce temps compte. */
  function ecran(etat, maintenant, saisie = {}, { absence = null } = {}) {
    const v = L().view(etat, maintenant), pause = etat.status === "paused", g = geste(etat.sport), temps = horloge(v.activeS), liste = mesures(etat, maintenant, saisie);
    return `<section class="direct${pause ? " en-pause" : ""}" data-ecran-direct aria-label="${esc(t("encours"))}">
      <header class="direct-tete">${pictogramme(etat.sport)}<h1 class="t-section" tabindex="-1">${ecrire(S_().label(etat.sport))}</h1><span class="t-secondaire" role="status" data-etat-direct>${pause ? ecrire(t("enPause")) : ""}</span></header>
      ${absence ? `<div class="absence" role="group" aria-label="${esc(t("fermee", { v: root.TitanFormat.duration(Math.max(1, Math.round(absence.gapS / 60))) }))}"><p class="t-ligne">${ecrire(t("fermee", { v: root.TitanFormat.duration(Math.max(1, Math.round(absence.gapS / 60))) }))}</p><div class="duo">${UI.bouton({ libelle: t("garder"), genre: "second", petit: true, attrs: { "data-direct": "garder-temps" } })}${UI.bouton({ libelle: t("retirer"), genre: "second", petit: true, attrs: { "data-direct": "retirer-temps" } })}</div>${absence.since && root.TitanNouvelle?.structuree?.() ? UI.bouton({ libelle: t("terminerA", { heure: root.TitanFormat.time(new Date(absence.since)) }), genre: "texte", petit: true, attrs: { "data-direct": "terminer-a" } }) : ""}</div>` : ""}
      <div class="direct-centre">
        <p class="n t-tres-grand-chiffre${temps.length > 5 ? " long" : ""}" role="timer" aria-label="${esc(t("duree"))}" data-temps style="--n:${temps.length}">${temps}</p>
        <div class="mesures-direct" data-mesures data-signature="${esc(signature(liste))}">${dessinerMesures(liste)}</div>
        <div class="direct-objectif" data-reste>${reste(etat, maintenant)}</div>
      </div>
      <p class="t-secondaire direct-note">${ecrire(t("ecran"))}</p>
      <div class="direct-pied">
        <button type="button" class="bt j s" data-direct="pause">${UI.icone(pause ? "play" : "pause")}<span>${ecrire(t(pause ? "reprendre" : "pause"))}</span></button>
        <button type="button" class="bt c" data-direct="geste"${g.feuille && g.genre !== "set" ? ' aria-haspopup="dialog"' : ""}>${UI.icone(g.genre === "lap" ? "flag" : "plus")}<span>${ecrire(g.nom)}</span></button>
        <button type="button" class="bt c arreter" data-direct="arreter" aria-haspopup="dialog">${UI.icone("stop")}<span>${ecrire(t("arreter"))}</span></button>
      </div></section>`;
  }

  /** SEA-20 : le GPS s'ajoute au même « En direct » si le drapeau, le sport, l'appareil et la permission le permettent. */
  const gpsPossible = (sport, { drapeau, position, refusee }) => Boolean(drapeau && position && !refusee && root.TitanGpsEngine?.isGpsSport(sport));

  /** Avant de partir : le sport et le temps à zéro, la dernière fois (ses deux mesures, puis son dessin), et un bouton. attente : une autre séance est gardée sur cet appareil.
      gps : vrai ou faux quand il est possible, absent sinon. */
  function preparation({ sport, entete, onglets, attente, gps, derniere = "" }) {
    const visuel = UI.sport({ icone: S_().iconOf(sport), famille: S_().familyOf(sport) });
    return `${entete || ""}<section class="direct-avant" data-avant-direct>${onglets || ""}
      <div class="direct-centre direct-carton" data-famille="${esc(S_().familyOf(sport))}">${visuel}<p class="n t-tres-grand-chiffre" aria-hidden="true">0:00</p></div>
      <section class="direct-derniere" data-dessin>${derniere ? `<p class="t-texte" data-derniere>${ecrire(t("derniere", { mesures: derniere }))}</p>` : ""}</section>
      ${attente || gps === undefined ? "" : UI.interrupteur({ libelle: t("gps"), coche: gps, attrs: { "data-gps": true } })}
      ${attente ? UI.bandeau({ texte: t(`attente.${attente}`) }) : `<p class="t-secondaire direct-note">${ecrire(t(gps ? "ecranGps" : "ecran"))}</p>`}
      <div class="saisie-pied direct-depart">${attente ? UI.bouton({ libelle: t("ouvrir"), attrs: { "data-direct": "ouvrir" } })
    : `${UI.bouton({ libelle: t("demarrer"), seance: true, icone: "play", attrs: { "data-direct": "demarrer", "data-sport": sport } })}${UI.boutonIcone({ icone: "settings", nom: t("reglages"), attrs: { "data-direct": "reglages", "aria-haspopup": "dialog" } })}`}</div></section>`;
  }

  /* ---------- Terminer ----------
     Ce que le moteur donnait déjà à la saisie, dans les champs de la saisie. La séance reste en pause : « Reprendre » est possible. */
  function versSaisie(etat, maintenant) {
    const fin = etat.status === "ended" ? etat : L().step(etat, { type: "end" }, maintenant).state;
    const d = L().toDraft(fin), corps = V().resolve(etat.sport).voie === "corps", forme = S_().formOf(d.sport), s = (v) => (v === null || v === undefined ? "" : String(v));
    const essais = fin.beats.filter((b) => b.kind === "attempt"), reussis = essais.filter((b) => ["send", "flash"].includes(b.data.result)), cotes = {};
    for (const b of reussis) if (b.data.grade) cotes[b.data.grade] = (cotes[b.data.grade] || 0) + 1;
    const connues = Object.values(root.TitanSaisie.ECHELLES).find((liste) => Object.keys(cotes).length && Object.keys(cotes).every((c) => liste.includes(c))) || [];
    return {
      sport: d.sport, durH: d.durationMin >= 60 ? String(Math.floor(d.durationMin / 60)) : "", durM: String(d.durationMin % 60), durS: "", extras: { ...d.extras }, live: L().journal(fin),
      exercises: (d.exercises || []).map((e) => ({ name: e.name, variant: "", kind: corps ? "bodyweight" : "weighted", ouvert: false, sets: e.setRows.map((r) => ({ weight: s(r.load), reps: s(r.reps), rir: s(r.rir), seconds: s(r.hold), faite: true })) })),
      ...(forme === "climbing" ? { cotes, compteurs: { attempts: essais.length ? String(essais.length) : "", successes: reussis.length ? String(reussis.length) : "", best: connues.filter((c) => cotes[c]).pop() || "" } } : {}),
    };
  }

  /** Ce que la voix dit : le repos, l'objectif, les étapes d'un plan, l'eau, une longue pause. Le reste du moteur reste muet ici. */
  function voix(rappel, etat, maintenant) {
    if (!["goal_half", "goal_done", "stage", "rest_over", "hydrate", "long_pause"].includes(rappel.id)) return "";
    if (rappel.id !== "stage") return t(`voix.${rappel.id}`);
    const e = L().stages?.(etat, maintenant) || L().view(etat, maintenant).stages;
    return etat.plan.kind === "time" || !e ? "" : t("voix.stage", { n: e.reached, de: e.of });
  }

  const api = { gpsPossible, creer, geste, mot, mesures, ecran, preparation, versSaisie, voix, horloge, reste };
  root.TitanDirect = Object.assign(root.TitanDirect || {}, api);
  if (typeof module !== "undefined") module.exports = root.TitanDirect;
  if (typeof document === "undefined") return;

  /* ---------- Sur la page ----------
     hote : ce que js/app/seance.js prête. racine(), compte(), logs(), habitudes(sport), terminer(etat, saisie), partie(sport), finie(). */
  let hote = null, etat = null, absence = null, /** @type {any} */ rapport = null, saisie = {}, affichee = false, minuterie = 0, dernier = 0, veille = null, ecrite = "";
  /** @type {Record<string, any>} */
  let reglages = {};
  let suivre = true, refusee = false, permission = null;
  const drapeauGps = () => root.titanFlags?.enabled?.("screens.gps", false) === true;
  /** Vrai : la séance suit le GPS. Faux : la personne l'a coupé. Absent : il n'est pas possible ici. */
  const avecGps = (sport) => (gpsPossible(sport, { drapeau: drapeauGps(), position: Boolean(root.navigator.geolocation?.watchPosition) && root.isSecureContext !== false, refusee }) ? suivre : undefined);
  /** Une position déjà refusée se sait sans rien demander : le chronomètre prend sa place. */
  function lirePermission() {
    if (permission || !drapeauGps()) return;
    permission = Promise.resolve(root.navigator.permissions?.query({ name: "geolocation" })).then((etatPermission) => {
      const lue = () => { const avant = refusee; refusee = etatPermission?.state === "denied"; if (avant !== refusee && hote.racine()?.querySelector("[data-avant-direct]")) hote.redessiner(); };
      lue();
      if (etatPermission) etatPermission.onchange = lue;
    }).catch(() => { /* navigateur sans cette question : « Démarrer » la posera */ });
  }
  const cle = (compte = hote.compte()) => `titan_live_v1:${compte}`;
  const lire = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
  const GARDEE_MS = 2 * 86400000;

  /* Le moteur pèse 170 ko et ne sert que là : la page de saisie le charge quand « En direct » s'ouvre, ou quand elle n'a rien à faire. */
  const adresses = (document.currentScript?.dataset.moteur || "").split(" ").filter(Boolean);
  let moteur = null;
  function charger() {
    if (L() && V() && root.TitanLivePrepare) return Promise.resolve();
    moteur ||= Promise.all(adresses.map((src) => new Promise((fait, rate) => {
      const s = document.createElement("script");
      Object.assign(s, { src, async: false, onload: fait, onerror: () => rate(new Error(src)) });
      document.head.append(s);
    }))).catch((e) => { moteur = null; throw e; });
    return moteur;
  }

  /* Le dessin de la dernière séance de ce sport, ou le relief la première fois. Ses fichiers arrivent après l'écran ; sans eux, la phrase suffit. */
  const DESSIN = { TitanProgres: "/js/app/progres.js?v=1", TitanFiche: "/js/app/fiche.js?v=1", TitanImage: "/js/core/image-seance.js?v=1", TitanPublication: "/js/app/publication.js?v=1" };
  async function dessinerDerniere(place, { log = null }) {
    if (!place || root.matchMedia("(min-width: 1100px)").matches) return; // sur ordinateur, la dernière séance entière est à côté
    const N = root.TitanNouvelle;
    if (!root.TitanPublication || !root.TitanImage) try { await Promise.all([N.charger(DESSIN), N.style("/css/titan/publication.css?v=1")]); } catch { return; }
    if (place.isConnected) place.innerHTML = log ? root.TitanPublication.rappelHtml(log, UI.texte("saisie.apercu.avant")) : root.TitanPublication.reliefHtml();
  }

  /* ---------- Garder la séance ---------- */
  function garder(tout = true) {
    const m = Date.now();
    if (!etat || (!tout && m - dernier < 10000)) return;
    dernier = m;
    ecrite = etat.seed;
    try { localStorage.setItem(cle(), JSON.stringify({ state: etat, savedAt: m, ...(rapport ? { rapport } : {}) })); } catch { /* sans place, la séance continue à l'écran */ }
  }
  /** Ce qui est tapé dans « Terminer » se garde à côté de la séance, jusqu'à l'enregistrement. */
  function rapporter(graine, valeurs) {
    if (etat?.seed !== graine) return;
    rapport = valeurs;
    garder();
  }
  /** La séance est enregistrée ou abandonnée : cet appareil ne la garde plus. */
  function oublier(compte = hote.compte(), graine = etat?.seed) {
    const k = cle(compte);
    if (lire(k)?.state?.seed === graine) { try { localStorage.removeItem(k); } catch { /* rien à retirer */ } }
    if (etat?.seed === graine) { etat = null; absence = null; rapport = null; saisie = {}; masquer(); }
  }
  async function reprendre() {
    const compte = hote.compte(), garde = lire(cle(compte));
    if (!garde?.state || garde.state.v !== 1 || Date.now() - garde.savedAt > GARDEE_MS || !root.SPORTS_CONFIG?.[garde.state.sport]) return "";
    await charger();
    if (hote.compte() !== compte) return "";
    const r = L().resume(garde.state, Date.now());
    if (!r) return "";
    etat = r.state;
    rapport = garde.rapport || null;
    absence = r.out.find((o) => o.type === "interrupted") || null;
    // Une séance arrêtée par l'ancien écran attendait son rapport : elle se rouvre en pause, avec « Arrêter » pour la terminer.
    if (etat.status === "ended") Object.assign(etat, { status: "paused", ended: null, pausedAt: Date.now() });
    saisie = depart(etat.sport);
    garder();
    return etat.sport;
  }

  /* ---------- Le moteur ---------- */
  function envoyer(entree) {
    if (!etat) return;
    const r = L().step(etat, entree, Date.now());
    etat = r.state;
    for (const o of r.out) if (o.type === "cue" && o.cue.channels.includes("audio")) dire(voix(o.cue, etat, Date.now()));
    garder(entree.type !== "tick");
    if (entree.type === "tick") rafraichir(); else dessiner();
  }
  function dire(phrase) {
    if (!phrase || !root.speechSynthesis || root.speechSynthesis.speaking) return;
    try { root.speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(phrase), { lang: "fr-FR" })); } catch { /* sans voix, l'écran suffit */ }
  }
  async function eveiller(oui) {
    try {
      if (oui && !veille && navigator.wakeLock) { veille = await navigator.wakeLock.request("screen"); veille.addEventListener?.("release", () => { veille = null; }); if (!affichee) eveiller(false); }
      if (!oui && veille) { const v = veille; veille = null; await v.release(); }
    } catch { veille = null; }
  }

  /* ---------- Dessiner ---------- */
  /** Le premier exercice de la dernière fois est prêt : une série se note alors d'un toucher. */
  function depart(sport) {
    const e = geste(sport).genre === "set" ? hote.habitudes(sport).exercices[0] : null;
    const faites = (etat?.beats || []).filter((b) => b.kind === "set"), d = faites[faites.length - 1]?.data;
    return d ? { exercise: d.exercise || "", reps: String(d.reps ?? ""), load: d.load ? String(d.load) : "" } : e ? { exercise: e.name, reps: String(e.sets[0]?.reps ?? ""), load: Number(e.sets[0]?.weight) > 0 ? String(e.sets[0].weight) : "" } : {};
  }
  function dessiner() {
    const racine = hote.racine();
    if (!etat || !racine) return;
    const actif = document.activeElement, garde = actif instanceof HTMLElement && racine.contains(actif) ? actif.dataset.direct : "";
    affichee = true;
    document.body.toggleAttribute("data-en-direct", true);
    racine.innerHTML = ecran(etat, Date.now(), saisie, { absence });
    if (garde) racine.querySelector(`[data-direct="${garde}"]`)?.focus({ preventScroll: true });
    clearInterval(minuterie);
    minuterie = window.setInterval(() => envoyer({ type: "tick" }), 1000);
    eveiller(etat.status === "active");
  }
  /** Chaque seconde, seuls les nombres changent : un bouton touché à cet instant n'est jamais remplacé sous le doigt. */
  function rafraichir() {
    const racine = hote.racine(), m = Date.now(), temps = racine?.querySelector("[data-temps]");
    if (!affichee || !temps) return;
    const h = horloge(L().view(etat, m).activeS), liste = mesures(etat, m, saisie), zone = racine.querySelector("[data-mesures]");
    if (temps.textContent !== h) { temps.textContent = h; temps.classList.toggle("long", h.length > 5); temps.style.setProperty("--n", String(h.length)); }
    if (zone.dataset.signature !== signature(liste)) { zone.dataset.signature = signature(liste); zone.innerHTML = dessinerMesures(liste); }
    else liste.forEach((x) => { const v = zone.querySelector(`[data-mesure-direct="${x.cle}"] [data-valeur]`); if (v && v.textContent !== UI.insecables(x.valeur)) v.textContent = UI.insecables(x.valeur); });
    const objectif = racine.querySelector("[data-reste]"), r = reste(etat, m);
    if (objectif.dataset.vu !== r) { objectif.dataset.vu = r; objectif.innerHTML = r; }
  }
  /** La page montre autre chose : la séance continue, gardée sur l'appareil. */
  function masquer() {
    clearInterval(minuterie);
    affichee = false;
    document.body.removeAttribute("data-en-direct");
    eveiller(false);
  }

  /* ---------- Les gestes ---------- */
  /** minutes : la durée prévue devient l'objectif de la séance. */
  async function demarrer(sport, { minutes = 0 } = {}) {
    if (avecGps(sport)) return hote.sortir(sport, { partir: true });
    const m = Date.now(), compte = hote.compte();
    try { await charger(); } catch { UI.message({ texte: t("indisponible") }); return; }
    // Une séance gardée qui peut encore se rouvrir passe d'abord ; une séance oubliée depuis des jours laisse la place.
    if (hote.compte() !== compte || etat || hote.attente()) return hote.redessiner();
    const pret = creer(sport, minutes > 0 ? { ...reglages, objectif: "time", valeur: String(minutes) } : reglages, { logs: hote.logs(), graine: crypto.randomUUID(), proprietaire: compte, maintenant: m });
    etat = L().step(pret, { type: "start", missions: [] }, m).state;
    absence = null;
    rapport = null;
    saisie = depart(sport);
    reglages = {};
    garder();
    hote.partie(sport);
  }
  async function arreter() {
    if (!etat) return;
    if (etat.status === "active") envoyer({ type: "pause" });
    const m = Date.now(), duree = L().view(etat, m).activeS, graine = etat.seed;
    if (duree < 60) {
      const r = await UI.demander({ titre: t("terminer.courte"), phrase: t("terminer.courtePhrase", { n: duree }), oui: t("terminer.garder"), non: t("terminer.jeter"), espace: "seance" });
      if (etat?.seed !== graine) return;
      if (r === false) { oublier(); return hote.finie(); }
      if (r === null) return;
    }
    hote.terminer(etat, versSaisie(etat, m), rapport);
  }
  async function demanderArret() {
    if (await UI.demander({ titre: t("question"), oui: t("arreter"), non: t("continuer"), espace: "seance" })) arreter();
  }

  const feuille = (titre, contenu, pied = "") => { const d = UI.feuille({ titre, contenu, pied, espace: "seance" }); d.classList.add("titan"); return d; };
  const rang = (attribut, valeurs, actif) => valeurs.map((v) => UI.filtre({ libelle: v, actif: v === actif, attrs: { [attribut]: v } })).join("");
  /** Une série : l'exercice, les répétitions, la charge. La feuille reste courte, les valeurs sont celles de la dernière série. */
  function feuilleSerie() {
    const exercices = hote.habitudes(etat.sport).exercices, faits = etat.beats.filter((b) => b.kind === "set").map((b) => b.data.exercise);
    const noms = [...new Set([...faits, ...exercices.map((e) => e.name)].filter(Boolean))].slice(0, 8), corps = V().resolve(etat.sport).voie === "corps";
    const champ = (id, libelle, valeur, plus = {}) => UI.champ({ id: `d-${id}`, libelle, valeur: virgule(valeur), attrs: { "data-d": id }, ...plus });
    const d = feuille(t("serie"), `<div class="reglages-seance">${noms.length ? `<div class="puces">${rang("data-exercice", noms, saisie.exercise)}</div>` : ""}${champ("exercise", t("exercice"), saisie.exercise, { taille: "texte", clavier: "text" })}
      <div class="mesures">${champ("reps", t("repetitions"), saisie.reps, { clavier: "numeric" })}${champ("load", t(corps ? "lest" : "charge"), saisie.load, { unite: "kg" })}${champ("rir", t("reserve"), "", { clavier: "numeric" })}</div></div>`,
    UI.bouton({ libelle: t("noter"), seance: true, attrs: { "data-valider": true } }));
    const case_ = (id) => /** @type {HTMLInputElement} */ (d.querySelector(`[data-d="${id}"]`));
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (b?.dataset.exercice) {
        d.querySelectorAll("[data-exercice]").forEach((x) => { x.setAttribute("aria-pressed", String(x === b)); x.classList.toggle("on", x === b); });
        case_("exercise").value = b.dataset.exercice;
        const avant = exercices.find((x) => x.name === b.dataset.exercice)?.sets[0];
        if (avant) { case_("reps").value = String(avant.reps ?? ""); case_("load").value = Number(avant.weight) > 0 ? virgule(avant.weight) : ""; }
      }
      if (b?.dataset.valider === undefined || !b) return;
      const reps = nombre(case_("reps").value);
      if (!(reps > 0)) { case_("reps").setAttribute("aria-invalid", "true"); return case_("reps").focus(); }
      saisie = { exercise: case_("exercise").value.trim().slice(0, 40), reps: String(Math.round(reps)), load: nombre(case_("load").value) > 0 ? String(nombre(case_("load").value)) : "" };
      d.close();
      noterSerie(nombre(case_("rir").value));
    });
  }
  function noterSerie(rir = null) {
    if (!(nombre(saisie.reps) > 0)) return feuilleSerie();
    envoyer({ type: "beat", kind: "set", data: { exercise: saisie.exercise || t("exercice"), reps: nombre(saisie.reps), ...(nombre(saisie.load) > 0 ? { load: nombre(saisie.load) } : {}), ...(rir === null ? {} : { rir }) } });
  }
  function feuilleEssai() {
    const h = hote.habitudes(etat.sport), systeme = etat.fields.cotation || h.systeme, toutes = root.TitanSaisie.echelle(systeme);
    const lignes = (liste) => `${rang("data-cote", liste, saisie.grade)}${liste.length < toutes.length ? `<button type="button" class="puce ajout" data-toutes>${UI.icone("plus")}<span>${ecrire(texte("saisie.autreCotation"))}</span></button>` : ""}`;
    const d = feuille(t("essai"), `<div class="champ-choix" role="group" aria-label="${esc(t("cotation"))}"><div class="puces" data-cotes>${lignes([...new Set([...h.cotations, ...(saisie.grade ? [saisie.grade] : [])])])}</div></div>`,
      `<div class="question">${UI.bouton({ libelle: t("reussi"), seance: true, attrs: { "data-resultat": "send" } })}${UI.bouton({ libelle: t("premier"), genre: "second", attrs: { "data-resultat": "flash" } })}${UI.bouton({ libelle: t("rate"), genre: "second", attrs: { "data-resultat": "fall" } })}</div>`);
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (!b) return;
      if (b.dataset.toutes !== undefined) { d.querySelector("[data-cotes]").innerHTML = lignes(toutes); return d.querySelector("[data-cote]")?.focus(); }
      if (b.dataset.cote) { saisie.grade = saisie.grade === b.dataset.cote ? "" : b.dataset.cote; d.querySelectorAll("[data-cote]").forEach((x) => { const oui = x.dataset.cote === saisie.grade; x.setAttribute("aria-pressed", String(oui)); x.classList.toggle("on", oui); }); }
      if (!b.dataset.resultat) return;
      d.close();
      if (!etat.fields.cotation) etat = L().step(etat, { type: "field", id: "cotation", value: systeme }, Date.now()).state;
      envoyer({ type: "beat", kind: "attempt", data: { result: b.dataset.resultat, grade: saisie.grade || "", project: false } });
    });
  }
  /** Une question à deux réponses, puis l'unité est comptée. */
  function feuilleDeux(titre, oui, non, donnees) {
    UI.demander({ titre, oui, non, espace: "seance" }).then((r) => { if (r !== null && etat) envoyer(donnees(r)); });
  }
  function feuilleScore() {
    const nom = geste(etat.sport).nom, d = feuille(nom, UI.champ({ id: "d-score", libelle: t("score"), attrs: { "data-d": "score" } }), UI.bouton({ libelle: t("noter"), seance: true, attrs: { "data-valider": true } }));
    const noter = () => { const c = /** @type {HTMLInputElement} */ (d.querySelector('[data-d="score"]')), n = nombre(c.value); d.close(); envoyer({ type: "beat", kind: "end", data: n === null ? {} : { score: n } }); };
    d.addEventListener("click", (e) => { if (e.target instanceof Element && e.target.closest("[data-valider]")) noter(); });
    d.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); noter(); } });
  }
  function noter() {
    const { genre, nom, feuille: ouvre } = geste(etat.sport);
    if (!ouvre) return envoyer({ type: "beat", kind: genre });
    if (genre === "set") return noterSerie();
    if (genre === "attempt") return feuilleEssai();
    if (genre === "end") return feuilleScore();
    if (genre === "game") return feuilleDeux(nom, t("gagne"), t("perdu"), (won) => ({ type: "beat", kind: "game", data: { won, trailing: Number(etat.fields.pointsLost || 0) > Number(etat.fields.pointsWon || 0) } }));
    return feuilleDeux(t("passage"), t("sansArret"), t("avecArrets"), (clean) => ({ type: "beat", kind: "routine", data: { clean } }));
  }

  /** Ce que quelques personnes règlent avant de partir. Rien ici n'est nécessaire. */
  async function feuilleReglages(sport) {
    try { await charger(); } catch { UI.message({ texte: t("indisponible") }); return; }
    const c = V().resolve(sport), parle = V().SAFETY[c.safety].maxLevel >= V().IMMERSION.audio.level, compte = c.plan.count && c.plan.kind !== "time";
    const r = { audio: false, intention: "atteindre", ...reglages };
    const d = feuille(t("reglages"), `<div class="reglages-seance">${UI.champ({ id: "d-objectif", libelle: t("objectif"), valeur: r.objectif ? r.valeur : "", unite: "min", clavier: "numeric", attrs: { "data-d": "valeur" } })}
      ${compte ? UI.champ({ id: "d-nombre", libelle: `${mot(c, 2)}, ${t("prevus")}`, valeur: r.nombre || "", gris: String(c.plan.count), clavier: "numeric", attrs: { "data-d": "nombre" } }) : ""}
      ${UI.interrupteur({ libelle: t("audio"), detail: parle ? "" : t("audioNon"), coche: parle && r.audio, inactif: !parle, attrs: { "data-d": "audio" } })}
      <div class="champ-choix" role="group" aria-label="${esc(t("intention"))}"><span class="t-secondaire" aria-hidden="true">${ecrire(t("intention"))}</span><div class="puces">${Object.keys(root.TITAN_TEXTES.direct.intentions).map((id) => UI.filtre({ libelle: t(`intentions.${id}`), actif: r.intention === id, attrs: { "data-intention": id } })).join("")}</div></div></div>`,
    `<div class="question">${UI.bouton({ libelle: t("valider"), attrs: { "data-valider": true } })}${UI.bouton({ libelle: t("habituels"), genre: "texte", attrs: { "data-habituels": true } })}</div>`);
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null, v = (id) => /** @type {HTMLInputElement | null} */ (d.querySelector(`[data-d="${id}"]`));
      if (!b) return;
      if (b.dataset.intention) { r.intention = b.dataset.intention; d.querySelectorAll("[data-intention]").forEach((x) => { x.setAttribute("aria-pressed", String(x === b)); x.classList.toggle("on", x === b); }); }
      if (b.dataset.habituels !== undefined) { reglages = {}; d.close(); }
      if (b.dataset.valider === undefined) return;
      const minutes = nombre(v("valeur").value);
      reglages = { ...(minutes > 0 ? { objectif: "time", valeur: String(minutes) } : {}), nombre: v("nombre")?.value || "", audio: v("audio").checked, intention: r.intention };
      d.close();
    });
  }

  function toucher(b) {
    const action = b.dataset.direct;
    if (action === "demarrer") return demarrer(b.dataset.sport);
    if (action === "reglages") {
      const sport = b.previousElementSibling?.dataset.sport;
      return avecGps(sport) ? hote.sortir(sport, { partir: false }) : feuilleReglages(sport);
    }
    if (action === "ouvrir") return hote.ouvrir();
    if (!etat) return;
    if (action === "pause") return envoyer({ type: etat.status === "active" ? "pause" : "resume" });
    if (action === "geste") return noter();
    if (action === "exercice") return feuilleSerie();
    if (action === "point-moi" || action === "point-adversaire") return envoyer({ type: "beat", kind: "point", data: { won: action === "point-moi" } });
    if (action === "garder-temps") { absence = null; return dessiner(); }
    if (action === "retirer-temps") { etat = L().trimGap(etat, absence?.since, Date.now()); absence = null; garder(); return dessiner(); }
    // N2 : la séance s'arrête à la dernière mesure connue. La feuille de fin s'ouvre ensuite, avec « Reprendre » pour revenir.
    if (action === "terminer-a") { etat = L().trimGap(etat, absence?.since, Date.now()); absence = null; garder(); dessiner(); return void arreter(); }
    if (action === "arreter") return demanderArret();
  }

  /* Arrêter : maintenir 600 ms arrête tout de suite ; un toucher court, ou le clavier, pose la question. */
  function maintenir(racine) {
    let attente = 0, fait = false;
    const lacher = () => { clearTimeout(attente); racine.querySelector(".arreter.tenu")?.classList.remove("tenu"); };
    racine.addEventListener("pointerdown", (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-direct="arreter"]') : null;
      if (!b || e.button) return;
      fait = false;
      b.classList.add("tenu");
      attente = window.setTimeout(() => { fait = true; lacher(); root.navigator.vibrate?.(30); arreter(); }, 600);
    });
    for (const type of ["pointerup", "pointercancel", "pointerout"]) racine.addEventListener(type, lacher);
    racine.addEventListener("contextmenu", (e) => { if (e.target instanceof Element && e.target.closest('[data-direct="arreter"]')) e.preventDefault(); });
    return () => { const f = fait; fait = false; return f; };
  }

  function brancher(h) {
    hote = h;
    const racine = h.racine();
    if (racine.dataset.direct) return;
    racine.dataset.direct = "1";
    const dejaArrete = maintenir(racine);
    racine.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-direct]") : null;
      if (!(b instanceof HTMLElement) || b === racine || (b.dataset.direct === "arreter" && dejaArrete())) return;
      toucher(b);
    });
    racine.addEventListener("change", (e) => {
      if (!(e.target instanceof HTMLInputElement) || !e.target.closest("[data-gps]")) return;
      suivre = e.target.checked;
      racine.querySelector(".direct-note").textContent = UI.insecables(t(suivre ? "ecranGps" : "ecran"));
    });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && affichee) envoyer({ type: "tick" }), eveiller(etat?.status === "active"); });
    window.addEventListener("pagehide", () => { if (affichee) garder(); });
    // La même séance terminée dans un autre onglet : elle disparaît aussi d'ici, elle ne s'enregistre pas deux fois.
    window.addEventListener("storage", (e) => { if (etat && e.key === cle() && ecrite === etat.seed && lire(cle())?.state?.seed !== etat.seed) { etat = null; rapport = null; masquer(); hote.finie(); } });
  }

  Object.assign(root.TitanDirect, {
    brancher, charger, demarrer, reprendre, rapporter, oublier, masquer, dessiner,
    /** Une séance est ouverte sur cette page. */
    ouverte: () => Boolean(etat), affiche: () => affichee,
    reprendreEffort: () => envoyer({ type: "resume" }),
    preparer(racine, m) { lirePermission(); racine.innerHTML = preparation({ ...m, gps: avecGps(m.sport) }); void dessinerDerniere(racine.querySelector("[data-dessin]"), m); },
    /** Un autre compte prend la place : rien de cette séance ne reste à l'écran, elle reste gardée pour le sien. */
    quitterCompte() { if (etat) garder(); etat = null; absence = null; rapport = null; saisie = {}; reglages = {}; masquer(); },
  });
})(typeof window === "undefined" ? globalThis : window);
