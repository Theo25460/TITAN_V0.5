/* TITAN · La saisie d'une séance (/training) : le choix du sport, le formulaire, l'import d'un fichier, le brouillon, l'enregistrement.
   L'affichage est dans js/app/seance-vues.js, le choix du sport dans js/app/nouvelle-seance.js, le direct dans js/app/en-direct.js.
   L'enregistrement passe par window.logActivity (file durable dans IndexedDB, reçus du serveur). */
(function () {
  "use strict";
  const S_ = () => window.TitanSports;
  const F = () => window.TitanFormat;
  const E = () => window.TitanEffort;
  const P = () => window.TitanProgress;
  const N = () => window.TitanNouvelle;
  const UI = window.TitanUI;
  const V = window.TitanSaisie;
  const { esc, ecrire } = UI;
  const t = (cle, valeurs) => UI.texte(`saisie.${cle}`, valeurs);

  const COMMON_EXERCISES = ["Développé couché", "Squat", "Soulevé de terre", "Développé militaire", "Rowing barre", "Tractions", "Dips", "Fentes", "Presse à cuisses", "Hip thrust", "Tirage vertical", "Tirage horizontal", "Curl biceps", "Extension triceps", "Élévations latérales", "Leg curl", "Leg extension", "Mollets", "Pompes", "Gainage"];
  const COMMON_MOVES = ["Pompes", "Tractions", "Dips", "Squats", "Fentes", "Gainage (planche)", "Planche latérale", "Burpees", "Relevés de jambes", "Muscle-up", "Pistol squat", "L-sit", "Front lever", "Handstand"];
  const FICHIER_MAX = window.TitanGpx?.WEB_MAX_CHARS || 40 * 1048576; // un fichier de montre de douze heures tient dedans
  const MAX_DISTANCE_KM = 1000; // ultra-distance is plausible; beyond this a typo is far likelier than an effort
  const MAX_AVERAGE_KMH = 120; // no session of the distance form exceeds this average speed
  const GRADE_SYSTEMS = { Bloc: ["Fontainebleau bloc", "V-scale bloc"], Voie: ["Français voie"] };
  const REPOS = 90, REPOS_CHOIX = [60, 90, 120, 180]; // les mêmes que mobile/src/lib/restTimer.ts

  let S = null;
  let root = null;
  let zone = null; // là où se trouvent les champs : la page, ou la feuille « Terminer » d'une séance en direct
  let timerTick = null;
  let saving = null;
  let gpxSequence = 0;
  let cancelGpxWorker = null;
  // The original file is available for export only while this local preview is open.
  let localGpxOriginal = null;
  let direct = false; // le segment ouvert : « Déjà faite » ou « En direct »
  let aRelire = ""; // le sport ouvert avant l'arrivée du journal : son segment se relit une fois, avec sa vraie dernière séance
  let initialSport = new URLSearchParams(location.search).get("sport");
  let resumed = null; // { at } quand le formulaire vient d'un brouillon trouvé sur l'appareil
  const drapeau = (nom) => window.titanFlags?.enabled?.(nom, false) === true;
  /** Un drapeau fermé : « En direct » n'existe pas à l'écran, sans message ni place vide. */
  const avecDirect = () => drapeau("screens.live");
  const D = () => window.TitanDirect;
  /* Séance structurée (N2) : cibles, parties et modèles. Les règles et les vues sont dans js/app/seance-structure.js, chargées à la demande.
     Un brouillon qui en porte s'ouvre même drapeau fermé : rien de ce qui a été tapé ne se perd. */
  const SS = () => window.TitanSaisieStructure;
  /** Les fichiers arrivent l'un après l'autre : sans la liste d'exercices, la dernière dont la saisie a besoin, la page reste celle d'avant. */
  const structuree = () => N().structuree() && Boolean(SS() && window.TitanChoixExercice);
  const porteStructure = (s) => Boolean(s?.parties || s?.prevu || s?.efforts?.length || s?.exercises?.some((e) => e.sets?.some((x) => x.prevu)));
  const outils = () => N().outils().then(() => true, () => { UI.message({ texte: UI.texte("exercices.indisponible") }); return false; });
  /** La feuille « Terminer » d'une séance en direct, quand elle est ouverte : c'est alors elle que ce fichier remplit et enregistre. */
  let terminer = null;

  function invalidateGpx() {
    cancelGpxWorker?.();
    return ++gpxSequence;
  }

  /* Le lecteur de fichiers se charge quand un fichier est choisi, jamais avant. Le contenu se lit hors de la page ; un navigateur sans
     Worker les lit ici, et charge alors aussi le lecteur FIT. */
  const charger = (src) => new Promise((ok, non) => { const s = document.createElement("script"); s.src = src; s.onload = () => ok(null); s.onerror = () => { s.remove(); non(new Error("lecteur")); }; document.head.append(s); });
  let lecteurs = null;
  const lecteur = () => (window.TitanActivityFile ? Promise.resolve() : (lecteurs ||= charger("/js/core/activity-file.js?v=1").catch((e) => { lecteurs = null; throw e; })));
  async function lireIci(contenu) {
    const entree = typeof contenu === "string" ? contenu : new Uint8Array(contenu);
    if (typeof entree !== "string" && window.TitanActivityFile.estFit(entree) && !window.TitanFit) await charger("/js/core/fit.js?v=1");
    const trace = tracesOuvertes();
    if (trace && !window.TitanTrace) await charger("/js/core/trace.js?v=1");
    return window.TitanActivityFile.lire(entree, { maxChars: FICHIER_MAX, trace });
  }
  /* F27 : là où la séance a eu lieu. La table des lieux (une centaine de Ko, sur l'appareil) ne se charge que si le tracé peut en dire plus que
     le fichier ; sans elle, le fuseau de l'appareil est supposé, et l'écran le dit. */
  const Z = () => window.TitanFuseau;
  async function tableDesLieux(parties) {
    if (window.tzlookup || !parties.some((p) => p.start && Z().lieuUtile({ ms: Date.parse(p.start), decalage: p.decalage, depart: Z().depart(p), appareil: Z().appareil() }))) return;
    try { await charger("/js/vendor/tz-lookup-11.8.0.js"); } catch { /* hors ligne : le fuseau sera supposé */ }
  }
  /** Le fuseau d'une séance lue dans un fichier, et ce qui le dit. */
  const fuseauDe = (p) => Z().choisir({ ms: Date.parse(p.start), decalage: p.decalage, depart: Z().depart(p), chercher: window.tzlookup, appareil: Z().appareil() });
  /** Le fuseau de la séance, quand la saisie en connaît un autre que « ici et maintenant ». */
  const fuseau = () => (S.when === "other" && S.fuseau && Z()?.valide(S.fuseau.zone) ? S.fuseau : null);
  const ailleurs = () => { const f = fuseau(); return f && f.zone !== Z().appareil() ? f : null; };
  /** Ce qui part avec la séance : son fuseau, d'où il vient, et celui de l'appareil quand ce n'est pas le même. */
  const ecrireFuseau = () => { const f = fuseau(); return f ? { timezone: f.zone, zoneSource: f.source, ...(ailleurs() ? { deviceZone: Z().appareil() } : {}) } : {}; };
  /** Pose un instant et son fuseau dans la saisie : la date et l'heure se lisent à l'horloge de là-bas. */
  function dater(cible, ms, { zone, source }) {
    const h = Z().horloge(ms, zone);
    Object.assign(cible, { when: "other", date: h.date, time: h.heure, fuseau: { zone, source, ms: Math.floor(ms / 60000) * 60000 } });
  }
  /* N3 : garder le tracé du fichier. La personne le demande, sinon il n'est écrit nulle part. Il rejoint « Mes parcours », privé, relié à la séance.
     Sans porte ouverte pour le revoir et l'effacer, la question n'est pas posée. */
  const tracesOuvertes = () => drapeau("screens.traces") && (drapeau("screens.routes") || drapeau("screens.gps")) && !window.TitanData.isGuest();
  let parcours = null;
  const bibliotheque = () => (parcours ||= (async () => {
    if (!window.TitanTrace) await charger("/js/core/trace.js?v=1");
    if (!window.TitanGpsNav) await charger("/js/core/gps-nav.js?v=1");
    if (!window.TitanRoutes?.garderTrace) await charger("/js/app/parcours.js?v=302.0");
  })().catch((e) => { parcours = null; throw e; }));
  /** Un brouillon repris porte un tracé à garder : sa bibliothèque se charge d'avance. Redemandé quand les drapeaux du compte arrivent après lui. */
  const preparerTraces = () => { if (S?.garderTrace && S.gpx?.trace && tracesOuvertes()) bibliotheque().catch(() => { /* redemandée à l'enregistrement */ }); };
  function lireFichier(contenu) {
    if (!window.Worker) return lireIci(contenu);
    let worker;
    try { worker = new Worker("/js/core/gpx-worker.js"); }
    catch { return lireIci(contenu); }
    return new Promise((resolve, reject) => {
      const finish = (settle, value) => {
        worker.terminate();
        if (cancelGpxWorker === cancel) cancelGpxWorker = null;
        settle(value);
      };
      const cancel = () => finish(resolve, null);
      cancelGpxWorker = cancel;
      worker.onmessage = ({ data }) => finish(resolve, data);
      worker.onerror = () => finish(reject, new Error("lecture"));
      worker.postMessage(tracesOuvertes() ? { contenu, trace: true } : contenu, typeof contenu === "string" ? [] : [contenu]);
    });
  }

  const owner = () => window.state?.user?.id || "unassigned";
  const draftKey = () => window.TitanData.sessionDraftKey(owner());
  const timerKey = () => `titan_seance_timer_v3:${owner()}`;

  const bassinDe = (sport) => window.TitanSportContracts?.defaultPool?.(sport) || "25";
  function fresh(sport = null) {
    const now = new Date();
    return {
      step: sport ? "form" : "pick",
      sport,
      when: "now",
      date: F().dateKey(now),
      time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
      distance: "",
      meters: "",
      value: "",
      durH: "",
      durM: "",
      durS: "",
      elevation: "",
      pool: bassinDe(sport),
      exercises: [],
      climbing: { discipline: "Bloc", location: "Salle", system: "Fontainebleau bloc", belay: "", attempts: "", successes: "", best: "" },
      extras: {},
      ouverts: [],
      cotes: {},
      repos: null,
      rpe: null,
      note: "",
      fuseau: null,
      gpx: null,
      prevu: null,
      efforts: [],
      parties: null,
      epreuve: "",
      updatedAt: Date.now(),
    };
  }

  /* ---------- Le brouillon ----------
     Gardé à chaque frappe. Un formulaire vide n'efface jamais la séance commencée d'un autre sport. */
  const vide = () => !S || !P().draftHasContent(S);
  /** Le tracé que la personne veut garder attend à côté du brouillon : trop lourd pour être réécrit à chaque frappe. */
  let rangee = null;
  function rangerTrace(doc = null) {
    const cle = `${draftKey()}:trace`;
    if (rangee?.cle === cle && rangee.doc === doc) return;
    try { if (doc) localStorage.setItem(cle, JSON.stringify(doc)); else localStorage.removeItem(cle); rangee = { cle, doc }; } catch { /* appareil plein : il reste dans la page */ }
  }
  function persist(submissionId) {
    // La séance en direct est déjà gardée par js/app/en-direct.js tant qu'elle n'est pas enregistrée : pas de second exemplaire.
    if (S?.step !== "form" || window.titanAccountTransition?.active) return;
    if (terminer) return S.graine ? D().rapporter(S.graine, { repere: S.repere, tape: { ...S, live: undefined, gpx: null, rempli: undefined }, rempli: S.rempli }) : undefined;
    if (vide()) {
      try { if (JSON.parse(localStorage.getItem(draftKey()))?.sport === S.sport) { localStorage.removeItem(draftKey()); rangerTrace(); } } catch {}
      return;
    }
    try {
      localStorage.setItem(draftKey(), JSON.stringify({ ...S, submissionId, gpx: S.gpx ? {...S.gpx, previewSegments: undefined, previewMetrics: undefined, trace: undefined} : null, gpxPath: undefined, updatedAt: Date.now() }));
    } catch {
      if (!saving) status(t("brouillon.plein"), "warn");
    }
    rangerTrace((S.garderTrace && S.gpx?.trace) || null);
  }
  function clearDraft() {
    try {
      localStorage.removeItem(draftKey());
    } catch {}
    rangerTrace();
  }
  function clearSubmittedDraft(key, submissionId) {
    try {
      if (JSON.parse(localStorage.getItem(key))?.submissionId === submissionId) { localStorage.removeItem(key); localStorage.removeItem(`${key}:trace`); rangee = null; }
    } catch {}
  }
  function timer() {
    try {
      return JSON.parse(localStorage.getItem(timerKey()) || "null") || { elapsed: 0, started: null };
    } catch {
      return { elapsed: 0, started: null };
    }
  }
  function setTimer(t) {
    try {
      localStorage.setItem(timerKey(), JSON.stringify(t));
    } catch {}
  }
  const elapsedMs = (t) => t.elapsed + (t.started ? Math.max(0, Date.now() - t.started) : 0);

  /* ---------- Lire ce qui est tapé ---------- */
  const num = (v) => {
    if (v === null || v === undefined || String(v).trim() === "") return null;
    const n = Number(String(v).replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };
  /** Something was typed that is not a number (« 5,2,1 », « 10-5 »): said, never read as empty or as 0. */
  const illegible = (v) => v !== null && v !== undefined && typeof v !== "boolean" && String(v).trim() !== "" && num(v) === null;
  const duration = () => {
    if (S.parties) return window.TitanStructure.total(SS().enParties(S)).min || null;
    const h = num(S.durH) || 0, m = num(S.durM) || 0, s = num(S.durS) || 0;
    const total = h * 60 + m + s / 60;
    return total > 0 ? Math.round(total * 100) / 100 : null;
  };
  function performedAt() {
    // « Maintenant » is saved right after the effort: the session starts its duration earlier. Dated at the save, a 23:15–00:10
    // Sunday run landed on Monday, in the next week, and an import of the same effort could not overlap it once sent offline.
    if (S.when === "now") {
      const minutes = duration();
      return minutes && minutes > 0 && minutes <= 1440 ? new Date(Date.now() - Math.round(minutes * 60000)) : new Date();
    }
    if (S.when === "yesterday") {
      const d = F().addDays(new Date(), -1);
      const [hh, mm] = (S.time || "18:00").split(":").map(Number);
      d.setHours(hh, mm, 0, 0);
      return d;
    }
    const f = fuseau();
    if (f) {
      // L'instant du fichier reste exact, même dans l'heure qui se répète en octobre, tant que personne n'a changé la date ni l'heure.
      const h = Z().horloge(f.ms, f.zone), ms = h.date === S.date && h.heure === (S.time || "12:00") ? f.ms : Z().instant(S.date, S.time, f.zone);
      return ms === null ? null : new Date(ms);
    }
    const d = new Date(`${S.date}T${S.time || "12:00"}:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  function setPath(obj, path, value) {
    const keys = path.split(".");
    let o = obj;
    for (let i = 0; i < keys.length - 1; i++) o = o[/^\d+$/.test(keys[i]) ? Number(keys[i]) : keys[i]];
    o[keys[keys.length - 1]] = value;
  }
  function status(message, kind = "info") {
    const el = document.getElementById("seance-status");
    if (!el) return;
    el.textContent = message;
    el.dataset.kind = kind;
  }

  const parDate = (logs) => P().activeLogs(logs || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date));
  /** La dernière séance de ce sport : ses valeurs se reprennent d'un appui. */
  const lastOfSport = () => (S?.sport ? parDate(window.state?.history).find((l) => l.sport === S.sport) || null : null);

  /* ---------- Building the payload ---------- */
  /** cochees : « Retirer les non cochées » écarte ces séries de l'envoi, jamais de l'écran : l'enregistrement peut encore échouer. */
  function exercisesPayload(cochees = false) {
    return (S.parties ? SS().enOrdre(S.exercises) : S.exercises)
      .filter((e) => String(e.name || "").trim())
      .map((e) => {
        const kind = e.kind || "weighted";
        const rows = e.sets
          .filter((s) => !cochees || s.faite)
          .map((s) => ({ weight: num(s.weight) || 0, reps: num(s.reps), rir: num(s.rir), seconds: num(s.seconds) }))
          .filter((s) => (kind === "hold" ? s.seconds > 0 : s.reps > 0));
        return { name: e.name.trim(), variant: (e.variant || "").trim(), kind, setRows: rows.map((r) => (kind === "hold" ? { weight: r.weight, seconds: r.seconds, rir: null } : { weight: r.weight, reps: r.reps, rir: r.rir })) };
      })
      .filter((e) => e.setRows.length);
  }

  /** Ce que la personne a tapé et que l'on ne peut pas garder tel quel : les mêmes règles pour une séance seule et pour plusieurs sports. */
  function verifierChamps(fail, form = "") {
    // A number the browser cannot parse (« 10-5 », or « 5,2 » where the comma is refused) reaches us as an empty field: it must not
    // be saved silently as « distance unknown » or as no value at all.
    // B2 (SIM-06): the decimal fields are text, so « 5,2 » and « 5.2 » both read 5.2; what still cannot be read is refused, never
    // dropped (a weight read as 0, a distance read as unknown).
    const unreadable = (k) => zone?.querySelector(`[data-k="${k}"]`)?.validity?.badInput === true || illegible(S[k]);
    for (const k of ["distance", "meters", "elevation", "value"]) if (unreadable(k)) fail(t("erreurs.nombre"), k);
    // SEA-06 : la limite ne se dit qu'une fois dépassée, dans l'erreur. Avant, la valeur était ramenée à la limite sans un mot.
    const limite = (v, min, max, unite, champ) => {
      const n = num(v), borne = (x) => x !== null && x !== undefined && x !== "" && Number.isFinite(Number(x)), dit = (x, u = unite) => `${F().number(Number(x), 2)}${u ? ` ${u}` : ""}`;
      if (n === null || !((borne(min) && n < Number(min)) || (borne(max) && n > Number(max)))) return;
      fail(borne(min) && borne(max) ? t("erreurs.entre", { min: dit(min, ""), max: dit(max) }) : borne(min) ? t("erreurs.auMoins", { min: dit(min) }) : t("erreurs.auPlus", { max: dit(max) }), champ);
    };
    limite(S.elevation, 0, 12000, "m", "elevation");
    if (S.parties || ["strength", "bodyweight"].includes(form)) S.exercises.forEach((e, i) => (e.sets || []).forEach((x, j) => {
      limite(x.weight, 0, 1000, "kg", `exercises.${i}.sets.${j}.weight`);
      if (illegible(x.weight)) fail(t("erreurs.nombre"), `exercises.${i}.sets.${j}.weight`);
    }));
    for (const f of mesuresDuSport()) if (f.type === "number" && V.visible(f, S.extras)) {
      if (illegible(S.extras[f.id])) fail(t("erreurs.nombre"), `extras.${f.id}`);
      else limite(S.extras[f.id], f.min, f.max, f.unit, `extras.${f.id}`);
    }
  }
  /** Returns { data, errors, unit, val } ready for logActivity and for the XP preview. */
  function build({ cochees = false } = {}) {
    if (S.parties) return buildCombinee(cochees);
    const sport = S.sport;
    const form = S_().formOf(sport);
    const errors = [];
    const fields = [];
    const fail = (message, field) => {
      errors.push(message);
      fields.push(field || null);
    };
    const dur = duration();
    const at = performedAt();
    const data = { note: S.note.trim(), tags: [], extras: {}, bio: S.rpe ? { rpe: S.rpe } : {} };
    // TITAN LIVE (seance-live): the bounded journal of a live session travels with its own sport only; the server settles it.
    if (S.live && S.live.v === 1 && S.live.sport === sport) data.live = S.live;
    if (!at) fail(t("erreurs.date"), "date");
    else if (at.getTime() > Date.now() + 60000) fail(t("erreurs.futur"), S.when === "other" ? "date" : "time");
    else Object.assign(data, { performedAt: at.toISOString() }, ecrireFuseau());
    if (dur !== null) {
      if (dur > 1440) fail(t("erreurs.jour"), "durH");
      data.val2 = Math.round(dur * 100) / 100;
      data.duration = data.val2;
    }
    verifierChamps(fail, form);
    let unit = S_().unitOf(sport);
    if (form === "distance") {
      // Un fichier sans aucune heure est un itinéraire, pas une séance. Un fichier daté qui ne dit pas le temps en mouvement laisse l'écrire.
      if (S.gpx?.kind === "route") fail(t("erreurs.gpx"), "distance");
      else if (S.gpx && !mesuree(S.gpx) && dur === null) fail(t("erreurs.gpxDuree"), "durM");
      const km = num(S.distance);
      if (km === null && dur !== null) {
        // V11-11: a distance that is not known is not 0 km. The session is recorded by its duration alone.
        data.unitOverride = "min";
        data.val1 = dur;
        data.extras.distance_unknown = true;
      } else {
        if (km === null) fail(t("erreurs.distanceOuDuree"), "distance");
        else if (!(km > 0)) fail(t("erreurs.distance"), "distance");
        else if (km > MAX_DISTANCE_KM) fail(t("erreurs.distanceMax", { n: F().number(MAX_DISTANCE_KM) }), "distance");
        else if (km > 300 && dur === null) fail(t("erreurs.dureeLongue"), "durH");
        else if (dur !== null && dur > 0 && km / (dur / 60) > (window.TitanTraining?.maxKmhOf?.(sport) ?? MAX_AVERAGE_KMH)) fail(t("erreurs.vitesse"), "distance");
        data.val1 = km;
      }
      Object.assign(data.extras, collectExtras());
      const elev = num(S.elevation);
      if (elev !== null) data.elevation = Math.min(12000, Math.max(0, elev));
      if (S.gpx) {
        data.hasGpx = true;
        const g = S.gpx;
        // V1.6.2: the same file imported again is recognised as such (js/core/session-match.js), whatever was decided before.
        const fingerprint = window.TitanSessionMatch?.gpxFingerprint?.(g);
        if (fingerprint) data.gpxFingerprint = fingerprint;
        data.gpxStats = { distanceKm:g.distanceKm, movingMinutes:g.movingMinutes, elapsedMinutes:g.elapsedMinutes, pauseMinutes:g.pauseMinutes, ascent:g.ascent, descent:g.descent, points:g.points, cleanPoints:g.cleanPoints, ignoredPoints:g.ignoredPoints, kind:g.kind, altitudeSource:g.altitudeSource, analysisVersion:g.analysisVersion, terrainVersion:g.terrainVersion, primaryClimb:g.primaryClimb, pauses:g.pauses, source:"gpx_import", verified:false, profile:g.profile, splits:g.splits };
        // Typed by hand, or corrected: the duration is the athlete's word, not a measure of the file.
        if (dur !== null && (!mesuree(g) || Math.abs(dur - g.movingMinutes) >= 1 / 60)) data.gpxStats.durationSource = "declared";
        // The server refuses session details above 50 kB (titan_validate_training_log): a very long track (≈ 600 km of splits) was
        // queued, then refused for good. The summary always fits; the profile and the splits are thinned until the whole fits.
        const fits = () => JSON.stringify(data).length <= 40000;
        if (!fits() && Array.isArray(data.gpxStats.splits)) data.gpxStats.splits = data.gpxStats.splits.filter((_, i, all) => i % Math.ceil(all.length / 100) === 0);
        if (!fits() && Array.isArray(data.gpxStats.profile)) data.gpxStats.profile = data.gpxStats.profile.filter((_, i, all) => i % Math.ceil(all.length / 120) === 0);
        if (!fits()) { delete data.gpxStats.profile; delete data.gpxStats.splits; delete data.gpxStats.pauses; }
      }
    } else if (form === "swim") {
      const m = num(S.meters);
      if (!(m > 0)) fail(t("erreurs.nage"), "meters");
      else for (const issue of window.TitanTraining?.measureIssues?.({ meters: m }) || []) fail(issue.message, "meters");
      data.val1 = m;
      data.extras.pool = S.pool;
      Object.assign(data.extras, collectExtras());
    } else if (form === "strength") {
      data.exercises = exercisesPayload(cochees);
      // The correction RPC accepts 1 to 30 exercises: a longer session could never be corrected afterwards.
      for (const issue of window.TitanTraining?.measureIssues?.({ exercises: data.exercises }) || []) fail(issue.message, "exercises.0.sets.0.reps");
      Object.assign(data.extras, collectExtras());
      if (!data.exercises.length && dur === null) fail(t("erreurs.serie"), "exercises.0.sets.0.reps");
      if (!data.exercises.length && dur !== null) {
        data.unitOverride = "min";
        data.val1 = dur;
      }
      // Que des secondes tenues : ni kilos ni répétitions à compter, la durée dit la séance.
      if (data.exercises.length && data.exercises.every((e) => e.kind === "hold")) {
        if (dur === null) fail(t("erreurs.duree"), "durM");
        data.unitOverride = "min";
        data.val1 = dur;
      }
    } else if (form === "bodyweight") {
      data.exercises = exercisesPayload(cochees);
      Object.assign(data.extras, collectExtras());
      const reps = data.exercises.filter((e) => e.kind !== "hold").reduce((n, e) => n + e.setRows.reduce((a, r) => a + (r.reps || 0), 0), 0);
      if (reps > 0) {
        data.val1 = reps;
        data.unitOverride = "reps";
      } else if (dur !== null) {
        data.val1 = dur;
        data.unitOverride = "min";
      } else fail(t("erreurs.mouvement"), "exercises.0.sets.0.reps");
    } else if (form === "climbing") {
      const c = S.climbing;
      if (dur === null) fail(t("erreurs.duree"), "durM");
      data.unitOverride = "min";
      data.val1 = dur;
      data.extras = { ...collectExtras(), climbing_discipline: c.discipline, location: c.location, grade_system: c.system };
      if (c.discipline === "Voie" && c.belay) data.extras.belay = c.belay;
      if (num(c.attempts) !== null) data.extras.attempts = Math.round(num(c.attempts));
      if (num(c.successes) !== null) data.extras.successful_routes = Math.round(num(c.successes));
      if (num(c.successes) !== null && num(c.attempts) !== null && num(c.successes) > num(c.attempts)) fail(t("erreurs.essais"), "climbing.attempts");
      if (c.best) {
        const g = window.TitanInsights?.grade(c.best, c.system);
        if (!g) fail(t("erreurs.cotation"), "climbing.best");
        else data.extras.max_done = c.best;
      }
      // Les compteurs par cotation : une phrase lisible dans le journal, à côté des champs qui existaient déjà.
      const { texte: cotations } = V.bilanCotations(c.system, S.cotes);
      if (cotations) data.extras.grades = cotations;
    } else {
      if (!["min", "h"].includes(unit)) {
        const v = num(S.value);
        if (!(v > 0) && dur === null) fail(t("erreurs.valeurOuDuree"), "value");
        if (v > 0) data.val1 = v;
        else {
          data.unitOverride = "min";
          data.val1 = dur;
        }
      } else {
        if (dur === null) fail(t("erreurs.duree"), "durM");
        data.val1 = dur;
        if (unit === "h" && dur) data.unitOverride = "min";
      }
      Object.assign(data.extras, collectExtras());
    }
    if (S.gpx?.start && form !== "distance") {
      // Un bassin ou une musculation lus dans un fichier : l'heure est celle de la montre, et le même fichier se reconnaît la fois suivante.
      data.hasGpx = true;
      data.gpxFingerprint = window.TitanSessionMatch?.gpxFingerprint?.(S.gpx) || undefined;
    }
    unit = data.unitOverride || unit;
    let val = Number(data.val1) || 0;
    if (!val && data.exercises?.length) {
      const vol = data.exercises.reduce((n, e) => n + e.setRows.reduce((a, r) => a + (r.weight || 0) * (r.reps || 0), 0), 0);
      val = vol > 0 ? vol : data.exercises.reduce((n, e) => n + e.setRows.length, 0);
      if (!(vol > 0)) unit = "reps";
    }
    const structure = SS()?.structure(S, { cochees });
    if (structure) data.structure = structure;
    if (S.ensemble) data.together = S.ensemble; // F18 : la séance commune qu'elle fait
    return { data, errors, fields, unit, val, at, sport };
  }
  /** Plusieurs sports, une seule ligne au journal. Le détail de chacun est dans data.structure. */
  function buildCombinee(cochees) {
    const at = performedAt(), dates = !at ? [[t("erreurs.date"), "date"]] : at.getTime() > Date.now() + 60000 ? [[t("erreurs.futur"), S.when === "other" ? "date" : "time"]] : [];
    const c = SS().combinee(S, { maxKm: MAX_DISTANCE_KM, maxKmh: MAX_AVERAGE_KMH }), exercises = exercisesPayload(cochees), erreurs = [...dates, ...c.erreurs];
    verifierChamps((message, champ) => erreurs.push([message, champ]));
    for (const issue of (exercises.length && window.TitanTraining?.measureIssues?.({ exercises })) || []) erreurs.push([issue.message, "exercises.0.sets.0.reps"]);
    const data = { note: S.note.trim(), tags: [], bio: S.rpe ? { rpe: S.rpe } : {}, extras: { ...c.extras, ...collectExtras() }, ...(num(S.elevation) !== null ? { elevation: num(S.elevation) } : {}), ...(exercises.length ? { exercises } : {}),
      val1: c.val, val2: c.minutes, duration: c.minutes, ...(c.unit === "min" ? { unitOverride: "min" } : {}), ...(dates.length ? {} : { performedAt: at.toISOString(), ...ecrireFuseau() }) };
    const structure = SS().structure(S, { cochees });
    if (structure) data.structure = structure;
    if (S.ensemble) data.together = S.ensemble; // F18 : la séance commune qu'elle fait
    return { data, errors: erreurs.map(([message]) => message), fields: erreurs.map(([, champ]) => champ), unit: c.unit, val: c.val, at, sport: c.sport };
  }

  /* Les mesures propres au sport : celles que la forme de la saisie demande déjà n'y sont pas. */
  const mesuresDuSport = () => V.duContrat(S.sport, S.extras);
  /** Values of the visible fields only: a hidden field never leaves stale data in the session. */
  function collectExtras() {
    const out = {};
    for (const f of mesuresDuSport()) {
      const v = S.extras[f.id];
      if (V.visible(f, S.extras) && v !== "" && v !== null && v !== undefined) out[f.id] = f.type === "number" && typeof v === "string" ? v.trim().replace(",", ".") : v;
    }
    return out;
  }
  /* ---------- L'écran ---------- */
  const heure = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  function direQuand() {
    if (S.when === "now") return t("maintenant");
    const at = performedAt(), f = fuseau(), loin = ailleurs();
    if (!at) return t("autreJour");
    const d = f ? window.TitanTraining.at({ date: at, details: { timezone: f.zone } }) : at, dit = `${S.when === "yesterday" ? t("hier") : F().fullDay(d)}, ${heure(d)}`;
    return loin ? `${dit} (${Z().lieu(loin.zone) || Z().libelle(loin.zone, at.getTime())})` : dit;
  }
  const ago = (ms) => {
    const min = Math.max(0, Math.round((Date.now() - ms) / 60000));
    return min < 1 ? "à l’instant" : min < 60 ? `il y a ${min} min` : min < 1440 ? `il y a ${Math.floor(min / 60)} h` : min < 2880 ? "hier" : `il y a ${Math.floor(min / 1440)} jours`;
  };
  /** L'allure ou la vitesse, calculée sous les yeux : { nom, valeur, unite }, ou rien tant qu'il manque une mesure. */
  function lireAllure() {
    const form = S_().formOf(S.sport), dur = duration();
    const decouper = (nom, dit) => { const m = /^([\d:.,]+)\s*(.*)$/.exec(String(dit || "")); return m ? { nom: t(nom), valeur: m[1], unite: m[2] } : null; };
    if (!dur) return null;
    if (form === "distance") {
      const km = num(S.distance);
      if (!(km > 0)) return null;
      return S_().paceMode(S.sport) === "pace" ? decouper("allure", F().pace(km, dur)) : decouper("vitesse", F().speed(km, dur));
    }
    const m = form === "swim" ? num(S.meters) : null;
    if (!(m > 0)) return null;
    const sec = Math.round((dur * 60) / (m / 100));
    return decouper("allure", `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")} /100 m`);
  }

  /** La dernière séance de chaque exercice : la colonne « Dernière fois ». */
  function precedents() {
    const noms = new Set((S.exercises || []).map((e) => String(e.name || "").trim()).filter(Boolean)), vus = {};
    for (const l of parDate(window.state?.history)) {
      if (Object.keys(vus).length === noms.size) break;
      for (const e of l.details?.exercises || []) if (noms.has(e.name) && !vus[e.name]) vus[e.name] = seriesDe(e);
    }
    return vus;
  }
  const seriesDe = (e) => (e.setRows?.length ? e.setRows : Array.from({ length: Math.max(1, Number(e.sets) || 1) }, () => ({ weight: e.weight, reps: e.reps, seconds: e.seconds })));

  /** Les lignes du compteur d'escalade : les cotations proposées, plus celles déjà comptées. */
  function cotations() {
    const systeme = S.climbing.system, avant = lastOfSport()?.details?.extras || {};
    const memes = avant.grade_system === systeme ? { grades: avant.grades, best: avant.max_done } : {};
    const cotes = [...new Set([...V.cotationsProposees(systeme, memes), ...Object.keys(S.cotes || {})])];
    return V.echelle(systeme).filter((c) => cotes.includes(c)).map((cote) => ({ cote, n: Number(S.cotes?.[cote]) || 0 }));
  }

  /* « Corriger et renvoyer » : la saisie reprend une séance refusée par le serveur ; l'enregistrer remplace la séance refusée. */
  const replacedItem = () => (S?.replaces ? (window.TitanQueue?.list?.() || []).find((i) => i.key === S.replaces) : null) || null;
  function correction() {
    const item = replacedItem();
    if (!item || !window.TitanSyncState?.replaceable(item)) return "";
    return [t("correction"), item.reason ? t("motif", { motif: item.reason }) : ""].filter(Boolean).join(" ");
  }
  function correctionOf(log) {
    const d = new Date(log.date), zone = log.details?.timezone;
    if (Number.isNaN(d.getTime())) return {};
    const x = log.details?.extras || {}, sortie = { when: "other", date: F().dateKey(d), time: heure(d), note: String(log.details?.note || ""), ...(log.details?.together ? { ensemble: String(log.details.together) } : {}) };
    // La séance garde le fuseau où elle a été notée : corrigée de retour de voyage, elle ne change pas de jour.
    if (Z()?.valide(zone) && (log.details.zoneSource || zone !== Z().appareil())) dater(sortie, d.getTime(), { zone, source: Z().SOURCES.includes(log.details.zoneSource) ? log.details.zoneSource : "chosen" });
    if (S_().formOf(log.sport) !== "climbing") return sortie;
    // Une séance d'escalade corrigée garde ses réussites : l'ancien formulaire les laissait vides.
    const cotes = Object.fromEntries(String(x.grades || "").split(",").map((p) => p.split("×").map((v) => v.trim())).filter(([c, n]) => c && Number(n) > 0).map(([c, n]) => [c, Number(n)]));
    return { ...sortie, cotes, compteurs: { attempts: String(x.attempts ?? ""), successes: String(x.successful_routes ?? ""), best: String(x.max_done ?? "") } };
  }

  /** Le fichier dit-il combien de temps la personne a bougé ? */
  const mesuree = (g) => g.kind === "recorded" && g.movingMinutes > 0;
  /** Les trous de 5 minutes ou plus se disent avant d'enregistrer : ce qui n'est pas compté, ou ce qu'il reste à écrire. */
  function coupures(g) {
    const c = g.longGaps;
    if (!c?.count) return "";
    const quoi = { n: c.count, duree: F().duration(c.seconds / 60) };
    if (!mesuree(g)) return t("coupureInconnue", quoi);
    return [t("coupure", quoi), c.missedKm > 0 ? t("coupureSansTrace", { km: F().distance(c.missedKm) }) : ""].filter(Boolean).join(" ");
  }
  /** Le fuseau n'est écrit nulle part : celui de l'appareil est supposé, et la ligne de la date le dit (F27). Sûr ou choisi, il ne se commente pas. */
  function heureSupposee() {
    const f = fuseau();
    return f?.source === "device" ? t("heureSupposee", { lieu: Z().duLieu(f.zone) || t("cetAppareil") }) : "";
  }
  /** Ce que la lecture a laissé de côté ou complété se dit, comme les coupures : rien ne se corrige en silence. */
  function remarques(g) {
    return [coupures(g), g.ignoredPoints > 0 ? t("pointsEcartes", { n: g.ignoredPoints }) : "", g.filledAltitudes > 0 ? t("altitudesCompletees", { n: g.filledAltitudes }) : "",
      g.seriesSautees > 0 ? t("seriesSautees", { n: g.seriesSautees }) : "", g.abime ? t("fichierAbime") : "", g.coupe ? t("fichierCoupe.note") : "", S.valeursGardees ? t("valeursGardees") : ""].filter(Boolean).join(" ");
  }
  const nomFichier = (g) => t("fichierNomme", { format: String(g?.format || "gpx").toUpperCase() });
  function fichier() {
    const g = S.gpx;
    if (!g) return null;
    const distance = g.meters ? `${F().number(g.meters)} m` : g.distanceKm > 0 ? F().distance(g.distanceKm) : "";
    const detail = [distance, mesuree(g) ? F().duration(g.movingMinutes) : t(g.kind === "route" ? "fichierSansTemps" : "fichierDuree")].filter(Boolean).join(", ");
    return { trace: window.TitanGpxView?.trace?.(g) || "", titre: nomFichier(g), detail, coupures: remarques(g), garder: g.trace && tracesOuvertes() ? { coche: S.garderTrace === true } : null };
  }

  // R7 : sans accord, ou avant 15 ans déclarés, la fréquence cardiaque notée la dernière fois ne rouvre pas sa case.
  const reference = () => { const l = S.replaces ? null : lastOfSport(); return l ? { ...prefillFromLog(l), extras: window.TitanAccordsCompte.peutNoter() ? l.details?.extras || {} : window.TitanAccords.sansSante({ extras: l.details?.extras || {} }).extras } : null; };
  function modele() {
    const forme = S_().formOf(S.sport), ref = reference(), at = performedAt(), seul = structuree() && !S.parties && !S.replaces && !S.gpx && !terminer, garnie = S.parties ? true : exercisesPayload().length > 0;
    return {
      structure: seul, autreSport: seul && !window.TitanStructure.MULTISPORT.includes(S.sport), garderModele: structuree() && garnie,
      S, titre: S.routine || (S.parties && !S.epreuve ? N().titre({ sport: S.sport, details: { structure: { parts: S.parties } } }) : ""), reference: ref, optionnelles: V.optionnelles(S.sport, S, ref), modes: S.replaces || S.gpx || !avecDirect() ? null : S.parties || S.origine || S.ensemble ? null : direct ? "direct" : "fait",
      quand: direQuand(), supposee: heureSupposee(), ancienne: Boolean(at && E().isHistorical(at.getTime())), allure: lireAllure(), precedents: precedents(), repos: reposHtml(),
      routines: (window.state?.user?.gymRoutines || []).length, // N2 : le modèle prend la place de la routine, sauf pour qui en a déjà : elles restent modifiables.
      garderRoutine: (!structuree() || routines().length > 0) && forme === "strength" && garnie && !S.parties, cotations: forme === "climbing" && !S.parties ? cotations() : [],
      fichier: fichier(), correction: correction(), reprise: resumed ? ago(resumed.at) : "",
      importer: forme === "distance" && !S.gpx && !S.parties && (Boolean(S.replaces) || !drapeau("screens.activityhub")),
    };
  }

  const retour = `<button type="button" class="coq-retour" data-act="back" aria-label="${esc(UI.texte("commun.retour"))}">${UI.icone("chevronLeft")}</button>`;
  function choixHtml() {
    return `<header class="asc-page-head"><h1 tabindex="-1" data-pick-title>${ecrire(UI.texte("nouvelle.titre"))}</h1></header><div class="nouvelle-page">${N().contenu(N().etat())}</div>`;
  }
  /** /training?mode=import : le fichier d'abord ; le sport se lit dedans. */
  function importHtml() {
    const garmin = !window.TitanData.isGuest() && drapeau("screens.garmin");
    return `<header class="asc-page-head fille">${retour}<h1 tabindex="-1" data-import-title>${ecrire(UI.texte("nouvelle.importerTitre"))}</h1></header>
      <div class="nouvelle-page"><p class="t-texte">${ecrire(UI.texte("nouvelle.importerTexte"))}</p>${N().fichier("bt j s", "nouvelle.importerChoisir")}<p class="t-secondaire" role="status" data-etat></p>
      ${garmin ? UI.rangee({ visuel: `<span class="sp">${UI.icone("timer")}</span>`, titre: t("garmin"), detail: t("garminDetail"), href: "/reglages#sources", attrs: { "data-garmin": true } }) : ""}</div>`;
  }

  let dessine = ""; // le choix du sport tel qu'il est à l'écran : une réponse tardive ne le redessine que s'il change
  /** Redessine, puis rend la main au même champ ou au même bouton. */
  function render() {
    if (!root || !S) return;
    if (terminer) return dessinerTerminer();
    if (D()?.ouverte()) return D().dessiner();
    const garde = repere(document.activeElement);
    zone = root;
    const saisie = S.step === "form";
    document.body.toggleAttribute("data-en-seance", saisie);
    if (saisie && direct && avecDirect()) D().preparer(root, { sport: S.sport, entete: V.enTete(modele()), onglets: V.onglets(modele()), attente: autreEnAttente(), log: lastOfSport(), derniere: lastOfSport() ? window.TitanNouvelle?.resume?.(lastOfSport()) || "" : "" });
    else {
      dessine = saisie ? V.formulaire(modele()) : S.step === "import" ? importHtml() : choixHtml();
      UI.redessiner(root, dessine);
    }
    const page = root.querySelector(".nouvelle-page");
    if (page) N().brancher(page, { choisir: (sport, note) => ouvrirSport(sport, { note }), refaire, routine: ouvrirRoutine, fichier: (f) => onGpx(f), modele: ouvrirModele, prevue: ouvrirPrevue, modeles: mesModeles });
    root.setAttribute("aria-busy", "false"); // l'écran est là : les lecteurs d'écran peuvent dire ce qui y change
    if (garde && document.activeElement === document.body) root.querySelector(garde)?.focus({ preventScroll: true });
    window.titanShell?.refresh?.();
    apercu();
  }

  /* ---------- À côté, sur un ordinateur : la séance telle qu'elle se lira (F39, js/app/saisie-apercu.js) ---------- */
  const large = window.matchMedia("(min-width: 1100px)");
  const APERCU = { TitanProgres: "/js/app/progres.js?v=1", TitanFiche: "/js/app/fiche.js?v=1", TitanImage: "/js/core/image-seance.js?v=1", TitanPublication: "/js/app/publication.js?v=1", TitanApercu: "/js/app/saisie-apercu.js?v=1" };
  let aDessiner = 0;
  const avecApercu = () => Boolean(root && S && large.matches && S.step === "form" && !terminer && !D()?.ouverte());
  function apercu() {
    if (!avecApercu()) return void window.TitanApercu?.retirer();
    document.body.toggleAttribute("data-apercu", true);
    if (aDessiner) return;
    aDessiner = requestAnimationFrame(async () => {
      try { await Promise.all([N().charger(APERCU), N().style("/css/titan/publication.css?v=1")]); } catch { aDessiner = 0; document.body.removeAttribute("data-apercu"); return; }
      aDessiner = 0;
      if (!avecApercu()) return void window.TitanApercu.retirer();
      let brouillon = null;
      try { brouillon = direct ? null : build(); } catch { /* une mesure à moitié tapée */ }
      window.TitanApercu.montrer(root.parentElement, { brouillon, avant: S.replaces ? null : lastOfSport(), qui: { nom: UI.texte("image.moi"), avatar: window.titanShell?.user?.().avatar, id: window.TitanData.isGuest() ? null : window.state?.user?.id } });
    });
  }
  large.addEventListener("change", () => apercu());
  /** De quoi retrouver un champ ou un bouton après un nouveau dessin. */
  function repere(el) {
    if (!(el instanceof HTMLElement) || !(root?.contains(el) || terminer?.contains(el))) return null;
    for (const noms of [["k"], ["pick", "v"], ["cote", "pas"], ["serie", "i", "j"], ["act", "i"], ["act", "partie"], ["act"], ["ajouter"], ["vue"], ["sport"], ["refaire"], ["routine"], ["modele"], ["prevue"], ["mesModeles"]])
      if (noms.every((n) => el.dataset[n] !== undefined)) return noms.map((n) => `[data-${n}="${CSS.escape(el.dataset[n])}"]`).join("");
    return el.id ? `#${CSS.escape(el.id)}` : null;
  }
  function rafraichirChoix() {
    if (S?.step === "pick" && root && choixHtml() !== dessine) render();
  }
  function updateDerived() {
    apercu();
    const d = zone?.querySelector("#derived");
    if (d) d.innerHTML = V.allure(lireAllure());
    const total = S.parties && zone?.querySelector("[data-total-parties]");
    if (total) total.innerHTML = SS().direTotal(S);
  }

  /* ---------- L'erreur, sous le champ ---------- */
  function effacerErreurs() {
    zone?.querySelectorAll(".erreur-saisie").forEach((e) => e.remove());
    zone?.querySelectorAll('[aria-errormessage="erreur-saisie"], [aria-describedby~="erreur-saisie"]').forEach((el) => {
      el.removeAttribute("aria-invalid");
      const reste = (el.getAttribute("aria-describedby") || "").split(" ").filter((x) => x && x !== "erreur-saisie").join(" ");
      if (reste) el.setAttribute("aria-describedby", reste); else el.removeAttribute("aria-describedby");
      el.closest(".champ")?.classList.remove("e");
    });
  }
  /** Le champ que build() nomme ; une date se corrige dans la feuille « Quand », une première série dans le tableau ou par le bouton. */
  function champDe(nom) {
    const direct_ = nom && zone.querySelector(`[data-k="${CSS.escape(nom)}"]`);
    if (direct_) return direct_;
    if (nom === "date" || nom === "time") return zone.querySelector('[data-act="quand"]');
    if (nom?.startsWith("exercises.")) return zone.querySelector('[data-serie="repetitions"], [data-act="add-ex"]');
    if (nom?.startsWith("climbing.")) return zone.querySelector("[data-cote]");
    return null;
  }
  function montrerErreur(message, nom) {
    effacerErreurs();
    // La mesure fautive peut être repliée derrière « Autre », et l'exercice fautif fermé : ils s'ouvrent.
    const id = nom?.startsWith("extras.") ? nom.slice(7) : nom === "climbing.attempts" ? "attempts" : nom === "elevation" ? nom : "";
    const i = nom?.startsWith("exercises.") ? Number(nom.split(".")[1]) : -1;
    if (id && !zone.querySelector(`[data-k="${CSS.escape(nom)}"]`)) { S.ouverts = [...new Set([...(S.ouverts || []), id])]; render(); }
    else if (S.exercises[i] && !S.exercises[i].ouvert && S.exercises.length > 1) { ouvrirExercice(i); }
    const champ = champDe(nom);
    if (!champ) return status(message, "err");
    status("");
    const p = document.createElement("p");
    p.className = "t-secondaire erreur-saisie";
    p.id = "erreur-saisie";
    p.setAttribute("role", "alert");
    p.textContent = UI.insecables(message);
    // La durée partage sa rangée avec l'allure : l'erreur passe dessous, pas entre les deux.
    (champ.closest(".temps") || champ.closest(".champ-mesure, .series, .cotations, .lig") || champ).insertAdjacentElement("afterend", p);
    champ.setAttribute("aria-invalid", "true");
    champ.setAttribute("aria-describedby", [champ.getAttribute("aria-describedby"), "erreur-saisie"].filter(Boolean).join(" "));
    champ.closest(".champ")?.classList.add("e");
    champ.scrollIntoView({ block: "center" });
    champ.focus({ preventScroll: true });
  }

  /* ---------- Ce que l'enregistrement sait déjà ---------- */
  function queueLiveSettlement(ownerId, eventId) {
    try {
      const key = `titan_live_settle_v1:${ownerId}`;
      const list = JSON.parse(localStorage.getItem(key) || "[]");
      if (!list.some((p) => p.eventId === eventId)) list.push({ eventId, addedAt: Date.now() });
      localStorage.setItem(key, JSON.stringify(list.slice(-30)));
    } catch { /* storage full: the session is saved, only the world reaction is skipped */ }
    if (owner() === ownerId) settleLive(ownerId, eventId);
  }
  /** Settles right away when possible, so the world reacts without another page; the queued entry stays as the retry: kept on any
      error, dropped only on a final answer. The next visit to this page retries it, and so does the Camp (js/app/camp.js). */
  function settleLive(ownerId, eventId) {
    const client = window.titanClient;
    if (!client || !eventId || String(ownerId).startsWith("guest_")) return;
    Promise.resolve(client.rpc("titan_live_settle_v1", { p_event: eventId })).then(({ data, error } = {}) => {
      if (error || !data || data.status === "held") return;
      try {
        const key = `titan_live_settle_v1:${ownerId}`;
        localStorage.setItem(key, JSON.stringify(JSON.parse(localStorage.getItem(key) || "[]").filter((p) => p.eventId !== eventId)));
      } catch { /* the queued entry is settled again later, which the server answers as a replay */ }
    }, () => { /* offline: the queued entry is retried */ });
  }

  function prefillFromLog(l) {
    const m = window.TitanTraining.duration(l);
    const p = { note: "" };
    if (m) {
      const secs = Math.round(m * 60);
      p.durH = String(Math.floor(secs / 3600) || "");
      p.durM = String(Math.floor((secs % 3600) / 60));
      p.durS = secs % 60 ? String(secs % 60) : "";
    }
    const form = S_().formOf(l.sport);
    if (form === "distance" && l.unit === "km") p.distance = String(l.val);
    if (form === "swim" && l.unit === "m") p.meters = String(l.val);
    if (l.details?.elevation) p.elevation = String(l.details.elevation);
    if (l.details?.bio?.rpe) p.rpe = Number(l.details.bio.rpe);
    if (Array.isArray(l.details?.exercises) && l.details.exercises.length)
      p.exercises = l.details.exercises.map((e) => ({
        name: e.name,
        variant: e.variant || "",
        kind: e.kind || (form === "bodyweight" ? "bodyweight" : "weighted"),
        sets: (e.setRows?.length ? e.setRows : Array.from({ length: e.sets || 1 }, () => ({ weight: e.weight, reps: e.reps }))).map((s) => ({ weight: s.weight ?? "", reps: s.reps ?? "", rir: s.rir ?? "", seconds: s.seconds ?? "" })),
      }));
    if (l.details?.extras) {
      const x = l.details.extras;
      // Un nom de système que cet écran ne connaît pas ferait refuser toute cotation : celui de la discipline le remplace.
      const discipline = GRADE_SYSTEMS[x.climbing_discipline] ? x.climbing_discipline : "Bloc", systemes = GRADE_SYSTEMS[discipline];
      if (form === "climbing") p.climbing = { discipline, location: x.location || "Salle", system: systemes.includes(x.grade_system) ? x.grade_system : systemes[0], belay: x.belay || "", attempts: "", successes: "", best: "" };
      else p.extras = { ...x };
    }
    return p;
  }

  /* The same effort already in the journal (a watch import, a GPX imported twice, a session typed again after an error): ask once,
     never merge nor block. Shared rules with Android: V15 groups and overlap (js/core/sport-contracts.js), V1.6.2 verdict, sources,
     times and diverging fields (js/core/session-match.js). « Ce sont deux séances » is the athlete's decision: it travels with the new
     session (details.match.distinct_from), so the same pair is never asked again and a replayed import keeps it. */
  let duplicateAccepted = null;
  const X_id = (l) => String(l?.client_event_id || l?.details?.client_event_id || l?.id || "");
  function duplicateOf(b) {
    const C = window.TitanSportContracts, M = window.TitanSessionMatch;
    if (!b.data.performedAt) return null;
    const minutes = b.data.duration || (b.unit === "min" ? b.val : null), sport = b.sport;
    // The refused session being corrected is not a twin of its own correction (V1.6.1).
    const replaced = replacedItem()?.payload?.details?.client_event_id;
    const history = (window.state?.history || []).filter((l) => !replaced || X_id(l) !== replaced);
    if (M?.classify) {
      const draft = { sport, unit: b.unit, val: b.val, date: b.data.performedAt, details: { timezone: b.data.timezone, duration: minutes, hasGpx: b.data.hasGpx, gpxStats: b.data.gpxStats, gpxFingerprint: b.data.gpxFingerprint, extras: b.data.extras, live: b.data.live } };
      const m = M.classify(draft, history);
      return m?.b?.raw ? { log: m.b.raw, match: m } : null;
    }
    const twin = C?.findDuplicate?.({ sport, date: b.data.performedAt, minutes }, history);
    return twin ? { log: twin, match: null } : null;
  }  const ecarts = (m) => (m?.divergences || []).map((d) => t("double.ecart", { mesure: d.label, avant: d.b, ici: d.a }));
  /** R9 : ce que cette saisie peut ajouter à la séance du journal, { valeurs, ref }, ou null (rien à remplir, hors ligne, compte pas encore prêt).
      Une séance refusée que l'on corrige remplace la sienne : elle ne se verse pas dans une autre. */
  async function complements(b, log) {
    const M = window.TitanSessionMatch, x = b.data.extras || {}, f = S.duFichier || {};
    const valeurs = { distance: x.distance_unknown ? null : M.toKm(b.val, b.unit), elevation: b.data.elevation, avg_hr: x.avg_hr };
    if (S.replaces || S.parties || !M.mayComplete(log, valeurs)) return null;
    const lu = S.gpx && { format: S.gpx.format || "gpx", distance: f.distance ?? (num(f.meters) > 0 ? num(f.meters) / 1000 : null), elevation: f.elevation, avg_hr: f["extras.avg_hr"] };
    try { if (!window.TitanCompleter) await charger("/js/app/completer.js?v=1"); } catch { return null; }
    const trouve = M.complement(await window.TitanCompleter.manques(log), valeurs, lu);
    return trouve && { valeurs: trouve, ref: (lu && b.data.gpxFingerprint) || null };
  }
  /** « Ce sont deux séances » est la décision de la personne : elle voyage avec la séance, la même paire n'est plus jamais demandée.
      plus : ce que « Compléter la séance » ajouterait ; la réponse est alors true (compléter), "autre" (garder les deux) ou false. */
  function demanderDouble(twin, m, plus) {
    const la = window.TitanTraining.shown(twin), quand = `${F().fullDay(la)} à ${heure(la)}`; // l'heure du lieu, comme le journal (F38)
    const lignes = [...ecarts(m), ...(plus ? [UI.texte("completer.ajout", { quoi: window.TitanCompleter.dire(plus.valeurs, twin.sport) })] : [])];
    return UI.demander({
      titre: t(m?.rule?.startsWith("Même fichier") ? "double.fichier" : "double.titre"), phrase: t("double.phrase", { sport: S_().label(twin.sport), quand }), espace: "seance",
      details: lignes.length ? `<ul class="t-secondaire ecarts">${lignes.map((l) => `<li>${ecrire(l)}</li>`).join("")}</ul>` : "", ...(plus ? { oui: UI.texte("completer.bouton"), autre: t("double.oui") } : { oui: t("double.oui") }), non: t("double.non"),
    });
  }
  /** Des séries cochées et d'autres non : on demande une fois ce que valent les secondes. Sans aucune coche, tout compte, comme avant.
      Rend « tout », « cochees », ou rien si la question est refermée. */
  async function reglerCoches() {
    const series = S.exercises.flatMap((e) => e.sets.filter((s) => (e.kind === "hold" ? num(s.seconds) : num(s.reps)) > 0));
    const non = series.filter((s) => !s.faite).length;
    if (!non || non === series.length) return "tout";
    const garder = await UI.demander({ titre: t("cocher.titre"), phrase: t("cocher.phrase", { n: non }), oui: t("cocher.garder"), non: t("cocher.retirer"), espace: "seance" });
    return garder === null ? "" : garder ? "tout" : "cochees";
  }

  /** Les parties d'une épreuve ne font pas son total : on demande une fois laquelle des deux distances garder. Rend vrai pour continuer. */
  let ecartVu = null;
  async function reglerParties(b) {
    const ecart = !S.parties && b.unit === "km" ? window.TitanSportContracts?.partsGap?.(b.sport, b.val, b.data.extras) : null;
    if (!ecart || (ecartVu?.S === S && ecartVu.parts === ecart.parts && ecartVu.total === ecart.total)) return true;
    const avant = S, parts = F().distance(ecart.parts), total = F().distance(ecart.total);
    const oui = await UI.demander({ titre: t("ecart.titre"), phrase: t("ecart.phrase", { parts, total }), oui: t("ecart.garder", { v: parts }), autre: t("ecart.garder", { v: total }), non: t("ecart.revoir"), espace: "seance" });
    if (!oui || S !== avant) return false;
    if (oui === true) { S.distance = String(ecart.parts).replace(".", ","); render(); }
    else ecartVu = { S, ...ecart };
    return oui === true ? "refait" : true;
  }

  let cherche = false;
  /** series : la réponse déjà donnée sur les séries non cochées, quand l'enregistrement reprend après une autre question.
      ajout : la saisie complète la séance du journal au lieu d'en créer une seconde. */
  async function save(btn, series = "", ajout = null) {
    if (saving || cherche || btn.disabled) return;
    const la = memeSeance();
    series ||= await reglerCoches();
    if (!series || !la() || !btn.isConnected) return;
    const b = build({ cochees: series === "cochees" });
    const parties = b.errors.length || ajout ? true : await reglerParties(b);
    if (!parties || !la() || saving) return;
    if (parties === "refait") { const bouton = zone.querySelector('[data-act="save"]'); return bouton instanceof HTMLButtonElement ? save(bouton, series) : undefined; }
    if (!btn.isConnected) return;
    const found = !b.errors.length ? duplicateOf(b) : null;
    const twin = found?.log || null;
    if (twin && !ajout && duplicateAccepted !== X_id(twin)) {
      const avant = S;
      let plus = null;
      cherche = true;
      try { plus = await complements(b, twin); } finally { cherche = false; }
      if (S !== avant || saving || !btn.isConnected) return;
      const reponse = await demanderDouble(twin, found.match, plus);
      if (!reponse || S !== avant || saving) return;
      if (plus && reponse === true) return save(btn, series, { ...plus, log: twin });
      duplicateAccepted = X_id(twin);
      return save(btn, series);
    }
    if (twin && duplicateAccepted === X_id(twin)) b.data.match = { distinct_from: [...new Set([X_id(twin), twin.id].filter(Boolean).map(String))], decided_at: new Date().toISOString() };
    if (b.errors.length) return montrerErreur(b.errors[0], b.fields[0]);
    // R7 : une valeur venue d'un brouillon, d'un fichier ou de la séance en direct. Un refus la retire, la séance s'enregistre.
    // « Compléter » n'envoie que ce qui manquait : la question porte sur ces valeurs-là.
    // Une séance corrigée garde ce qu'elle portait déjà.
    if (window.TitanAccords.porteSante(ajout ? { extras: ajout.valeurs } : b.data) && !(S.replaces ? window.TitanAccordsCompte.accordee() : window.TitanAccordsCompte.peutNoter())) {
      const oui = await window.TitanAccordsCompte.demanderSante();
      if (oui === null || !la() || !btn.isConnected || saving) return; // fermée sans répondre : rien ne s'enregistre
      if (!oui) {
        b.data = window.TitanAccords.sansSante(b.data);
        if (ajout) ajout = { ...ajout, valeurs: window.TitanAccords.ajoutPourEnvoi(ajout.valeurs, null) };
        if (ajout && !Object.keys(ajout.valeurs).length) return status(UI.texte("completer.sansSante"));
      }
    }
    effacerErreurs();
    const form = zone.querySelector("[data-saisie]") || zone;
    const task = { controls: new Map(), labels: new Map(), busy: new Map() };
    const draft = S, submitOwner = owner(), client = window.titanClient, epoch = window.titanAccountTransition?.epoch;
    const submittedKey = draftKey(), submissionId = crypto.randomUUID();
    persist(submissionId);
    const current = () => saving === task && S === draft && owner() === submitOwner && client === window.titanClient
      && epoch === window.titanAccountTransition?.epoch && !window.titanAccountTransition?.active;
    saving = task; // Reserve before logActivity can start a durable write.
    invalidateGpx(); // A file read from before this submission cannot replace its draft.
    zone.querySelectorAll("button, input, select, textarea").forEach(control => {
      task.controls.set(control, control.disabled);
      control.disabled = true;
    });
    zone.querySelectorAll("label.bt, label.puce").forEach(label => {
      task.labels.set(label, label.getAttribute("aria-disabled"));
      label.setAttribute("aria-disabled", "true");
    });
    // La ligne d'état reste hors des régions occupées, sinon un lecteur d'écran la tairait.
    for (const region of [...form.children, btn].filter((r) => !r.querySelector("#seance-status"))) {
      task.busy.set(region, region.getAttribute("aria-busy"));
      region.setAttribute("aria-busy", "true");
    }
    // Occupée, la feuille « Terminer » ne se referme ni par Échap ni par le retour.
    const boite = terminer;
    boite?.setAttribute("aria-busy", "true");
    const libelle = btn.querySelector("span"), dit = libelle?.innerHTML;
    if (libelle) libelle.innerHTML = ecrire(t("enregistrement"));
    status(t("enregistrement"), "envoi"); // Le bouton le montre ; cette ligne le dit aux lecteurs d'écran et efface l'ancienne erreur.
    try {
      const sport = b.sport;
      const tm = timer();
      const log = ajout ? await window.TitanCompleter.remplir(ajout.log, ajout.valeurs, ajout.ref) : await window.logActivity(sport, b.data, { quiet: true, replaces: draft.replaces || null });
      if (log) clearSubmittedDraft(submittedKey, submissionId);
      if (log && draft.graine) D().oublier(submitOwner, draft.graine);
      if (log && draft.garderTrace && draft.gpx?.trace && tracesOuvertes()) void garderTrace(draft.gpx, sport, log.client_event_id);
      // La séance est écrite : son règlement attend dans la file de son compte, quoi que montre l'écran maintenant.
      if (log && b.data.live && !ajout) queueLiveSettlement(submitOwner, log.client_event_id);
      if (!current()) return;
      if (!log) throw new Error(t("non"));
      if (elapsedMs(tm)) setTimer({ elapsed: 0, started: null });
      if (!ajout) window.dispatchEvent(new CustomEvent("titan:session-stored", { detail: { ownerId: submitOwner, logId: log.client_event_id } }));
      if (!current()) return;
      const count = P().activeLogs(window.state?.history || []).length;
      const mesure = ajout ? null : window.TitanAnalytics?.sessionEvent?.(count);
      if (mesure) window.TitanAnalytics.track(mesure, { family: S_().familyOf(sport) });
      localGpxOriginal = null;
      const fromPicker = history.state?.seance === "form";
      const feuille = terminer, trace = draft.gpx ? window.TitanGpxView?.trace?.(draft.gpx) || "" : "", doc = draft.gpx?.trace || null;
      terminer = null;
      resumed = null;
      direct = false;
      S = fresh();
      // The form was one history step after the picker: step back onto it, so Back after the result leaves the page in one press.
      if (fromPicker) stepBack();
      else address(() => history.replaceState(null, "", "/training"));
      render();
      feuille?.close();
      // The save button is gone with the form: give the result sheet a place to hand the focus back to when it closes.
      if (document.activeElement === document.body) root.querySelector("[data-pick-title]")?.focus({ preventScroll: true });
      if (ajout) UI.message({ texte: UI.texte("completer.fait", { quoi: window.TitanCompleter.dire(ajout.valeurs, log.sport) }), action: { libelle: UI.texte("completer.voir"), faire: () => location.assign(`/journal?session=${encodeURIComponent(X_id(log))}`) }, duree: 8000 });
      else window.TitanMoment?.open(log, { trace, doc });
    } catch (error) {
      if (!current()) return;
      status(error?.message || t("non"), "err");
      // La feuille a été refermée pendant l'envoi : la séance en direct est toujours là, l'erreur se dit par-dessus.
      if (boite && !boite.open) { terminer = null; zone = root; S = fresh(draft.sport); render(); UI.message({ texte: error?.message || t("non") }); }
    } finally {
      boite?.removeAttribute("aria-busy");
      if (libelle) libelle.innerHTML = dit;
      task.controls.forEach((disabled, control) => { control.disabled = disabled; });
      task.labels.forEach((value, label) => {
        if (value === null) label.removeAttribute("aria-disabled");
        else label.setAttribute("aria-disabled", value);
      });
      task.busy.forEach((value, region) => {
        if (value === null) region.removeAttribute("aria-busy");
        else region.setAttribute("aria-busy", value);
      });
      if (saving === task) saving = null;
      if (btn.isConnected && !btn.disabled && document.activeElement === document.body) btn.focus();
    }
  }

  /** Le tracé rejoint la bibliothèque après la séance : d'abord sur l'appareil, puis dans le compte. Un échec se dit, la séance reste. */
  async function garderTrace(g, sport, eventId) {
    const debut = Date.parse(g.start);
    let r = null;
    try {
      await bibliotheque();
      // Le serveur date de son arrivée une sortie de plus d'un an : son nom garde le vrai jour.
      const name = Date.now() - debut > 399 * 86400000 ? t("traceAncienne", { jour: new Date(debut).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) }) : "";
      r = await window.TitanRoutes.garderTrace(g.trace, { sport, eventId, startedAt: debut, distanceM: g.distanceKm * 1000, durationS: (g.movingMinutes || g.elapsedMinutes || 0) * 60, ascentM: g.ascent, name });
    } catch { /* dit ci-dessous */ }
    if (!r?.ok) UI.message({ texte: t("traceNon") });
  }
  async function basculerTrace(el) {
    const la = memeSeance();
    S.garderTrace = el.checked;
    persist();
    if (!el.checked) return;
    try { await bibliotheque(); }
    catch { if (!la()) return; S.garderTrace = false; if (el.isConnected) el.checked = false; persist(); UI.message({ texte: t("traceNon") }); }
  }

  /* ---------- Le fichier de montre ----------
     Du choix du sport ou de la page d'import, le sport se lit dans le fichier ; depuis un formulaire, celui du formulaire reste. */
  /** Pourquoi un fichier ne se lit pas, en une phrase. Un nom en .gpx, .tcx ou .fit dont le contenu est autre chose est nommé. */
  function motif(r, nom) {
    if (r.error === "gpx" && r.message) return r.message;
    if (r.error !== "format" && r.error !== "illisible") return t(`fichierRefuse.${r.error}`, { n: FICHIER_MAX / 1048576 });
    const ext = /\.(gpx|tcx|fit)$/i.exec(nom || "")?.[1];
    return ext ? t("fichierRefuse.illisible", { format: ext.toUpperCase() }) : t(r.error === "format" ? "fichierRefuse.format" : "gpxIllisible");
  }
  const logsDuJournal = () => window.state?.history || [];
  const direPartie = (p) => [p.meters ? `${F().number(p.meters)} m` : p.distanceKm > 0 ? F().distance(p.distanceKm) : "", p.movingMinutes ? F().duration(p.movingMinutes) : ""].filter(Boolean).join(", ");
  /** Plusieurs sports dans un fichier : l'épreuve entière d'abord, puis chacun. */
  async function choisirPartie(parties) {
    const id = await UI.choisir({ titre: t("fichierPlusieurs"), espace: "seance", options: parties.map((p, i) => ({ id: String(i), libelle: [S_().label(N().sportDuFichier("", { logs: logsDuJournal(), partie: p })), direPartie(p)].filter(Boolean).join(" : ") })) });
    return id === null ? null : parties[Number(id)];
  }
  /** F36 : la fin du fichier manque. Rien n'entre dans la séance sans que la personne l'ait su et accepté. */
  function garderCoupe(r) {
    const lues = r.ensemble ? [r.ensemble] : r.parties, somme = (cle) => lues.reduce((n, p) => n + (p[cle] || 0), 0);
    const quoi = direPartie({ meters: lues.length === 1 ? lues[0].meters : 0, distanceKm: somme("distanceKm"), movingMinutes: somme("movingMinutes") });
    return UI.demander({ titre: t("fichierCoupe.titre"), phrase: [quoi ? t("fichierCoupe.lu", { quoi }) : "", t("fichierCoupe.phrase")].filter(Boolean).join(" "), oui: t("fichierCoupe.garder"), non: t("fichierCoupe.laisser"), espace: "seance" });
  }
  /** La liste des sports s'ouvre parce que le fichier ne dit pas le sien : elle commence par dire ce qui a été lu (F36). Rend { sport, note }. */
  const demanderSport = (partie) => new Promise((ok) => {
    const depart = partie.start ? window.TitanTraining.at({ date: partie.start, details: { timezone: fuseauDe(partie).zone } }) : null;
    const quoi = [direPartie(partie), depart && !Number.isNaN(depart.getTime()) ? `${F().fullDay(depart)} à ${heure(depart)}` : ""].filter(Boolean).join(", ");
    N().tous({ autre: true, phrase: [quoi ? t("fichierSansSport.lu", { quoi }) : t("fichierSansSport.luSeul"), t("fichierSansSport.phrase")].join(" "), choisir: (sport, note) => ok({ sport, note }) }).addEventListener("close", () => setTimeout(() => ok(null), 0));
  });

  /** Un GPX ou un TCX se lit comme un texte. Un caractère de commande au début dit autre chose (FIT, archive, UTF-16) : là, ce sont les octets. */
  async function contenuDe(file) {
    const debut = new Uint8Array((await file.slice?.(0, 16).arrayBuffer()) || 0);
    return debut.some((o) => o < 32 && o !== 9 && o !== 10 && o !== 13) ? file.arrayBuffer() : file.text();
  }
  async function onGpx(file) {
    if (!file || saving || !S) return;
    const dire = (message, kind = "warn") => {
      const el = root.querySelector("[data-etat]");
      if (el) { el.dataset.kind = kind; el.textContent = UI.insecables(message); } else status(message, kind);
    };
    if (file.size > FICHIER_MAX) return dire(motif({ error: "tropLourd" }));
    if (S.step === "form" && S_().formOf(S.sport) !== "distance") return dire(t("gpxDistance"));
    const draft = S, sequence = invalidateGpx();
    const requestOwner = owner(), epoch = window.titanAccountTransition?.epoch, client = window.titanClient;
    const current = () => !saving && S === draft && sequence === gpxSequence && owner() === requestOwner
      && epoch === window.titanAccountTransition?.epoch && client === window.titanClient && !window.titanAccountTransition?.active;
    dire(UI.texte("nouvelle.lecture"), "info");
    let r;
    try {
      const contenu = await contenuDe(file);
      await lecteur();
      if (!current()) return;
      r = await lireFichier(contenu);
    } catch {
      if (current()) dire(motif({ error: "illisible" }, file.name));
      return;
    }
    if (!current() || !r) return;
    if (!r.ok) return dire(motif(r, file.name));
    dire("", "info");
    const original = { file, owner: requestOwner, epoch, client };
    const toutes = [...(r.ensemble ? [r.ensemble] : []), ...r.parties].map((p) => (r.damaged || r.truncated ? { ...p, ...(r.damaged ? { abime: true } : {}), ...(r.truncated ? { coupe: true } : {}) } : p));
    if (r.truncated && (!(await garderCoupe(r)) || !current())) return;
    await tableDesLieux(toutes);
    if (!current()) return;
    if (S.step === "form") {
      const memes = toutes.filter((p) => p.sport === S.sport), possibles = memes.length ? memes : toutes.filter((p) => !p.sport || S_().formOf(p.sport) === "distance");
      if (!possibles.length) return dire(t("fichierAutreSport", { sport: S_().label(toutes[0].sport) }));
      const partie = possibles.length > 1 ? await choisirPartie(possibles) : possibles[0];
      if (partie && current()) applyGpx(partie, original);
      return;
    }
    const partie = toutes.length > 1 ? await choisirPartie(toutes) : toutes[0];
    if (!partie || !current()) return;
    // Sans sport écrit ni distance, rien ne permet de deviner : la personne le dit.
    const dit = partie.sport || partie.distanceKm > 0 ? { sport: N().sportDuFichier("", { logs: logsDuJournal(), partie }) } : await demanderSport(partie);
    if (!dit?.sport || !current() || !(await placeLibre()) || !current()) return;
    choose(dit.sport, dit.note ? { note: dit.note } : null);
    applyGpx(partie, original);
  }

  /** Ce que le fichier précédent avait écrit dans la saisie : cela seul peut être remplacé ou retiré. */
  function ecritParLeFichier() {
    if (S.duFichier) return S.duFichier;
    const g = S.gpx;
    return g ? { distance: String(g.distanceKm), elevation: g.ascent === null ? "" : String(g.ascent), ...(S.gpxDurationEdited ? {} : durationFields(g.movingMinutes)) } : {};
  }
  const TEMPS = ["durH", "durM", "durS"];
  const pareil = (a, b) => (num(a) !== null && num(b) !== null ? num(a) === num(b) : String(a ?? "") === String(b ?? ""));
  const tapee = (v, avant) => v !== undefined && v !== null && String(v) !== "" && !pareil(v, avant);

  /** Le fichier remplit ce qui est vide. Une valeur tapée reste, et la fiche du fichier le dit. */
  function applyGpx(r, original) {
    const avant = ecritParLeFichier(), neuf = {}, forme = S_().formOf(S.sport);
    let gardees = false;
    const poser = (objet, cle, valeur, nom = cle) => {
      if (tapee(objet[cle], avant[nom])) { if (valeur && !pareil(objet[cle], valeur)) gardees = true; return; }
      objet[cle] = valeur;
      if (valeur) neuf[nom] = valeur;
    };
    if (TEMPS.some((k) => tapee(S[k], avant[k]))) { if (r.movingMinutes > 0 && Math.abs((duration() || 0) - r.movingMinutes) >= 1) gardees = true; }
    else {
      const temps = durationFields(r.movingMinutes);
      Object.assign(S, temps);
      Object.assign(neuf, temps);
      S.gpxDurationEdited = false;
    }
    if (forme === "distance") {
      poser(S, "distance", r.distanceKm > 0 ? String(r.distanceKm) : "");
      poser(S, "elevation", r.ascent === null ? "" : String(r.ascent));
    } else if (forme === "swim") {
      poser(S, "meters", String(r.meters || Math.round(r.distanceKm * 1000) || ""));
      if (r.pool && (S.pool === bassinDe(S.sport) || S.pool === avant.pool)) { S.pool = r.pool; neuf.pool = r.pool; }
    } else if (["strength", "bodyweight"].includes(forme) && r.exercises?.length) {
      if (avant.exercises || !S.exercises.some((e) => (e.sets || []).some((s) => [s.weight, s.reps, s.seconds].some((v) => String(v ?? "") !== "")))) {
        S.exercises = r.exercises.map((e, i) => ({ ...e, ouvert: i === 0, sets: e.sets.map((s) => ({ ...s })) }));
        neuf.exercises = true;
      } else gardees = true;
    }
    const champs = window.TitanActivityFile.champs(S.sport, r);
    for (const nom of Object.keys(avant)) if (nom.startsWith("extras.") && !(nom.slice(7) in champs) && pareil(S.extras[nom.slice(7)], avant[nom])) delete S.extras[nom.slice(7)];
    for (const [id, valeur] of Object.entries(champs)) poser(S.extras, id, valeur, `extras.${id}`);
    if (r.start && (S.when === "now" || (avant.quand && avant.quand === `${S.date} ${S.time}`))) {
      const ms = Date.parse(r.start);
      dater(S, ms, fuseauDe(r));
      neuf.quand = `${S.date} ${S.time}`;
    }
    S.gpx = { ...r, exercises: undefined };
    S.garderTrace = false;
    S.duFichier = neuf;
    S.valeursGardees = gardees;
    direct = false;
    localGpxOriginal = { ...original, draft: S };
    render();
    persist();
    root.querySelector("[data-gpx-summary]")?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }
  function retirerGpx() {
    invalidateGpx();
    localGpxOriginal = null;
    // Ce que le fichier avait écrit part avec lui ; ce que la personne a tapé reste.
    const avant = ecritParLeFichier();
    for (const [nom, valeur] of Object.entries(avant)) {
      const id = nom.startsWith("extras.") ? nom.slice(7) : "";
      if (id) { if (pareil(S.extras[id], valeur)) delete S.extras[id]; }
      else if (nom === "exercises") S.exercises = [];
      else if (nom === "pool") S.pool = bassinDe(S.sport);
      else if (nom === "quand") { if (valeur === `${S.date} ${S.time}`) S.when = "now"; }
      else if (!TEMPS.includes(nom) && pareil(S[nom], valeur)) S[nom] = "";
    }
    if (!S.gpxDurationEdited) Object.assign(S, durationFields(null));
    if (!S.duFichier) S.when = "now";
    S.fuseau = null;
    S.gpx = null; S.duFichier = null; S.valeursGardees = false; S.garderTrace = false;
    render(); persist();
    root.querySelector('[data-k="distance"], [data-k="meters"], [data-k="durM"]')?.focus();
  }
  function detailsGpx() {
    const original = localGpxOriginal?.draft === S;
    const d = UI.feuille({
      titre: nomFichier(S.gpx), espace: "seance", large: true, contenu: `<div data-parcours>${window.TitanGpxView?.route(S.gpx) || ""}</div>${window.TitanGpxView?.render(S.gpx, {}) || ""}`,
      pied: `<div class="question">${original ? UI.bouton({ libelle: t("telecharger"), genre: "second", icone: "download", attrs: { "data-act": "download-gpx" } }) : ""}${UI.bouton({ libelle: t("retirerFichier"), genre: "danger", attrs: { "data-act": "clear-gpx" } })}</div>`,
    });
    d.classList.add("titan");
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-act], [data-gpx-color]") : null;
      if (!(b instanceof HTMLElement)) return;
      if (b.dataset.act === "download-gpx") downloadOriginalGpx();
      else if (b.dataset.act === "clear-gpx") { d.close(); retirerGpx(); }
      else if (b.dataset.gpxColor) window.TitanGpxView?.setMode(b.closest("[data-parcours]"), S.gpx, b.dataset.gpxColor);
    });
  }
  function durationFields(minutes) {
    if (!(minutes > 0)) return { durH: "", durM: "", durS: "" };
    const secs = Math.round(minutes * 60);
    return { durH: String(Math.floor(secs / 3600) || ""), durM: String(Math.floor((secs % 3600) / 60)), durS: String(secs % 60 || "") };
  }

  function downloadOriginalGpx() {
    const original = localGpxOriginal;
    if (!original || original.draft !== S || original.owner !== owner() || original.client !== window.titanClient
      || original.epoch !== window.titanAccountTransition?.epoch || window.titanAccountTransition?.active) return;
    let url;
    try {
      url = URL.createObjectURL(original.file);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = original.file.name || "titan-import.gpx";
      document.body.append(anchor);
      try { anchor.click(); } finally { anchor.remove(); }
      
    } catch {
      UI.message({ texte: t("telechargementNon") });
    } finally {
      if (url) setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  }
  /* ---------- Les feuilles de la saisie ---------- */
  const ouvrirFeuille = (titre, contenu, pied = "") => {
    const d = UI.feuille({ titre, contenu, pied, espace: "seance" });
    d.classList.add("titan");
    return d;
  };
  const valider = () => UI.bouton({ libelle: t("valider"), attrs: { "data-valider": true } });
  /** Une feuille ne touche que la séance qui l'a ouverte. */
  const memeSeance = () => { const avant = S, id = owner(); return () => S === avant && !saving && owner() === id && !window.titanAccountTransition?.active; };

  function feuilleQuand() {
    const meme = memeSeance(), f = fuseau(), v = { when: S.when, date: S.date, time: S.time || heure(new Date()), fuseau: f };
    const champs = () => `${v.when === "other" ? UI.champ({ id: "q-date", libelle: t("date"), type: "date", taille: "texte", valeur: v.date, attrs: { name: "date", max: F().dateKey(new Date()) } }) : ""}${v.when === "now" ? "" : UI.champ({ id: "q-heure", libelle: t("heure"), type: "time", taille: "texte", valeur: v.time, attrs: { name: "time" } })}`;
    // Une heure lue dans un fichier a un fuseau : il se voit et se change. Une heure écrite à la main est celle d'ici.
    const lieu = () => (v.fuseau && v.when === "other" ? UI.rangee({ titre: t("fuseau"), detail: Z().libelle(v.fuseau.zone, v.fuseau.ms), action: true, attrs: { "data-fuseau": true, "aria-haspopup": "dialog" } }) : "");
    const d = ouvrirFeuille(t("quand"), `<div class="mots">${UI.choix({ nom: t("quand"), actif: v.when, options: [{ id: "now", libelle: t("maintenant") }, { id: "yesterday", libelle: t("hier") }, { id: "other", libelle: t("autreJour") }] })}</div><div class="quand-champs">${champs()}</div><div class="quand-lieu">${lieu()}</div><p class="t-secondaire erreur-saisie" role="alert" data-erreur></p>`, valider());
    const redessiner = () => { d.querySelector(".quand-champs").innerHTML = champs(); d.querySelector(".quand-lieu").innerHTML = lieu(); d.querySelector("[data-erreur]").textContent = ""; };
    d.addEventListener("titan:choix", (e) => { v.when = /** @type {CustomEvent} */ (e).detail.choix; redessiner(); });
    d.addEventListener("input", (e) => { const c = e.target; if (c instanceof HTMLInputElement && c.name in v) v[c.name] = c.value; });
    d.addEventListener("click", async (e) => {
      if (!(e.target instanceof Element)) return;
      if (e.target.closest("[data-fuseau]")) {
        const ici = Z().appareil(), zones = [...new Set([v.fuseau.zone, ici, ...Z().LIEUX.map(([z]) => z)])];
        const zone = await UI.choisir({ titre: t("fuseau"), actif: v.fuseau.zone, espace: "seance", options: zones.map((z) => ({ id: z, libelle: Z().libelle(z, v.fuseau.ms) })) });
        if (!zone || zone === v.fuseau.zone || !meme()) return;
        // Le même instant, à l'heure de là-bas ; une date ou une heure tapée se relit de la même façon.
        const h = Z().horloge(v.fuseau.ms, v.fuseau.zone), touche = h.date !== v.date || h.heure !== v.time, ms = touche ? Z().instant(v.date, v.time, v.fuseau.zone) : v.fuseau.ms;
        dater(v, ms ?? v.fuseau.ms, { zone, source: "chosen" });
        redessiner();
        d.querySelector("[data-fuseau]")?.focus();
        return;
      }
      if (!e.target.closest("[data-valider]") || !meme()) return;
      const avant = { when: S.when, date: S.date, time: S.time, fuseau: S.fuseau };
      Object.assign(S, v, { fuseau: v.when === "other" ? v.fuseau : null });
      const at = performedAt(), message = !at || (S.when === "other" && !S.date) ? t("erreurs.date") : S.when !== "now" && at.getTime() > Date.now() + 60000 ? t("erreurs.futur") : "";
      if (message) { Object.assign(S, avant); d.querySelector("[data-erreur]").textContent = UI.insecables(message); d.querySelector(".quand-champs input")?.focus(); return; }
      d.close(); render(); persist();
    });
  }

  function feuilleLieu() {
    const meme = memeSeance(), c = S.climbing;
    const corps = () => `${V.groupe(t("discipline"), V.choisir("discipline", ["Bloc", "Voie"], c.discipline))}${V.groupe(t("ou"), V.choisir("location", ["Salle", "Extérieur"], c.location))}
      ${GRADE_SYSTEMS[c.discipline].length > 1 ? V.groupe(t("systeme"), V.choisir("system", GRADE_SYSTEMS[c.discipline], c.system, (x) => x.replace(/ (bloc|voie)$/, ""))) : ""}${c.discipline === "Voie" ? V.groupe(t("assurage"), V.choisir("belay", ["Tête", "Moulinette", "Auto-assurage"], c.belay)) : ""}`;
    const d = ouvrirFeuille(t("lieu"), `<div class="reglages-seance">${corps()}</div>`);
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-pick]") : null;
      if (!(b instanceof HTMLElement) || !meme()) return;
      const { pick, v } = b.dataset, systeme = c.system;
      c[pick] = pick === "belay" && c.belay === v ? "" : v;
      if (pick === "discipline") c.system = v === "Voie" ? "Français voie" : "Fontainebleau bloc";
      // Une cotation n'existe que dans son système : les compteurs repartent avec le nouveau.
      if (c.system !== systeme) { const libres = V.sansCotation({ ...c, system: systeme }, S.cotes); S.cotes = {}; Object.assign(c, { successes: libres ? String(libres) : "", best: "" }); }
      d.querySelector(".reglages-seance").innerHTML = corps();
      d.querySelector(`[data-pick="${pick}"][data-v="${CSS.escape(v)}"]`)?.focus();
      render(); persist();
    });
  }
  function compter(cote, pas) {
    const { cotes, successes, best } = V.compterCotation(S.climbing, S.cotes, cote, pas);
    S.cotes = cotes;
    Object.assign(S.climbing, { successes, best });
    // Une réussite ajoutée à la main est aussi un essai : la séance en direct en avait compté moins.
    if (num(S.climbing.attempts) !== null && num(successes) > num(S.climbing.attempts)) S.climbing.attempts = successes;
  }
  function feuilleCotation() {
    const meme = memeSeance(), la = cotations().map((c) => c.cote);
    const d = ouvrirFeuille(t("autreCotation"), `<div class="puces">${V.echelle(S.climbing.system).filter((c) => !la.includes(c)).map((c) => UI.filtre({ libelle: c, attrs: { "data-cotation": c } })).join("")}</div>`);
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-cotation]") : null;
      if (!(b instanceof HTMLElement) || !meme()) return;
      compter(b.dataset.cotation, 1); d.close(); render(); persist();
    });
  }

  function feuilleMesures() {
    const meme = memeSeance(), ref = reference(), { ouvertes } = V.repartir(V.optionnelles(S.sport, S, ref), S.ouverts);
    const liste = V.optionnelles(S.sport, S, ref).filter((o) => !ouvertes.some((x) => x.id === o.id));
    const d = ouvrirFeuille(t("autreTitre"), liste.map((o) => UI.rangee({ titre: o.label, action: true, chevron: false, attrs: { "data-ajouter": o.id } })).join("") + (modele().autreSport ? UI.rangee({ titre: UI.texte("modeles.ajouterSport"), action: true, chevron: false, attrs: { "data-autre-sport": true } }) : ""));
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-ajouter]") : null;
      if (e.target instanceof Element && e.target.closest("[data-autre-sport]") && meme()) { d.close(); return ajouterSport(); }
      if (b instanceof HTMLElement && meme()) { d.close(); ajouter(b.dataset.ajouter); }
    });
  }
  async function ajouter(id) {
    // R7 : une donnée de santé demande un accord, avant la première valeur.
    const la = memeSeance();
    if (id === V.SANTE) {
      id = await V.ouvrirSante(() => V.optionnelles(S.sport, S, reference()));
      if (!la()) return;
      if (!id) return render(); // avant 15 ans, l'entrée s'en va
    } else if (window.TitanAccords.CHAMPS_SANTE.includes(id) && (!(await window.TitanAccordsCompte.demanderSante()) || !la())) return;
    S.ouverts = [...new Set([...(S.ouverts || []), id])];
    render();
    const boite = zone.querySelector(`[data-mesure="${CSS.escape(id)}"]`);
    boite?.querySelector("input, textarea, button")?.focus({ preventScroll: true });
    boite?.scrollIntoView({ block: "nearest" });
  }

  /* ---------- Les exercices et le repos ---------- */
  function historyExercises() {
    const names = new Map();
    for (const l of window.state?.history || []) for (const e of l.details?.exercises || []) if (e.name) names.set(e.name, (names.get(e.name) || 0) + 1);
    return [...names.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([n]) => n);
  }
  const corporel = (partie = null) => S_().formOf(partie === null ? S.sport : S.parties[partie].sport) === "bodyweight";
  const serieVide = () => ({ weight: "", reps: "", rir: "", seconds: "" });
  /** partie : l'exercice va dans cette partie d'une séance combinée. */
  function feuilleExercice(partie = null) {
    const meme = memeSeance(), noms = [...new Set([...historyExercises(), ...(corporel(partie) ? COMMON_MOVES : COMMON_EXERCISES)])];
    const poser = ({ name, ex = "", kind = "" }) => {
      const avant = precedentsDe(name), genre = kind || avant?.kind || (corporel(partie) ? "bodyweight" : "weighted"), charge = genre === "weighted" && !corporel(partie);
      S.exercises.forEach((e) => { e.ouvert = false; });
      S.exercises.push({ name, ...(ex ? { ex } : {}), ...(partie === null ? {} : { partie }), variant: avant?.variant || "", kind: genre, ouvert: true, sets: Array.from({ length: avant ? seriesDe(avant).length : 3 }, serieVide) });
      render(); persist();
      zone.querySelector(`[data-ex="${S.exercises.length - 1}"] [data-serie="${charge ? "charge" : "repetitions"}"]`)?.focus();
    };
    if (structuree()) return window.TitanChoixExercice.ouvrir({ corporel: corporel(partie), noms: historyExercises(), choisir: (x) => { if (meme()) poser(x); } });
    const liste = (q) => {
      const cherche = S_().norm(q.trim()), vus = noms.filter((n) => S_().norm(n).includes(cherche));
      const neuf = q.trim() && !noms.some((n) => S_().norm(n) === cherche);
      return `<ul>${[...(neuf ? [UI.rangee({ visuel: `<span class="sp">${UI.icone("plus")}</span>`, titre: t("creerExercice", { nom: q.trim() }), action: true, chevron: false, attrs: { "data-exercice": q.trim() } })] : []), ...vus.map((n) => UI.rangee({ titre: n, action: true, chevron: false, attrs: { "data-exercice": n } }))].map((r) => `<li>${r}</li>`).join("")}</ul>`;
    };
    const d = ouvrirFeuille(t(corporel() ? "ajouterMouvement" : "ajouterExercice"), `<div class="recherche">${UI.icone("search")}<input type="search" data-recherche maxlength="80" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="${esc(t("chercherExercice"))}" aria-label="${esc(t("chercherExercice"))}"></div><div class="sports" data-resultats>${liste("")}</div>`);
    d.classList.add("pleine");
    const champ = d.querySelector("[data-recherche]");
    champ.focus();
    const prendre = (nom) => {
      if (!meme() || !nom) return;
      d.close();
      poser({ name: nom });
    };
    champ.addEventListener("input", () => { d.querySelector("[data-resultats]").innerHTML = liste(champ.value); });
    champ.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); prendre(champ.value.trim() ? d.querySelector("[data-exercice]")?.dataset.exercice : ""); } });
    d.addEventListener("click", (e) => { const b = e.target instanceof Element ? e.target.closest("[data-exercice]") : null; if (b instanceof HTMLElement) prendre(b.dataset.exercice); });
  }
  const precedentsDe = (nom) => { for (const l of parDate(window.state?.history)) { const e = (l.details?.exercises || []).find((x) => x.name === nom); if (e) return e; } return null; };

  function feuilleOptions(i) {
    const e = S.exercises[i], meme = memeSeance(), auPoids = corporel(S.parties ? e?.partie || 0 : null);
    if (!e) return;
    const corps = () => `${UI.champ({ id: "o-nom", libelle: t("nom"), taille: "texte", clavier: "text", valeur: e.name, attrs: { "data-o": "name", maxlength: 80 } })}${UI.champ({ id: "o-variante", libelle: t("variante"), taille: "texte", clavier: "text", valeur: e.variant, attrs: { "data-o": "variant", maxlength: 80 } })}
      ${auPoids ? V.groupe(t("genre"), ["bodyweight", "hold"].map((k) => UI.filtre({ libelle: t(k === "hold" ? "genres.maintien" : "genres.repetitions"), actif: (e.kind === "hold") === (k === "hold"), attrs: { "data-genre": k } })).join("")) : ""}
      ${V.groupe(t("reposEntre"), [...new Set([...REPOS_CHOIX, ...(e.repos > 0 ? [e.repos] : [])])].sort((a, b) => a - b).map((s) => UI.filtre({ libelle: minutes(s), actif: (e.repos ?? REPOS) === s, attrs: { "data-repos-choix": s } })).join(""))}
      <ul class="series-options">${e.sets.map((s, j) => `<li>${e.kind === "hold" ? `<span class="t-ligne">${ecrire(`${UI.texte("serie.numero")} ${j + 1}`)}</span>` : UI.champ({ id: `o-rir-${j}`, libelle: t("reserve", { n: j + 1 }), taille: "texte", clavier: "numeric", valeur: s.rir ?? "", attrs: { "data-rir": j, maxlength: 2 } })}${e.sets.length > 1 ? UI.boutonIcone({ icone: "minus", nom: t("retirerSerie", { n: j + 1 }), attrs: { "data-retirer-serie": j } }) : ""}</li>`).join("")}</ul>
      ${e.kind === "hold" ? "" : `<p class="t-secondaire">${ecrire(t("reserveAide"))}</p>`}
      ${structuree() && String(e.name || "").trim() ? UI.bouton({ libelle: UI.texte("modeles.remplacer"), genre: "second", attrs: { "data-remplacer": true, "aria-haspopup": "dialog" } }) : ""}${UI.bouton({ libelle: t("retirerExercice"), genre: "danger", attrs: { "data-retirer-exercice": true } })}`;
    const d = ouvrirFeuille(e.name || t("exercice"), `<div class="reglages-seance">${corps()}</div>`);
    const refaire = (cible) => { d.querySelector(".reglages-seance").innerHTML = corps(); d.querySelector(cible)?.focus(); render(); persist(); };
    d.addEventListener("input", (ev) => {
      const c = ev.target;
      if (!(c instanceof HTMLInputElement) || !meme()) return;
      if (c.dataset.o) e[c.dataset.o] = c.value;
      else if (c.dataset.rir) e.sets[Number(c.dataset.rir)].rir = c.value;
      persist();
    });
    d.addEventListener("click", (ev) => {
      const b = ev.target instanceof Element ? ev.target.closest("button") : null;
      if (!b || !meme()) return;
      if (b.dataset.genre) { e.kind = b.dataset.genre; refaire(`[data-genre="${e.kind}"]`); }
      else if (b.dataset.reposChoix) { e.repos = Number(b.dataset.reposChoix); refaire(`[data-repos-choix="${e.repos}"]`); }
      else if (b.dataset.retirerSerie) { e.sets.splice(Number(b.dataset.retirerSerie), 1); refaire("[data-retirer-serie], [data-retirer-exercice]"); }
      else if (b.dataset.remplacer !== undefined) { d.close(); remplacerExercice(i); }
      else if (b.dataset.retirerExercice) {
        d.close();
        S.exercises.splice(i, 1);
        render(); persist();
        UI.message({ texte: t("exerciceRetire"), action: { libelle: UI.texte("commun.annuler"), faire: () => { if (meme()) { S.exercises.splice(i, 0, e); render(); persist(); } } } });
      }
    });
    d.addEventListener("close", () => { if (meme()) render(); });
  }

  function ouvrirExercice(i) {
    S.exercises.forEach((e, j) => { e.ouvert = j === i; });
    render(); persist();
    const h = zone.querySelector(`[data-ex="${i}"]`);
    h?.scrollIntoView({ block: "nearest" });
    h?.querySelector("input")?.focus({ preventScroll: true });
  }
  const remplie = (e, s) => (e.kind === "hold" ? num(s.seconds) : num(s.reps)) > 0;
  function recopier(i, j) {
    const e = S.exercises[i], s = e.sets[j], p = s.prevu, avant = p ? { weight: p.kg ?? "", reps: p.reps ?? "", seconds: p.s ?? "" } : precedents()[String(e.name || "").trim()]?.[j] || (j > 0 && remplie(e, e.sets[j - 1]) ? e.sets[j - 1] : null);
    if (!avant) return false;
    if (!String(s.weight ?? "").trim()) s.weight = V.virgule(avant.weight);
    if (e.kind === "hold") s.seconds = String(avant.seconds ?? ""); else s.reps = String(avant.reps ?? "");
    return remplie(e, s);
  }
  /** Cocher une série vide recopie la dernière fois, puis lance le repos ; décocher n'efface rien. */
  function cocher(i, j) {
    const e = S.exercises[i], s = e.sets[j];
    if (s.faite) { s.faite = false; S.repos = null; }
    else {
      if (!remplie(e, s) && !recopier(i, j)) return zone.querySelector(`[data-i="${i}"][data-j="${j}"] [data-serie="repetitions"]`)?.focus();
      s.faite = true;
      const repos = e.repos ?? REPOS;
      S.repos = repos > 0 ? { fin: Date.now() + repos * 1000 } : null;
    }
    render(); persist();
  }
  const minutes = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const resteRepos = () => (S?.repos ? Math.ceil((S.repos.fin - Date.now()) / 1000) : 0);
  function reposHtml() {
    const reste = resteRepos();
    if (reste <= 0) return "";
    return `<div class="repos"><span class="t-secondaire">${ecrire(t("repos"))}<b class="t-chiffre-rangee" role="timer">${ecrire(minutes(reste))}</b></span>${UI.bouton({ libelle: "−15 s", genre: "second", petit: true, attrs: { "data-repos-pas": -15, "aria-label": t("reposMoins") } })}${UI.bouton({ libelle: "+15 s", genre: "second", petit: true, attrs: { "data-repos-pas": 15, "aria-label": t("reposPlus") } })}</div>`;
  }
  function tick() {
    if (!S?.repos || S.step !== "form") return;
    const reste = resteRepos(), boite = zone?.querySelector("[data-repos]");
    if (reste > 0) { const dit = boite?.querySelector("[role=timer]"); if (dit) dit.textContent = minutes(reste); return; }
    const fini = reste > -5;
    S.repos = null;
    if (boite) boite.innerHTML = "";
    if (fini) { status(t("reposFini")); try { navigator.vibrate?.([200, 100, 200]); } catch { /* vibration refusée */ } }
  }

  /* ---------- Les routines ---------- */
  const routines = () => window.state?.user?.gymRoutines || [];
  const depuisRoutine = (r) => r.exercises.map((e, i) => ({ name: e.name, variant: e.variant || "", kind: e.kind || "weighted", ouvert: i === 0, sets: (e.setRows?.length ? e.setRows : Array.from({ length: e.sets || 3 }, () => ({ weight: e.weight, reps: e.reps }))).map((s) => ({ weight: s.weight ?? "", reps: s.reps ?? "", rir: "", seconds: s.seconds ?? "" })) }));
  function feuilleRoutines() {
    const meme = memeSeance();
    const d = ouvrirFeuille(t("routines"), routines().map((r) => UI.rangee({ titre: r.label, detail: UI.texte("nouvelle.exercices", { n: r.exercises.length }), action: true, attrs: { "data-r": r.id } })).join(""));
    d.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-r]") : null, r = b instanceof HTMLElement ? routines().find((x) => String(x.id) === b.dataset.r) : null;
      if (!r || !meme()) return;
      S.exercises = depuisRoutine(r);
      S.routine = r.label;
      d.close(); render(); persist();
    });
  }
  function garderRoutine() {
    const meme = memeSeance();
    const limite = window.titanIsElite?.() ? 20 : 5;
    const d = ouvrirFeuille(t("garderRoutine"), `<form data-garder novalidate>${UI.champ({ id: "routine-name", libelle: t("routineNom"), taille: "texte", clavier: "text", valeur: S.routine || "", attrs: { maxlength: 60, enterkeyhint: "done" } })}<p class="t-secondaire erreur-saisie" role="alert" data-erreur></p>${UI.bouton({ libelle: t("routineGarder"), envoi: true })}</form>`);
    const champ = d.querySelector("#routine-name");
    champ.focus();
    champ.addEventListener("input", () => { d.querySelector("[data-erreur]").textContent = ""; });
    d.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!meme()) return;
      const nom = champ.value.trim(), siennes = routines(), la = siennes.find((r) => r.label.toLocaleLowerCase("fr") === nom.toLocaleLowerCase("fr"));
      const exercises = exercisesPayload().map((x) => ({ name: x.name, variant: x.variant, kind: x.kind, setRows: x.setRows }));
      const erreur = !nom ? t("routineSansNom") : !la && siennes.length >= limite ? t("routinePleine", { n: limite }) : !exercises.length ? t("routineVide") : "";
      if (erreur) { d.querySelector("[data-erreur]").textContent = UI.insecables(erreur); champ.focus(); return; }
      window.state.user.gymRoutines = [{ id: la?.id || crypto.randomUUID(), label: nom, exercises }, ...siennes.filter((r) => r !== la)];
      window.saveState?.();
      S.routine = nom;
      d.close();
      UI.message({ texte: t("routineGardee") });
    });
  }

  /* ---------- La séance structurée (N2) ---------- */
  /** Un exercice remplacé : pour aujourd'hui, ou aussi dans le modèle d'où vient la séance. */
  function remplacerExercice(i) {
    const e = S.exercises[i], meme = memeSeance(), avant = e.remplace || e.name;
    window.TitanChoixExercice.ouvrir({ titre: UI.texte("modeles.remplacerTitre", { nom: e.name }), corporel: corporel(S.parties ? e.partie || 0 : null), noms: historyExercises().filter((n) => n !== e.name), choisir: async (x) => {
      const B = window.TitanBibliotheque, St = window.TitanStructure, m = S?.origine ? B.modele(S.origine) : null, dedans = m?.structure.parts.some((p) => (p.blocks || []).some((b) => St.cle(b.name) === St.cle(avant)));
      const suite = dedans ? await UI.choisir({ titre: UI.texte("modeles.remplacerQuand"), espace: "seance", options: [{ id: "jour", libelle: UI.texte("modeles.aujourdhui") }, { id: "suite", libelle: UI.texte("modeles.suite") }] }) : "jour";
      if (!suite || !meme()) return;
      S.exercises = SS().remplacer(S.exercises, i, x);
      render(); persist();
      const change = suite === "suite" && !B.changer({ do: "template", id: m.id, title: m.title, structure: window.TitanModeles.remplacer(m.structure, avant, x) });
      UI.message({ texte: UI.texte(change ? "modeles.modeleChange" : "modeles.remplace") });
      zone.querySelector(`[data-ex="${S.exercises.findIndex((y) => y.ouvert)}"] input`)?.focus({ preventScroll: true });
    } });
  }
  /** La séance porte le sport de sa première partie : l'adresse le suit, pour que le retour et la mise à jour de la page la retrouvent. */
  function suivreParties(cible = "") {
    address(() => history.replaceState(history.state, "", adresseDe(S.sport)));
    render(); persist();
    const h = cible && zone.querySelector(cible);
    if (h instanceof HTMLElement) { h.focus({ preventScroll: true }); h.scrollIntoView({ block: "nearest" }); }
  }
  function ajouterSport() {
    const meme = memeSeance();
    N().tous({ choisir: (sport) => { if (!meme()) return; ouvrirAPlusieurs(() => { SS().ajouterSport(S, sport); direct = false; suivreParties(`#partie-${S.parties.length - 1}`); }); } });
  }
  /** Ce que la séance à plusieurs sports ne garde pas se dit, et se remet d'un toucher. */
  function ouvrirAPlusieurs(faire) {
    const quoi = S.parties ? "" : SS().oublie(S), avant = quoi && structuredClone({ ...S, live: undefined, gpx: null }), meme = memeSeance();
    faire();
    if (quoi) UI.message({ texte: UI.texte(`modeles.oubli.${quoi}`), action: { libelle: UI.texte("commun.annuler"), faire: () => { if (!meme()) return; Object.assign(S, avant, { gpx: S.gpx }); suivreParties("[data-form-title]"); } } });
  }
  function retirerPartie(k) {
    const avant = structuredClone({ ...S, live: undefined, gpx: null }), nom = S.parties[k].sport, meme = memeSeance();
    SS().retirerPartie(S, k);
    suivreParties("[data-form-title]");
    UI.message({ texte: UI.texte("modeles.sportRetire"), action: { libelle: UI.texte("commun.annuler"), faire: () => { if (!meme()) return; Object.assign(S, avant, { gpx: S.gpx }); suivreParties(`#partie-${k}`); } } });
    return nom;
  }
  /** Ce qui était prévu passe dans les cases, d'un toucher. */
  function commePrevu(k) {
    const cible = k === null ? S : S.parties[k], plan = k === null ? S.prevu : cible.plan;
    for (const [nom, v] of Object.entries(SS().enChamps(plan))) if (v) cible[nom] = v;
    render(); persist();
    root.querySelector(`[data-rappel="${k ?? ""}"]`)?.focus({ preventScroll: true });
  }
  /** L'adresse « ?vue=modeles », qu'un lien d'une autre page donne : la liste s'ouvre une fois, même si la réponse du serveur arrive après. */
  function ouvrirVueModeles() {
    if (S?.step !== "pick" || new URLSearchParams(location.search).get("vue") !== "modeles" || !N().structuree()) return false;
    address(() => history.replaceState(null, "", "/training"));
    render(); mesModeles();
    return true;
  }
  const mesModeles = () => void outils().then((ok) => { if (ok && S && !saving) window.TitanMesModeles.ouvrir({ commencer: (id) => ouvrirModele(id) }); });
  function garderModele() {
    const structure = SS().enModele(S), meme = memeSeance();
    window.TitanMesModeles.garder({ structure, titre: S.routine || "", id: S.origine || "", fini: ({ id, titre }) => { if (!meme()) return; S.origine = id; S.routine = titre; render(); persist(); } });
  }
  async function ouvrirModele(id, options = {}) {
    if (!(await outils())) return;
    const m = window.TitanBibliotheque.modele(id), ouverte = m && SS().depuis(m.structure, { origine: m.id, titre: m.title });
    if (!ouverte) { if (S?.step === "pick") render(); return; }
    if (await placeLibre(options)) choose(ouverte.sport, ouverte, options);
  }
  /** La séance prévue au Planning : son modèle s'il en a un, sinon ses cibles. */
  async function ouvrirPrevue(prevue, options = {}) {
    if (!(await outils())) return;
    const m = window.TitanModeles.duPlan(window.TitanBibliotheque.etat(), prevue);
    if (m) return ouvrirModele(m.id, options);
    const forme = S_().formOf(prevue.sport), plan = { ...(prevue.minutes ? { min: prevue.minutes } : {}), ...(prevue.km && forme === "distance" ? { km: prevue.km } : prevue.km && forme === "swim" ? { m: Math.round(prevue.km * 1000) } : {}) };
    if (await placeLibre(options)) choose(prevue.sport, { prevu: Object.keys(plan).length ? plan : null }, options);
  }

  /** La même séance que des relations (F18, js/app/meme-seance.js) : sa forme pour cibles, dans le sport choisi, et le lien qui la fera compter. */
  async function ouvrirEnsemble({ id, dit, structure }, options = {}) {
    if (!(await outils())) return;
    const ouverte = SS().depuis(structure);
    if (ouverte && await placeLibre(options)) choose(ouverte.sport, { ...ouverte, ensemble: String(id), ensembleDit: String(dit || "") }, options);
  }

  /* ---------- Passer d'un écran à l'autre ---------- */
  // A sheet may still be closing when the page changes its own history: js/ui/retour.js removes the entry of the sheet first (PLT-01).
  const stepBack = () => UI.reculer();
  const address = (change) => UI.surLaPage(change);
  const adresseDe = (sport) => `/training?sport=${encodeURIComponent(sport)}`;

  /** Le segment ouvert est celui de la dernière séance de ce sport ; « Déjà faite » la première fois. */
  const modeKey = () => `titan_seance_mode_v1:${owner()}`;
  const modes = () => { try { return JSON.parse(localStorage.getItem(modeKey()) || "{}") || {}; } catch { return {}; } };
  function retenirMode(sport, mode) {
    try { localStorage.setItem(modeKey(), JSON.stringify({ ...modes(), [sport]: mode })); } catch { /* sans place, « Déjà faite » s'ouvre */ }
  }
  function etaitEnDirect(sport) {
    // Le drapeau se vérifie au dessin : la réponse du serveur peut arriver après l'ouverture de la page.
    const l = parDate(window.state?.history).find((x) => x.sport === sport);
    return modes()[sport] ? modes()[sport] === "direct" : Boolean(l?.details?.live || l?.details?.gps);
  }

  /** Personne n'écrit, et aucun message n'attend d'être lu : un fichier refusé se dit dans le formulaire, qui reste alors en place. */
  const auRepos = () => !zone.querySelector("input:focus, textarea:focus") && !document.getElementById("seance-status")?.textContent;
  /** Le journal vient d'arriver. Rien ne bouge si quelqu'un a commencé à écrire ou a choisi un segment. */
  function relireMode() {
    if (!aRelire || !window.titanCloudHistoryLoadedAt) return;
    const sport = aRelire;
    aRelire = "";
    if (S?.step === "form" && S.sport === sport && !saving && !commencee && vide() && auRepos()) direct = etaitEnDirect(sport);
  }

  /* Le choix du sport puis la saisie font une étape de l'historique : le retour revient au choix. step false : la page s'est ouverte
     directement sur la saisie, seule l'adresse est corrigée. */
  function choose(sport, prefill, { step = true, enDirect = false, relire = false } = {}) {
    if (!window.SPORTS_CONFIG?.[sport]) return;
    invalidateGpx();
    localGpxOriginal = null;
    resumed = null;
    direct = enDirect;
    aRelire = relire && !window.titanCloudHistoryLoadedAt ? sport : "";
    commencee = false;
    const { compteurs, ...reste } = prefill || {};
    S = { ...fresh(sport), ...reste };
    if (S_().formOf(sport) === "climbing") {
      S.climbing.system = S.climbing.discipline === "Voie" ? "Français voie" : S.climbing.system || "Fontainebleau bloc";
      if (compteurs) Object.assign(S.climbing, compteurs);
    }
    if (S.exercises.length && !S.exercises.some((e) => e.ouvert)) S.exercises[0].ouvert = true;
    address(() => {
      if (step && history.state?.seance !== "form") history.pushState({ seance: "form" }, "", adresseDe(sport));
      else history.replaceState(history.state?.seance === "form" ? history.state : null, "", adresseDe(sport));
    });
    ouvrirEcran();
    persist();
  }
  function ouvrirEcran() {
    const hadFocus = root.contains(document.activeElement);
    render();
    window.scrollTo({ top: 0 });
    // La tuile ou la rangée choisie a disparu avec la liste : le clavier reprend au titre, pas en haut de la page.
    if (hadFocus && document.activeElement === document.body) root.querySelector("[data-form-title], h1")?.focus({ preventScroll: true });
  }
  function reprendre(draft, { step = true } = {}) {
    // Un brouillon structuré attend ses outils ; sans réseau pour les charger, il reste gardé tel quel.
    if (porteStructure(draft) && !SS()) { const id = owner(); return void outils().then((ok) => { if (ok && S && owner() === id && !saving) reprendre(draft, { step }); else if (S && owner() === id) render(); }); }
    invalidateGpx();
    direct = false;
    S = { ...fresh(draft.sport), ...draft, step: "form" };
    if (S.gpx && S.garderTrace) {
      const cle = `${draftKey()}:trace`;
      try { S.gpx.trace = JSON.parse(localStorage.getItem(cle)); } catch { /* illisible : plus rien à garder */ }
      if (S.gpx.trace) { rangee = { cle, doc: S.gpx.trace }; preparerTraces(); }
      else S.garderTrace = false;
    }
    resumed = { at: Number(draft.updatedAt) || Date.now() };
    address(() => {
      if (step && history.state?.seance !== "form") history.pushState({ seance: "form" }, "", adresseDe(draft.sport));
      else history.replaceState(history.state?.seance === "form" ? history.state : null, "", adresseDe(draft.sport));
    });
    ouvrirEcran();
  }
  /** Une séance commencée n'est jamais remplacée sans le dire. La réponse : faut-il ouvrir la nouvelle ? */
  async function placeLibre({ step = true } = {}) {
    const draft = window.TitanData.sessionDraft();
    if (!draft) return true;
    const id = owner();
    const r = await UI.demander({ titre: t("brouillon.titre"), phrase: t("brouillon.phrase", { sport: S_().label(draft.sport).toLowerCase() }), oui: t("brouillon.reprendre"), non: t("brouillon.remplacer"), espace: "seance" });
    if (r === null || owner() !== id || !S) return false;
    if (r) { reprendre(draft, { step }); return false; }
    clearDraft();
    return true;
  }
  async function ouvrirSport(sport, options = {}) {
    const draft = window.TitanData.sessionDraft();
    if (draft?.sport === sport) return reprendre(draft, options);
    if (await placeLibre(options)) choose(sport, options.note ? { note: options.note } : null, { ...options, enDirect: etaitEnDirect(sport), relire: true });
  }
  /** « Refaire » reprend les mesures, à la date d'aujourd'hui. Ce qui se juge (l'effort, la réserve, la douleur et les autres
      auto-évaluations de js/core/sport-contracts.js) est du jour : cela se redit. « Corriger » garde tout. */
  function aRefaire(l) {
    const p = { ...prefillFromLog(l), rpe: null };
    p.exercises?.forEach((e) => e.sets.forEach((s) => { s.rir = ""; }));
    if (p.extras) p.extras = Object.fromEntries(Object.entries(p.extras).filter(([k]) => !window.TitanSportContracts.SELF_RATED.has(k)));
    return p;
  }
  async function refaire(cle, options = {}) {
    const l = typeof cle === "string" ? (window.state?.history || []).find((x) => [x.client_event_id, x.id, X_id(x)].map(String).includes(cle)) : cle;
    if (!l) return;
    const pareille = await avecStructure(l, { ...aRefaire(l) });
    if (await placeLibre(options)) choose(pareille.sport || l.sport, pareille, options);
  }
  /** Une séance structurée se rouvre par sa structure : des cibles à refaire, ou ce qui était fait quand on la corrige. */
  async function avecStructure(l, saisie, { remplir = false } = {}) {
    if (!l.details?.structure || !(N().structuree() || remplir) || !(await outils())) return saisie;
    const St = window.TitanStructure, lue = St.lire(l), ouverte = SS().depuis(remplir ? lue : St.enModele(lue), { remplir });
    if (!ouverte) return saisie;
    const propres = { distance: "", meters: "", durH: "", durM: "", durS: "" };
    return { ...saisie, ...(remplir && !ouverte.parties ? {} : propres), ...(ouverte.parties ? { extras: saisie.extras?.avg_hr && remplir ? { avg_hr: saisie.extras.avg_hr } : {} } : {}), ...ouverte };
  }
  async function ouvrirRoutine(id, options = {}) {
    const r = routines().find((x) => String(x.id) === String(id));
    if (r && (await placeLibre(options))) choose(window.SPORTS_CONFIG?.muscu_gym ? "muscu_gym" : "muscu_builder", { exercises: depuisRoutine(r), routine: r.label }, options);
  }
  /** « Changer » : la date, la durée, le ressenti et la note restent ; la distance et le fichier aussi, d'un sport de distance à l'autre. */
  function changer() {
    const meme = memeSeance();
    N().tous({ autre: true, choisir: (sport, mot) => {
      if (!meme() || sport === S.sport) return;
      const avant = S, repris = resumed, forme = S_().formOf(avant.sport), autre = S_().formOf(sport);
      const garder = ["when", "date", "time", "fuseau", "durH", "durM", "durS", "rpe", "note", "replaces", "gpxDurationEdited"];
      if (avant.pool !== bassinDe(avant.sport)) garder.push("pool"); // un bassin choisi, pas celui coché d'avance
      if (avant.ensemble) garder.push("ensemble", "ensembleDit", "prevu", "efforts"); // la même séance garde sa forme d'un sport à l'autre
      if (forme === autre) garder.push("distance", "meters", "value", "exercises", "climbing", "cotes", "elevation");
      if ((forme === "distance") === (autre === "distance")) garder.push("gpx", "duFichier", "valeursGardees", "garderTrace");
      const original = localGpxOriginal;
      const reste = Object.fromEntries(garder.filter((k) => avant[k] !== undefined).map((k) => [k, avant[k]]));
      // Une mesure que les deux sports ont en commun reste aussi.
      const communes = new Set(V.duContrat(sport, avant.extras).map((f) => f.id));
      reste.extras = Object.fromEntries(Object.entries(avant.extras || {}).filter(([k]) => communes.has(k)));
      reste.ouverts = (avant.ouverts || []).filter((id) => id === "note" || communes.has(id));
      if (mot && !reste.note) reste.note = mot;
      choose(sport, reste, { step: false, enDirect: direct });
      if (original?.draft === avant && S.gpx) localGpxOriginal = { ...original, draft: S };
      persist();
      const perdu = P().draftHasContent({ ...avant, ...Object.fromEntries(garder.map((k) => [k, undefined])), extras: Object.fromEntries(Object.entries(avant.extras || {}).filter(([k]) => !communes.has(k))) });
      const la = memeSeance();
      if (perdu) UI.message({ texte: t("change"), action: { libelle: UI.texte("commun.annuler"), faire: () => { if (!la()) return; S = avant; resumed = repris; localGpxOriginal = original; address(() => history.replaceState(history.state, "", adresseDe(avant.sport))); render(); persist(); } } });
    } });
  }
  /** Le retour garde ce qui est tapé : le choix du sport montre « Séance à terminer ». */
  function quitterSaisie() {
    persist();
    resumed = null;
    localGpxOriginal = null;
    if (history.state?.seance === "form") return stepBack();
    S = fresh();
    direct = false;
    address(() => history.replaceState(null, "", "/training"));
    ouvrirEcran();
  }

  /* Le retour et « avancer » du navigateur. Rien ne bouge pendant un enregistrement. */
  function onHistory() {
    if (!booted || !S || saving || window.titanAccountTransition?.active) return;
    const params = new URLSearchParams(location.search), sport = params.get("sport");
    if (surLeDirect()) return void ouvrirDirect().then((ouverte) => { if (!ouverte && booted && surLeDirect()) address(() => history.replaceState(null, "", "/training")); });
    D()?.masquer();
    if (!sport) {
      if (S.step !== "form") return;
      persist();
      invalidateGpx();
      localGpxOriginal = null;
      resumed = null;
      direct = false;
      S = fresh();
      render();
      root.querySelector("h1")?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
      return;
    }
    if (!window.SPORTS_CONFIG?.[sport] || (S.step === "form" && S.sport === sport)) return;
    const draft = window.TitanData.sessionDraft();
    if (draft && draft.sport === sport) reprendre(draft, { step: false });
    else if (!draft) choose(sport, null, { step: false, enDirect: etaitEnDirect(sport), relire: true });
  }

  /* ---------- Les gestes ---------- */
  let commencee = false; // quelqu'un a écrit dans ce formulaire ; une séance à refaire est remplie sans être commencée
  function onInput(e) {
    const el = e.target;
    if (saving || !S || !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
    commencee = true;
    direct = false; // écrire dans la saisie, c'est noter une séance déjà faite
    if (el.dataset.rpe !== undefined) { S.rpe = Number(el.value) || null; apercu(); return persist(); }
    const k = el.dataset.k;
    if (!k) return;
    if (el.getAttribute("aria-invalid") === "true") { effacerErreurs(); status(""); }
    const extras = { ...S.extras };
    setPath(S, k, el instanceof HTMLInputElement && el.type === "checkbox" ? el.checked : el.value);
    V.suivreScore(S.sport, k, extras, S.extras, zone);
    if (terminer) zone.querySelector(`[data-act="comme-avant"][data-champ="${CSS.escape(k)}"]`)?.toggleAttribute("hidden", Boolean(el.value));
    const partie = /^parties\.(\d+)\.dur[HMS]$/.exec(k), boite = partie && el.closest(".duree");
    if (boite) {
      const p = S.parties[Number(partie[1])], commencee = Boolean(p.durH || p.durM || p.durS), gris = commencee ? {} : SS().enChamps(p.plan), secondes = boite.querySelector(".s");
      if (secondes instanceof HTMLElement && p.sport !== SS().TRANSITION) secondes.hidden = !commencee;
      for (const c of boite.querySelectorAll("input")) c.placeholder = String(gris[c.dataset.k.split(".")[2]] || "0");
    }
    if (["durH", "durM", "durS"].includes(k)) {
      S.gpxDurationEdited = true;
      // Les secondes apparaissent dès qu'une durée commence, sans redessiner le champ tapé.
      const commencee = Boolean(S.durH || S.durM || S.durS);
      const secondes = zone.querySelector(".duree .s");
      if (secondes instanceof HTMLElement) secondes.hidden = !commencee;
    }
    if (V.PRINCIPALES.includes(k) && el.value) zone.querySelector('[data-act="derniere-fois"]')?.remove();
    updateDerived();
    persist();
  }
  /** La valeur est choisie quand on ouvre la case : taper la remplace (SEA-08). */
  function onFocus(e) {
    const el = e.target;
    if (el instanceof HTMLInputElement && el.matches(".saisie [inputmode]") && el.value) el.select();
  }
  /* Entrée enregistre sur un ordinateur. Dans le tableau des séries, et sur un clavier de téléphone, elle passe à la case suivante. */
  function onKey(e) {
    const el = e.target;
    if (saving || e.key !== "Enter" || e.isComposing || !(el instanceof HTMLInputElement) || !el.closest(".saisie")) return;
    if (!el.closest(".series") && !matchMedia("(pointer: coarse)").matches) return;
    e.preventDefault();
    const cases = [...zone.querySelectorAll('.saisie input:not([type="range"], [type="file"], [type="checkbox"])')].filter((c) => c instanceof HTMLElement && c.offsetParent);
    const suivante = cases[cases.indexOf(el) + 1];
    if (suivante instanceof HTMLElement) suivante.focus(); else el.blur();
  }
  function onSubmit(e) {
    if (!(e.target instanceof Element) || !e.target.matches("[data-saisie]")) return;
    e.preventDefault();
    const b = zone.querySelector('[data-act="save"]');
    if (b instanceof HTMLButtonElement) save(b);
  }
  function onChange(e) {
    const el = e.target;
    if (saving || !(el instanceof HTMLInputElement)) return;
    if (el.matches("[data-garder-trace]")) return void basculerTrace(el);
    if (!el.matches("[data-gpx]")) return;
    onGpx(el.files?.[0]);
    el.value = "";
  }
  function onClick(e) {
    if (saving) { e.preventDefault(); return; }
    const b = e.target instanceof Element ? e.target.closest("button, a[data-attend]") : null;
    if (!(b instanceof HTMLElement) || !S || !root.contains(b) && !zone.contains(b)) return;
    const d = b.dataset;
    if (d.attend === "brouillon" && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      const draft = window.TitanData.sessionDraft();
      if (draft) { e.preventDefault(); reprendre(draft); }
      return;
    }
    if (d.pick) {
      const [avant, cle] = d.pick.split("."), objet = cle ? S[avant] : S, nom = cle || avant;
      objet[nom] = objet[nom] === d.v && nom !== "pool" && !(d.pick === "extras.match_result" && window.TitanRepere?.confirme(S.sport, S.extras, d.v)) ? "" : d.v;
      render();
      return persist();
    }
    if (d.cote) {
      compter(d.cote, Number(d.pas)); render();
      // La ligne « Sans cotation » disparaît à zéro : le focus passe au bouton voisin.
      if (document.activeElement === document.body) zone.querySelector('[data-act="autre-cote"]')?.focus({ preventScroll: true });
      return persist();
    }
    if (d.ajouter !== undefined) return d.ajouter ? ajouter(d.ajouter) : feuilleMesures();
    if (d.reposPas) {
      if (S.repos) S.repos.fin = Math.min(Date.now() + 600000, S.repos.fin + Number(d.reposPas) * 1000);
      if (resteRepos() <= 0) S.repos = null;
      return render();
    }
    if (d.serie) {
      const ligne = b.closest("[data-j]"), i = Number(ligne?.dataset.i), j = Number(ligne?.dataset.j);
      if (d.serie === "coche") return cocher(i, j);
      const s = S.exercises[i].sets[j];
      Object.assign(s, { weight: "", reps: "", seconds: "" });
      recopier(i, j); render();
      return persist();
    }
    if (d.bandeauAction !== undefined && b.closest("[data-resume]")) return recommencer();
    const i = Number(d.i);
    switch (d.act) {
      case "back": return S.step === "import" ? versChoix() : quitterSaisie();
      case "derniere-fois": { const r = reference() || {}; for (const k of V.PRINCIPALES) S[k] = r[k] || ""; commencee = true; S.gpxDurationEdited = true; render(); persist(); return zone.querySelector(".principales input")?.focus({ preventScroll: true }); }
      case "comme-avant": S[d.champ] = d.v; render(); return persist();
      case "corriger-duree": S.dureeOuverte = true; render(); return zone.querySelector('[data-k="durM"]')?.focus();
      case "reprendre-direct": terminer?.close(); return D().reprendreEffort();
      case "abandonner-direct": return abandonner();
      case "changer": return changer();
      case "quand": return feuilleQuand();
      case "lieu": return feuilleLieu();
      case "autre-cote": return feuilleCotation();
      case "details-gpx": return detailsGpx();
      case "add-ex": return feuilleExercice(d.partie === undefined ? null : Number(d.partie));
      case "detailler": return ouvrirAPlusieurs(() => { SS().ouvrirParties(S); suivreParties("#partie-0"); });
      case "ajouter-sport": return ajouterSport();
      case "ajouter-transition": S.parties.push({ sport: SS().TRANSITION, durH: "", durM: "", durS: "", distance: "", meters: "" }); return suivreParties(`#partie-${S.parties.length - 1}`);
      case "monter-partie": SS().monter(S, i); return suivreParties(`#partie-${i - 1}`);
      case "retirer-partie": return void retirerPartie(i);
      case "comme-prevu": return commePrevu(d.i === undefined ? null : i);
      case "garder-modele": return garderModele();
      case "ouvrir-ex": return ouvrirExercice(i);
      case "options-ex": return feuilleOptions(i);
      case "load-routine": return feuilleRoutines();
      case "save-routine": return garderRoutine();
      case "add-set": {
        const series = S.exercises[i].sets, last = series[series.length - 1] || {};
        series.push({ weight: last.weight ?? "", reps: last.reps ?? "", rir: "", seconds: last.seconds ?? "" });
        render();
        return persist();
      }
    }
  }
  function versChoix() {
    S = fresh();
    address(() => history.replaceState(null, "", "/training"));
    ouvrirEcran();
  }
  function recommencer() {
    const avant = S, repris = resumed;
    clearDraft();
    choose(S.sport, null, { step: false });
    const la = memeSeance();
    UI.message({ texte: t("brouillon.efface"), action: { libelle: UI.texte("commun.annuler"), faire: () => { if (la()) { S = avant; resumed = repris; render(); persist(); } } } });
  }
  function onVue(e) {
    const vue = /** @type {CustomEvent} */ (e).detail?.vue;
    if (!S || saving || !["fait", "direct"].includes(vue)) return;
    direct = vue === "direct";
    aRelire = "";
    render();
  }

  /* ---------- En direct ----------
     L'écran et le moteur sont dans js/app/en-direct.js. Ici : l'adresse, la feuille « Terminer », l'enregistrement. */
  const surLeDirect = () => location.pathname.replace(/\.html$/, "") === "/seance-live";
  /** Une autre séance attend sur cet appareil : elle se termine d'abord. */
  function autreEnAttente() {
    const { direct: d, sortie } = N().etat().attente || {}, statut = d?.statut || sortie?.status;
    return statut ? (["paused", "ended", "recording"].includes(statut) ? statut : "running") : "";
  }
  function habitudes(sport) {
    const logs = parDate(window.state?.history).filter((l) => l.sport === sport), dernier = logs[0] ? prefillFromLog(logs[0]) : {}, systeme = dernier.climbing?.system || (fresh(sport).climbing.system);
    const exercices = [];
    for (const l of logs.slice(0, 10)) for (const e of prefillFromLog(l).exercises || []) if (e.name && !exercices.some((x) => x.name === e.name)) exercices.push(e);
    const x = logs[0]?.details?.extras || {};
    return { exercices, systeme, cotations: V.cotationsProposees(systeme, { grades: x.grades, best: x.max_done }) };
  }
  const hote = {
    racine: () => root, compte: owner, logs: () => window.state?.history || [], habitudes, redessiner: () => render(),
    attente: () => Boolean(autreEnAttente()),
    ouvrir: () => { if (N().etat().attente?.sortie) location.assign("/sortie"); else ouvrirDirect({ pousser: true }); },
    /** « Démarrer » a été touché : l'écran de la séance a sa propre adresse, la recharger la rouvre. */
    partie(sport) {
      retenirMode(sport, "direct");
      S = fresh(sport);
      resumed = null;
      address(() => history.replaceState(history.state, "", "/seance-live"));
      ouvrirEcran();
    },
    /** Le même « En direct », avec le GPS : la page de la sortie démarre d'elle-même, ou s'ouvre sur ses réglages. Un lien reçu ne démarre rien. */
    sortir(sport, { partir }) {
      retenirMode(sport, "direct");
      try { if (partir) sessionStorage.setItem("titan_sortie_depart", JSON.stringify({ compte: owner(), sport, at: Date.now() })); } catch { /* la page demandera « Démarrer » */ }
      location.assign(`/sortie?sport=${encodeURIComponent(sport)}`);
    },
    /** Plus rien à montrer : retour au choix du sport. */
    finie() {
      const feuille = terminer;
      terminer = null;
      feuille?.close();
      direct = false;
      S = fresh();
      if (history.state?.seance === "form") stepBack(); else address(() => history.replaceState(null, "", "/training"));
      ouvrirEcran();
    },
    terminer(etat, { compteurs, ...rempli }, rapport) {
      const l = parDate(window.state?.history).find((x) => x.sport === etat.sport), avant = l ? prefillFromLog(l) : {}, debut = new Date(etat.startedAt || Date.now());
      S = { ...fresh(etat.sport), ...rempli, graine: etat.seed, when: "other", date: F().dateKey(debut), time: heure(debut) };
      if (avant.extras?.pool) S.pool = avant.extras.pool;
      if (S_().formOf(etat.sport) === "climbing") {
        S.climbing = { ...S.climbing, ...avant.climbing, ...(etat.fields.cotation ? { system: etat.fields.cotation } : {}) };
        S.climbing.discipline = S.climbing.system === "Français voie" ? "Voie" : "Bloc";
        if (compteurs) Object.assign(S.climbing, compteurs);
      }
      reprendreRapport(rapport, `${etat.beats.length}|${rempli.durH}|${rempli.durM}`);
      terminer = UI.feuille({ titre: S_().label(etat.sport), espace: "seance", surFermeture: () => { if (!terminer) return; terminer = null; zone = root; if (saving) return; S = fresh(etat.sport); render(); } });
      terminer.classList.add("titan", "fin-direct");
      ecouter(terminer);
      dessinerTerminer();
    },
  };
  /** « Terminer » se rouvre avec ce qui y était tapé. La séance a continué entre-temps : la durée, les séries et les cotations viennent
      d'elle, et ce que la personne a ajouté elle-même reste. */
  function reprendreRapport(rapport, repere) {
    const la = { ...S.extras }, tape = rapport?.tape;
    if (tape && rapport.repere === repere) Object.assign(S, tape, { live: S.live, graine: S.graine });
    else if (tape) {
      for (const k of ["distance", "meters", "value", "elevation", "pool", "rpe", "note", "ouverts"]) S[k] = tape[k];
      for (const [k, v] of Object.entries(tape.extras || {})) if (v !== rapport.rempli?.[k]) S.extras[k] = v;
    }
    S.repere = repere;
    S.rempli = la;
  }
  function dessinerTerminer() {
    const corps = terminer.querySelector(".feuille-corps"), garde = repere(document.activeElement);
    zone = terminer;
    UI.redessiner(corps, V.terminer(modele()));
    if (garde && document.activeElement === document.body) corps.querySelector(garde)?.focus({ preventScroll: true });
  }
  async function abandonner() {
    const m = modele(), duree = `${zone.querySelector(".temps-fait .n")?.textContent || ""}`.trim(), graine = S.graine;
    const oui = await UI.demander({ titre: UI.texte("direct.terminer.question"), phrase: UI.texte("direct.terminer.phrase", { sport: S_().label(m.S.sport), duree: duree.replace(/(\d)min$/, "$1 min") }), oui: UI.texte("direct.terminer.abandonner"), danger: true, espace: "seance" });
    if (!oui || S?.graine !== graine) return;
    D().oublier(owner(), graine);
    hote.finie();
  }
  /** Rouvre la séance gardée sur cet appareil. Rend false s'il n'y en a pas. */
  async function ouvrirDirect({ pousser = false } = {}) {
    const id = owner();
    let sport = "";
    try { sport = await D().reprendre(); } catch { UI.message({ texte: UI.texte("direct.indisponible") }); }
    if (!sport || owner() !== id || !root) return false;
    direct = true;
    S = fresh(sport);
    if (pousser) address(() => history.replaceState(history.state, "", "/seance-live"));
    ouvrirEcran();
    return true;
  }
  function ecouter(z) {
    z.addEventListener("input", onInput);
    z.addEventListener("change", onChange);
    z.addEventListener("click", onClick);
    z.addEventListener("keydown", onKey);
    z.addEventListener("focusin", onFocus);
    z.addEventListener("submit", onSubmit);
    z.addEventListener("titan:vue", onVue);
  }

  /* Le clavier du téléphone réduit la fenêtre visible, pas la page, sur Safari : le bouton remonte d'autant (SEA-04). */
  function suivreClavier() {
    const v = window.visualViewport;
    if (!v) return;
    const poser = () => document.documentElement.style.setProperty("--clavier", `${v.scale > 1.01 ? 0 : Math.max(0, Math.round(window.innerHeight - v.height - v.offsetTop))}px`);
    v.addEventListener("resize", () => {
      poser();
      // Le champ déjà choisi quand le clavier s'ouvre remonte au-dessus du bouton d'enregistrement.
      const champ = document.activeElement;
      if (champ instanceof HTMLInputElement && root?.contains(champ)) champ.scrollIntoView({ block: "nearest" });
    });
    v.addEventListener("scroll", poser);
  }

  async function boot() {
    root = document.getElementById("seance");
    if (!root || !window.state?.user || !window.TitanSports) return;
    S_().ensure();
    zone = root;
    if (!root.dataset.pret) { root.dataset.pret = "1"; ecouter(root); suivreClavier(); }
    D()?.brancher(hote);
    window.removeEventListener("popstate", onHistory);
    window.addEventListener("popstate", onHistory);
    clearInterval(timerTick);
    timerTick = setInterval(tick, 500);
    const params = new URLSearchParams(location.search), sport = params.get("sport"), id = owner();
    let demande = null;
    try {
      demande = JSON.parse(sessionStorage.getItem("titan_duplicate_session") || "null");
      sessionStorage.removeItem("titan_duplicate_session");
    } catch {}
    // « Démarrer » de l'Accueil ou du Planning : le toucher a déjà eu lieu, la séance part seule. Une demande oubliée ne part jamais.
    let depart = null;
    try {
      depart = JSON.parse(sessionStorage.getItem("titan_direct_depart") || "null");
      sessionStorage.removeItem("titan_direct_depart");
    } catch {}
    const draft = window.TitanData.sessionDraft();
    S = fresh();
    direct = false;
    const connu = (x) => Boolean(x && window.SPORTS_CONFIG?.[x]);
    if (surLeDirect()) {
      // Le Camp de base partage l'adresse du direct jusqu'au Carnet (lot L6) : js/app/camp.js le dessine.
      const auCamp = params.get("vue") === "camp";
      if (!auCamp && await ouvrirDirect()) return root.setAttribute("aria-busy", "false");
      // Sur un appareil neuf, la réponse du serveur sur les fonctions ouvertes peut arriver après la page.
      if (owner() === id && !avecDirect()) await Promise.race([window.titanFlags?.refresh?.(), new Promise((suite) => setTimeout(suite, 3000))]);
      if (owner() !== id || !S) return;
      if (auCamp && avecDirect()) { root.hidden = true; return; }
      // Rien n'est en cours : cette adresse n'a plus rien à montrer. Un ancien lien qui nomme un sport ouvre sa séance.
      address(() => history.replaceState(null, "", connu(sport) ? adresseDe(sport) : "/training"));
      if (connu(sport) && !draft) {
        choose(sport, null, { step: false, enDirect: true });
        if (avecDirect() && depart?.compte === id && depart.sport === sport && Math.abs(Date.now() - depart.at) < 15000) await D().demarrer(sport, { minutes: Number(depart.minutes) || 0 });
        return;
      }
    }
    try { for (const p of JSON.parse(localStorage.getItem(`titan_live_settle_v1:${id}`) || "[]").slice(0, 10)) if (Date.now() - p.addedAt < 3 * 86400000) settleLive(id, p.eventId); } catch { /* rien à relancer */ }
    if (demande?.ownerId === id && (demande.routine || connu(demande.log?.sport) || demande.modele || connu(demande.prevue?.sport) || demande.ensemble?.id)) {
      if (draft) render();
      if (demande.ensemble) { render(); return ouvrirEnsemble(demande.ensemble, { step: false }); }
      if (demande.modele) { render(); return ouvrirModele(demande.modele, { step: false }); }
      if (demande.prevue) { render(); return ouvrirPrevue(demande.prevue, { step: false }); }
      if (demande.routine) return ouvrirRoutine(demande.routine, { step: false });
      if (!demande.replaces) return refaire(demande.log, { step: false });
      // Cette correction est déjà commencée : elle se reprend telle quelle, sans question.
      if (draft?.replaces === String(demande.replaces)) return ouvrirSport(draft.sport, { step: false });
      const correcte = await avecStructure(demande.log, { ...prefillFromLog(demande.log), ...correctionOf(demande.log), replaces: String(demande.replaces) }, { remplir: true });
      if (await placeLibre({ step: false })) choose(correcte.sport || demande.log.sport, correcte, { step: false });
      return;
    }
    if (connu(sport)) {
      if (draft && draft.sport !== sport) { address(() => history.replaceState(null, "", "/training")); render(); }
      // « Autre sport », choisi depuis une autre page, arrive avec le mot cherché.
      return ouvrirSport(sport, { step: false, note: sport === S_().OTHER ? String(params.get("note") || "").trim().slice(0, 120) : "" });
    }
    if (ouvrirVueModeles()) return;
    // Le lien de l'application Android dit « mode=hub » : la même demande que « mode=import ».
    if (["import", "hub"].includes(params.get("mode")) && drapeau("screens.activityhub")) {
      S.step = "import";
      render();
      const attendu = await N().reprendre();
      if (attendu && S?.step === "import" && owner() === id) onGpx(attendu);
      return;
    }
    // Un fichier partagé avec TITAN se lit même quand la porte d'import est fermée : la saisie sait déjà lire un fichier sans elle.
    const partage = params.get("mode") === "import" ? await N().reprendre() : null;
    if (!S || owner() !== id) return;
    if (partage && S.step === "pick") { S.step = "import"; render(); onGpx(partage); return; }
    render();
  }

  let booted = false;
  window.addEventListener("titan:account-changing", () => {
    invalidateGpx();
    localGpxOriginal = null;
    saving = null;
    clearInterval(timerTick);
    document.querySelectorAll("dialog.feuille[open]").forEach((d) => { if (d instanceof HTMLDialogElement) d.close(); });
    if (booted && S?.step === "form") {
      const url = new URL(location.href);
      // Keep an explicit incoming sport while the first session replaces discovery mode.
      const restoreInitialLink = initialSport && url.searchParams.get("sport") === initialSport
        && owner().startsWith("guest_") && window.titanAccountTransition?.owner;
      if (!restoreInitialLink) {
        url.searchParams.delete("sport");
        history.replaceState(history.state, "", url);
      }
    }
    initialSport = null;
    terminer = null;
    D()?.quitterCompte();
    S = null; direct = false; aRelire = ""; booted = false;
    if (root) root.innerHTML = `<p class="t-secondaire" role="status">${ecrire(t("synchro"))}</p>`;
  });
  window.addEventListener("titan:account-changed", () => start());
  /* Une réponse tardive (réglages du serveur, journal) ne redessine jamais un formulaire commencé. */
  function reponseTardive() {
    if (!booted || !S || saving) return;
    if (S.step === "pick") rafraichirChoix();
    // L'écran d'import : la rangée de la montre peut arriver après lui, jamais pendant la lecture d'un fichier.
    else if (S.step === "import" && !root.querySelector("[data-etat]")?.textContent) render();
    else if (S.step === "form" && (vide() || !commencee) && auRepos()) render();
  }
  /** Le moteur du direct se charge quand la page n'a plus rien à faire : « Démarrer » marche ensuite sans réseau. */
  function prechauffer() {
    if (N().structuree() && S && !SS()) (window.requestIdleCallback || setTimeout)(() => Promise.all([N().outils(), N().planning()]).then(reponseTardive, () => { /* le prochain geste réessaiera */ }));
    if (avecDirect() && S) (window.requestIdleCallback || setTimeout)(() => D().charger().catch(() => { /* « Démarrer » réessaiera et le dira */ }));
  }
  window.addEventListener("titan:flags-updated", () => {
    prechauffer();
    preparerTraces();
    if (booted && ouvrirVueModeles()) return;
    if (booted && S?.step === "pick" && ["import", "hub"].includes(new URLSearchParams(location.search).get("mode")) && drapeau("screens.activityhub")) { S.step = "import"; render(); }
    else reponseTardive();
  });
  window.addEventListener("storage", (e) => { if (booted && S && (e.key === null || e.key === window.TitanData?.outingKey?.())) reponseTardive(); });
  document.addEventListener("visibilitychange", () => { if (booted && document.visibilityState === "visible") reponseTardive(); });
  function start() {
    if (booted || !window.state?.user || window.titanAccountTransition?.active) return;
    booted = true;
    boot().then(prechauffer);
  }
  window.addEventListener("titan:history-updated", () => { if (!booted) return start(); relireMode(); reponseTardive(); });
  window.addEventListener("titan:pending-changed", reponseTardive);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
  else setTimeout(start, 0);
})();
