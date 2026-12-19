/* TITAN 300 — Séance: record an effort in under a minute, with the measures that matter for each sport.
   Persistence goes through window.logActivity (durable IndexedDB queue + server receipts). */
(function () {
  "use strict";
  const esc = (s) => window.titanEsc(s);
  const icon = (n, c) => window.titanIcon(n, c);
  const S_ = () => window.TitanSports;
  const F = () => window.TitanFormat;
  const E = () => window.TitanEffort;
  const P = () => window.TitanProgress;

  const COMMON_EXERCISES = ["Développé couché", "Squat", "Soulevé de terre", "Développé militaire", "Rowing barre", "Tractions", "Dips", "Fentes", "Presse à cuisses", "Hip thrust", "Tirage vertical", "Tirage horizontal", "Curl biceps", "Extension triceps", "Élévations latérales", "Leg curl", "Leg extension", "Mollets", "Pompes", "Gainage"];
  const COMMON_MOVES = ["Pompes", "Tractions", "Dips", "Squats", "Fentes", "Gainage (planche)", "Planche latérale", "Burpees", "Relevés de jambes", "Muscle-up", "Pistol squat", "L-sit", "Front lever", "Handstand"];
  const RPE_TEXT = { 1: "Très facile", 2: "Très facile", 3: "Facile", 4: "Facile", 5: "Modéré", 6: "Modéré", 7: "Difficile", 8: "Difficile", 9: "Très difficile", 10: "Maximal" };
  const MAX_DISTANCE_KM = 1000; // ultra-distance is plausible; beyond this a typo is far likelier than an effort
  const MAX_AVERAGE_KMH = 120; // no session of the distance form exceeds this average speed
  const GRADE_SYSTEMS = { Bloc: ["Fontainebleau bloc", "V-scale bloc"], Voie: ["Français voie"] };

  let S = null;
  let root = null;
  let timerTick = null;
  let saving = null;
  let gpxSequence = 0;
  let cancelGpxWorker = null;
  // The original file is available for export only while this local preview is open.
  let localGpxOriginal = null;
  let hubOpen = false;
  let hubSport = null;
  let hubQuery = "";
  let manualRequested = false;
  let importRequested = false; // /training?mode=import opens on the import view once the server has opened it
  let initialSport = new URLSearchParams(location.search).get("sport");
  let resumed = null; // { at } when the form on screen is a draft found on the device, until it is saved, discarded or replaced
  const hubOn = () => window.titanFlags?.enabled?.("screens.activityhub", false) === true;

  function invalidateGpx() {
    cancelGpxWorker?.();
    return ++gpxSequence;
  }

  function analyseGpx(text) {
    if (!window.Worker) return window.TitanGpx.analyse(text);
    let worker;
    try { worker = new Worker("/js/core/gpx-worker.js"); }
    catch { return window.TitanGpx.analyse(text); }
    return new Promise((resolve, reject) => {
      const finish = (settle, value) => {
        worker.terminate();
        if (cancelGpxWorker === cancel) cancelGpxWorker = null;
        settle(value);
      };
      const cancel = () => finish(resolve, null);
      cancelGpxWorker = cancel;
      worker.onmessage = ({ data }) => finish(resolve, data);
      worker.onerror = () => finish(reject, new Error("L’analyse du GPX a échoué. Réessaie."));
      worker.postMessage(text);
    });
  }

  const owner = () => window.state?.user?.id || "unassigned";
  const draftKey = () => window.TitanData.sessionDraftKey(owner());
  const timerKey = () => `titan_seance_timer_v3:${owner()}`;

  function fresh(sport = null) {
    const now = new Date();
    return {
      step: sport ? "form" : "pick",
      sport,
      query: "",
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
      pool: "25",
      exercises: [],
      climbing: { discipline: "Bloc", location: "Salle", system: "Fontainebleau bloc", belay: "", attempts: "", successes: "", best: "" },
      extras: {},
      rpe: null,
      note: "",
      gpx: null,
      keepTrace: false,
      updatedAt: Date.now(),
    };
  }

  /* ---------- Persistence of the draft and the timer ---------- */
  function persist(submissionId) {
    if (S?.step !== "form" || window.titanAccountTransition?.active) return;
    try {
      localStorage.setItem(draftKey(), JSON.stringify({ ...S, submissionId, gpx: S.gpx ? {...S.gpx, previewSegments: undefined, previewMetrics: undefined} : null, gpxPath: undefined, updatedAt: Date.now() }));
    } catch {
      if (!saving) status("Brouillon non sauvegardé : le stockage de l’appareil est plein.", "warn");
    }
  }
  function clearDraft() {
    try {
      localStorage.removeItem(draftKey());
    } catch {}
  }
  function clearSubmittedDraft(key, submissionId) {
    try {
      if (JSON.parse(localStorage.getItem(key))?.submissionId === submissionId) localStorage.removeItem(key);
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

  /* ---------- Helpers ---------- */
  const num = (v) => {
    if (v === null || v === undefined || String(v).trim() === "") return null;
    const n = Number(String(v).replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };
  /** Something was typed that is not a number (« 5,2,1 », « 10-5 »): said, never read as empty or as 0. */
  const illegible = (v) => v !== null && v !== undefined && typeof v !== "boolean" && String(v).trim() !== "" && num(v) === null;
  const duration = () => {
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
    for (const field of root.querySelectorAll('[aria-invalid=true][aria-describedby~="seance-status"]')) {
      field.removeAttribute("aria-invalid");
      if (field.dataset.hint) field.setAttribute("aria-describedby", field.dataset.hint);
      else field.removeAttribute("aria-describedby");
    }
    // Field validation and saving share one live region. Never leave a network error next to an old field.
    if (!el.closest(".seance-bar")) root.querySelector(".seance-bar")?.prepend(el);
    el.textContent = message;
    el.dataset.kind = kind;
  }

  function recentSports() {
    const list = P().activeLogs(window.state?.history || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date));
    const seen = new Map();
    for (const l of list) if (!seen.has(l.sport) && window.SPORTS_CONFIG?.[l.sport]) seen.set(l.sport, l);
    return [...seen.values()];
  }

  /* ---------- Building the payload ---------- */
  function exercisesPayload() {
    return S.exercises
      .filter((e) => String(e.name || "").trim())
      .map((e) => {
        const kind = e.kind || "weighted";
        const rows = e.sets
          .map((s) => ({ weight: num(s.weight) || 0, reps: num(s.reps), rir: num(s.rir), seconds: num(s.seconds) }))
          .filter((s) => (kind === "hold" ? s.seconds > 0 : s.reps > 0));
        return { name: e.name.trim(), variant: (e.variant || "").trim(), kind, setRows: rows.map((r) => (kind === "hold" ? { weight: r.weight, seconds: r.seconds, rir: null } : { weight: r.weight, reps: r.reps, rir: r.rir })) };
      })
      .filter((e) => e.setRows.length);
  }

  /** Returns { data, errors, unit, val } ready for logActivity and for the XP preview. */
  function build() {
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
    if (!at) fail("Choisis une date valide.", "date");
    else if (at.getTime() > Date.now() + 60000) fail("La date ne peut pas être dans le futur.", S.when === "other" ? "date" : "time");
    else data.performedAt = at.toISOString();
    if (dur !== null) {
      if (dur > 1440) fail("Une séance dure au maximum 24 h.", "durH");
      data.val2 = Math.round(dur * 100) / 100;
      data.duration = data.val2;
    }
    // A number the browser cannot parse (« 10-5 », or « 5,2 » where the comma is refused) reaches us as an empty field: it must not
    // be saved silently as « distance unknown » or as no value at all.
    // B2 (SIM-06): the decimal fields are text, so « 5,2 » and « 5.2 » both read 5.2; what still cannot be read is refused, never
    // dropped (a weight read as 0, a distance read as unknown).
    const unreadable = (k) => root?.querySelector(`[data-k="${k}"]`)?.validity?.badInput === true || illegible(S[k]);
    for (const [k, label] of [["distance", "La distance"], ["meters", "La distance nagée"], ["elevation", "Le dénivelé"], ["value", "La valeur"]])
      if (unreadable(k)) fail(`${label} saisie n’est pas un nombre lisible (exemple : 5,2 ou 5.2).`, k);
    if (["strength", "bodyweight"].includes(form)) S.exercises.forEach((e, i) => (e.sets || []).forEach((x, j) => {
      if (illegible(x.weight)) fail(`La charge de la série ${j + 1}${e.name ? ` (${String(e.name).trim()})` : ""} n’est pas un nombre lisible (exemple : 22,5 ou 22.5).`, `exercises.${i}.sets.${j}.weight`);
    }));
    for (const f of sportMeasures().all) if (f.type === "number" && extraVisible(f) && illegible(S.extras[f.id])) fail(`« ${f.label || f.id} » n’est pas un nombre lisible (exemple : 5,2 ou 5.2).`, `extras.${f.id}`);
    let unit = S_().unitOf(sport);
    if (form === "distance") {
      if (S.gpx && (S.gpx.kind !== "recorded" || !(S.gpx.movingMinutes > 0))) fail("Ce GPX ne fournit pas de temps sportif exploitable. Repars en saisie manuelle pour déclarer ton activité réelle.", "distance");
      const km = num(S.distance);
      if (km === null && dur !== null) {
        // V11-11: a distance that is not known is not 0 km. The session is recorded by its duration alone.
        data.unitOverride = "min";
        data.val1 = dur;
        data.extras.distance_unknown = true;
      } else {
        if (km === null) fail("Indique la distance, ou au moins la durée.", "distance");
        else if (!(km > 0)) fail("Indique la distance.", "distance");
        else if (km > MAX_DISTANCE_KM) fail(`La distance d’une séance est limitée à ${MAX_DISTANCE_KM} km.`, "distance");
        else if (km > 300 && dur === null) fail("Au-delà de 300 km, indique aussi la durée.", "durH");
        else if (dur !== null && dur > 0 && km / (dur / 60) > MAX_AVERAGE_KMH) fail("Cette vitesse moyenne semble irréaliste : vérifie la distance et la durée.", "distance");
        data.val1 = km;
      }
      Object.assign(data.extras, collectExtras(["elevation", "avg_speed", "avg_pace", "distance"]));
      const elev = num(S.elevation);
      if (elev !== null) data.elevation = Math.min(12000, Math.max(0, elev));
      if (S.gpx) {
        data.hasGpx = true;
        const g = S.gpx;
        // V1.6.2: the same file imported again is recognised as such (js/core/session-match.js), whatever was decided before.
        const fingerprint = window.TitanSessionMatch?.gpxFingerprint?.(g);
        if (fingerprint) data.gpxFingerprint = fingerprint;
        data.gpxStats = { distanceKm:g.distanceKm, movingMinutes:g.movingMinutes, elapsedMinutes:g.elapsedMinutes, pauseMinutes:g.pauseMinutes, ascent:g.ascent, descent:g.descent, points:g.points, cleanPoints:g.cleanPoints, ignoredPoints:g.ignoredPoints, kind:g.kind, altitudeSource:g.altitudeSource, analysisVersion:g.analysisVersion, terrainVersion:g.terrainVersion, primaryClimb:g.primaryClimb, pauses:g.pauses, source:"gpx_import", verified:false, profile:g.profile, splits:g.splits };
        // The server refuses session details above 50 kB (titan_validate_training_log): a very long track (≈ 600 km of splits) was
        // queued, then refused for good. The summary always fits; the profile and the splits are thinned until the whole fits.
        const fits = () => JSON.stringify(data).length <= 40000;
        if (!fits() && Array.isArray(data.gpxStats.splits)) data.gpxStats.splits = data.gpxStats.splits.filter((_, i, all) => i % Math.ceil(all.length / 100) === 0);
        if (!fits() && Array.isArray(data.gpxStats.profile)) data.gpxStats.profile = data.gpxStats.profile.filter((_, i, all) => i % Math.ceil(all.length / 120) === 0);
        if (!fits()) { delete data.gpxStats.profile; delete data.gpxStats.splits; delete data.gpxStats.pauses; }
      }
    } else if (form === "swim") {
      const m = num(S.meters);
      if (!(m > 0)) fail("Indique la distance nagée.", "meters");
      else for (const issue of window.TitanTraining?.measureIssues?.({ meters: m }) || []) fail(issue.message, "meters");
      data.val1 = m;
      data.extras.pool = S.pool;
      Object.assign(data.extras, collectExtras(["pool", "distance"]));
    } else if (form === "strength") {
      data.exercises = exercisesPayload();
      // The correction RPC accepts 1 to 30 exercises: a longer session could never be corrected afterwards.
      for (const issue of window.TitanTraining?.measureIssues?.({ exercises: data.exercises }) || []) fail(issue.message, "exercises.0.name");
      Object.assign(data.extras, collectExtras(["sets", "reps", "top_load", "volume"]));
      if (!data.exercises.length && dur === null) fail("Ajoute au moins une série complète (exercice et répétitions), ou une durée.", "exercises.0.name");
      if (!data.exercises.length && dur !== null) {
        data.unitOverride = "min";
        data.val1 = dur;
      }
    } else if (form === "bodyweight") {
      data.exercises = exercisesPayload();
      Object.assign(data.extras, collectExtras(["sets", "best_set", "reps"]));
      const reps = data.exercises.filter((e) => e.kind !== "hold").reduce((n, e) => n + e.setRows.reduce((a, r) => a + (r.reps || 0), 0), 0);
      if (reps > 0) {
        data.val1 = reps;
        data.unitOverride = "reps";
      } else if (dur !== null) {
        data.val1 = dur;
        data.unitOverride = "min";
      } else fail("Ajoute des répétitions, des maintiens avec une durée, ou une durée.", "exercises.0.name");
    } else if (form === "climbing") {
      const c = S.climbing;
      if (dur === null) fail("Indique la durée de la séance.", "durM");
      data.unitOverride = "min";
      data.val1 = dur;
      data.extras = { ...collectExtras(["attempts", "successful_routes", "routes", "grade_max", "max_done", "max_tried"]), climbing_discipline: c.discipline, location: c.location, grade_system: c.system };
      if (c.discipline === "Voie" && c.belay) data.extras.belay = c.belay;
      if (num(c.attempts) !== null) data.extras.attempts = Math.round(num(c.attempts));
      if (num(c.successes) !== null) data.extras.successful_routes = Math.round(num(c.successes));
      if (num(c.successes) !== null && num(c.attempts) !== null && num(c.successes) > num(c.attempts)) fail("Les réussites ne peuvent pas dépasser les essais.", "climbing.successes");
      if (c.best) {
        const g = window.TitanInsights?.grade(c.best, c.system);
        if (!g) fail(`Cotation « ${c.best} » non reconnue pour ${c.system}.`, "climbing.best");
        else data.extras.max_done = c.best;
      }
    } else {
      if (!["min", "h"].includes(unit)) {
        const v = num(S.value);
        if (!(v > 0) && dur === null) fail("Indique une valeur ou une durée.", "value");
        if (v > 0) data.val1 = v;
        else {
          data.unitOverride = "min";
          data.val1 = dur;
        }
      } else {
        if (dur === null) fail("Indique la durée de la séance.", "durM");
        data.val1 = dur;
        if (unit === "h" && dur) data.unitOverride = "min";
      }
      Object.assign(data.extras, collectExtras());
    }
    unit = data.unitOverride || unit;
    let val = Number(data.val1) || 0;
    if (!val && data.exercises?.length) {
      const vol = data.exercises.reduce((n, e) => n + e.setRows.reduce((a, r) => a + (r.weight || 0) * (r.reps || 0), 0), 0);
      val = vol > 0 ? vol : data.exercises.reduce((n, e) => n + e.setRows.length, 0);
      if (!(vol > 0)) unit = "reps";
    }
    return { data, errors, fields, unit, val, at };
  }

  /* ---------- Rendering ---------- */
  function importSports() {
    const recent = [...(window.state?.history || [])].sort((a,b) => new Date(b.date)-new Date(a.date)).map(log=>log.sport);
    const popular = [...new Set([...recent.slice(0, 8), ...(window.state?.user?.favoriteSports || []), "running", "cycling", "gravel", "trail", "walking", "hiking", "mountain_bike", "nordic_walk"])];
    const rank = id => popular.includes(id) ? popular.indexOf(id) : popular.length;
    return S_().all().filter(s => S_().formOf(s.id) === "distance")
      .sort((a, b) => rank(a.id) - rank(b.id) || S_().label(a.id).localeCompare(S_().label(b.id), "fr"));
  }

  function importResults() {
    const normalize = value => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("fr");
    const query = normalize(hubQuery.trim());
    const matches = query ? new Set(S_().search(hubQuery, { limit: 1000 }).map(s => s.id)) : null;
    const sports = importSports().filter(s => !query || matches.has(s.id) || normalize(S_().label(s.id) + " " + S_().FAMILY_LABEL[s.family]).includes(query));
    return sports.length ? sports.map(s => `<button type="button" class="seance-import-choice" data-hub-choice="${esc(s.id)}" aria-pressed="${s.id === hubSport}">
      <span class="seance-mode-icon">${icon(S_().iconOf(s.id))}</span>
      <span class="seance-choice-label"><strong>${esc(S_().label(s.id))}</strong><small>${esc(S_().FAMILY_LABEL[s.family])}</small></span>
      ${icon("check", "seance-choice-check")}</button>`).join("")
      : '<div class="seance-search-empty"><p class="asc-small asc-muted" role="status">Aucun sport ne correspond à ta recherche.</p><button type="button" class="asc-btn asc-btn-secondary asc-btn-sm" data-act="clear-import-search">Effacer la recherche</button></div>';
  }

  /* TITAN LIVE: when the server opens it for this account, the session page offers it before the sport list. Nothing is shown
     otherwise (the live page itself answers « Bientôt disponible » when reached directly). */
  const liveOn = () => window.titanFlags?.enabled?.("screens.live", false) === true;
  function liveEntryHtml() {
    if (!liveOn()) return "";
    return `<a class="seance-live-entry" href="/seance-live" data-live-entry><span class="seance-mode-icon">${icon("play")}</span><span><strong>LIVE — Séance en direct</strong><small>Vivre la séance en direct : chrono, missions et expédition propres à ton sport. Tu vérifies et enregistres à la fin.</small></span>${icon("chevron")}</a>`;
  }

  /* B2 (B1 § 10.6): a GPS outing of this account kept on this device by /sortie is said at the head of Séance, with the one way back.
     The website's GPS lives in the /sortie page: away from it nothing measures, so a recording is never called « en cours » here. */
  const gpsOn = () => window.titanFlags?.enabled?.("screens.gps", false) === true;
  const outing = () => window.TitanData?.outing?.() || null;
  /* E4.1 (REPO-B2-09): a TITAN LIVE session already open on this device (another tab, or left running) is found in its store, so
     « En direct » sends back to it instead of starting a second one. Same rule as the live page (two days at most). */
  const openLive = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(`titan_live_v1:${owner()}`) || "null");
      const st = saved?.state;
      if (!st || st.v !== 1 || !(Date.now() - Number(saved.savedAt) <= 2 * 86400000) || st.status === "ended") return null;
      return { sport: st.sport || null };
    } catch { return null; }
  };
  function outingHtml() {
    const o = outing();
    if (!o) return "";
    const name = S_().label(o.sport).toLowerCase();
    const since = Number.isFinite(o.startedAt) && o.startedAt > 0 ? ` Commencée le ${new Date(o.startedAt).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} à ${new Date(o.startedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}.` : "";
    const title = o.status === "ended" ? `Ta sortie de ${name} est arrêtée, pas encore enregistrée` : o.status === "paused" ? `Ta sortie de ${name} est en pause` : `Ta sortie de ${name} n’est pas terminée`;
    const text = o.status === "ended" ? "Son bilan t’attend : vérifie-la, puis enregistre-la ou abandonne-la." : "Elle est gardée sur cet appareil, pas encore dans ton journal. Reprends-la ou termine-la depuis la page de la sortie.";
    return `<section class="seance-outing" data-outing="${esc(o.status)}" aria-labelledby="seance-outing-title">${icon(o.status === "ended" ? "flag" : "route")}<p><strong id="seance-outing-title">${esc(title)}</strong><span>${esc(text + since)}</span></p><a class="asc-btn asc-btn-primary asc-btn-sm" href="/sortie?sport=${encodeURIComponent(o.sport)}" data-outing-back>Revenir à la sortie</a></section>`;
  }
  /** Redraws the banner and the sport's intentions in place: a form being typed is never redrawn for them. */
  function placeOuting() {
    if (!root || !S) return;
    const old = root.querySelector("[data-outing]"), html = outingHtml();
    if (old) { if (html) old.outerHTML = html; else old.remove(); }
    else if (html) (root.querySelector(".asc-page-head") ? root.querySelector(".asc-page-head").insertAdjacentHTML("afterend", html) : root.insertAdjacentHTML("afterbegin", html));
    // B2 C2-07: the row of ways is replaced only when its markup changed (a flag, an outing), never on a mere return to the tab: the
    // focus and what an import put on it stay. When it is replaced, the focus goes back to the same way (same data-intent).
    const intents = root.querySelector("[data-intents]");
    if (!intents) return;
    const row = intentsHtml();
    if (row === intentsMarkup) return;
    const active = intents.contains(document.activeElement) ? document.activeElement : null;
    const same = !active ? null
      : active.dataset.intentWay ? `[data-intent-way="${CSS.escape(active.dataset.intentWay)}"]`
      : active.matches("[data-gpx]") ? '[data-intent="gpx"] [data-gpx]'
      : active.closest("[data-intent]") ? `[data-intent="${CSS.escape(active.closest("[data-intent]").dataset.intent)}"]` : null;
    intents.outerHTML = row;
    intentsMarkup = row;
    if (same && document.activeElement === document.body) root.querySelector(`[data-intents] ${same}`)?.focus({ preventScroll: true });
  }

  /* B2 (B1 § 6.1): the sheet of a sport opens on its three ways — type a session already done, start it live (a GPS outing for an
     outdoor sport when the server opened it, LIVE when it is open, or the chronometer of the form: GPS is never required), or import a
     GPX straight from the file picker. Live is refused, with the reason, while an outing waits on this device. */
  let directOpen = false; // the panel of the live ways, kept open across a redraw of the form
  let intentsMarkup = ""; // B2 C2-07: the markup of the row of ways as it stands on the page
  function intentsHtml() {
    if (!S?.sport || S.replaces) return "";
    const sport = S.sport, name = S_().label(sport);
    const head = (ic, title, sub) => `<span class="seance-intent-icon">${icon(ic)}</span><span class="seance-intent-text"><strong>${title}</strong><small>${sub}</small></span>`;
    const typed = `<button type="button" class="seance-intent" data-intent="manual">${head("edit", "Saisir", "une séance terminée")}</button>`;
    const o = outing();
    const gps = gpsOn() && window.TitanGpsEngine?.isGpsSport?.(sport) === true;
    let direct, panel = "";
    if (o) {
      // Refused, with the reason said under the row and read with the button.
      direct = `<button type="button" class="seance-intent" data-intent="direct" data-state="blocked" aria-disabled="true" aria-describedby="seance-direct-why">${head("play", "En direct", "indisponible")}</button>`;
      panel = `<p class="seance-intent-why" id="seance-direct-why" data-intent-why>En direct indisponible : une sortie GPS de ${esc(S_().label(o.sport).toLowerCase())} attend déjà sur cet appareil. Reviens-y pour la terminer avant d’en démarrer une autre.</p>`;
    } else if (openLive()) {
      const lv = openLive();
      const what = lv.sport && S_().label(lv.sport) ? ` de ${esc(S_().label(lv.sport).toLowerCase())}` : "";
      direct = `<button type="button" class="seance-intent" data-intent="direct" data-state="blocked" aria-disabled="true" aria-describedby="seance-direct-why">${head("play", "En direct", "LIVE déjà ouvert")}</button>`;
      panel = `<p class="seance-intent-why" id="seance-direct-why" data-intent-why data-live-open>Une séance LIVE${what} est déjà ouverte sur cet appareil : une seule à la fois. <a href="/seance-live" data-live-resume>Reprendre la séance LIVE</a></p>`;
    } else {
      const ways = [
        gps ? `<a class="asc-btn asc-btn-secondary asc-btn-sm" href="/sortie?sport=${encodeURIComponent(sport)}" data-intent-way="gps">${icon("route")} Sortie GPS</a>` : "",
        liveOn() ? `<a class="asc-btn asc-btn-secondary asc-btn-sm" href="/seance-live?sport=${encodeURIComponent(sport)}" data-intent-way="live">${icon("play")} LIVE — Séance en direct</a>` : "",
        `<button type="button" class="asc-btn asc-btn-secondary asc-btn-sm" data-intent-way="chrono">${icon("timer")} Chrono${gps ? " sans GPS" : ""}</button>`,
      ].join("");
      const sub = gps ? "GPS ou chrono" : liveOn() ? "LIVE ou chrono" : "chrono";
      const note = gps ? "Le GPS n’est jamais obligatoire : le chrono mesure le temps sans position." : liveOn() ? "LIVE accompagne ta séance ; le chrono mesure seulement le temps." : "Le chrono mesure le temps pendant ta séance ; tu remplis le reste à la fin.";
      direct = `<button type="button" class="seance-intent" data-intent="direct" aria-expanded="${directOpen}" aria-controls="seance-direct">${head("play", "En direct", sub)}</button>`;
      panel = `<div class="seance-intent-panel" id="seance-direct" data-intent-panel${directOpen ? "" : " hidden"}><div class="seance-intent-ways">${ways}</div><p class="seance-intent-note">${note}</p></div>`;
    }
    const gpx = S_().formOf(sport) === "distance"
      ? `<label class="seance-intent seance-intent-file" data-intent="gpx">${head("upload", "Importer", "un fichier GPX")}<input class="sr-only" type="file" accept=".gpx,application/gpx+xml" data-gpx aria-label="Importer un fichier GPX pour ${esc(name)} : un aperçu s’affiche avant d’enregistrer"></label>`
      : "";
    return `<div class="seance-intents" data-intents><nav class="seance-intents-row" aria-label="${esc(`Façons d’enregistrer : ${name}`)}">${typed}${direct}${gpx}</nav>${panel}</div>`;
  }

  /* The session page always opens on the question « Qu’as-tu fait ? »; importing a file is one tap away, on a two-way switch that
     sits in the field under the title (on the ground under the header of a form). It used to be two tiles above the page header, and
     the page used to open on the GPX import: both were only ever seen with the flag on, which no journey of the redesign had. */
  function modeHtml(inForm) {
    if (!hubOn()) return "";
    // A form already imports a GPX for its own sport; the other way in is one quiet line under it, not a second switch over the form.
    if (inForm) return `<p class="seance-modes seance-modes-link"><button type="button" class="asc-link" data-act="hub">${icon("route")}<span>Importer plutôt une sortie (GPX, Garmin)</span></button></p>`;
    const importing = hubOpen || !!S.gpx;
    return `<div class="seance-modes" role="group" aria-label="Méthode d’enregistrement">
      <button type="button" data-act="manual" aria-pressed="${!importing}">${icon("edit")}<span>Manuel</span></button>
      <button type="button" data-act="hub" aria-pressed="${importing}">${icon("route")}<span>GPX / Garmin</span></button>
    </div>`;
  }
  /* A late answer of the flags adds the switch where a full render would have put it, without redrawing a search or a form. */
  function placeModes() {
    const title = root.querySelector("[data-pick-title], [data-hub-title]");
    if (title) (title.closest(".seance-heading") || title).insertAdjacentHTML("afterend", modeHtml());
    else root.querySelector(".seance-form")?.insertAdjacentHTML("beforeend", modeHtml(true));
  }

  function hubHtml() {
    const sports = importSports();
    hubSport = sports.some(s => s.id === hubSport) ? hubSport : sports.some(s => s.id === S.sport) ? S.sport : "running";
    const garmin = !window.state?.user?.guest && window.titanFlags?.enabled?.("screens.garmin", false) === true;
    return `<div data-activity-hub>
      <header class="asc-page-head seance-field"><div><div class="seance-heading"><h1 tabindex="-1" data-hub-title>Importer une sortie</h1><nav class="asc-subnav" data-subnav></nav></div>${modeHtml()}<p class="asc-lead">Un fichier GPX ou ton compte Garmin. La saisie à la main reste gratuite, sans montre.</p></div></header>
      ${outingHtml()}
      ${S.step === "form" ? `<section class="asc-note"><span>Brouillon conservé : ${esc(S_().label(S.sport))}.</span><button type="button" class="asc-btn asc-btn-secondary asc-btn-sm" data-act="resume">Reprendre le brouillon</button></section>` : ""}
      <section class="seance-block" aria-labelledby="hub-import-title"><p class="asc-eyebrow cy">Depuis un fichier</p><h2 id="hub-import-title">Importer un GPX</h2>
        <p class="asc-small asc-muted">Distance, temps et altitude selon le fichier. Une route prévue reste un itinéraire, sans séance ni XP automatique.</p>
        <section class="seance-import-sport" aria-labelledby="hub-sport-label">
          <h3 id="hub-sport-label">Sport de la sortie</h3>
          <p class="seance-import-selected" data-hub-selection>${icon(S_().iconOf(hubSport))}<strong>${esc(S_().label(hubSport))}</strong><span>Sélectionné</span></p>
          <input type="hidden" data-hub-sport value="${esc(hubSport)}">
          <div class="seance-search"><label class="sr-only" for="hub-sport-q">Rechercher un sport pour le GPX</label><span class="seance-search-icon">${icon("search")}</span><input id="hub-sport-q" data-hub-query class="asc-input" type="search" autocomplete="off" placeholder="Course, gravel, randonnée…" value="${esc(hubQuery)}" aria-controls="hub-sport-results"></div>
          <div id="hub-sport-results" class="seance-import-results" role="group" aria-label="Sports compatibles GPX">${importResults()}</div>
        </section>
        <label class="asc-btn asc-btn-primary seance-hub-upload">${icon("upload")} Choisir un fichier GPX<input type="file" accept=".gpx,application/gpx+xml" data-hub-gpx></label>
        <p class="asc-small asc-faint">GPX uniquement, 15 Mo maximum. FIT et TCX ne sont pas pris en charge. Analyse sur cet appareil ; les coordonnées précises ne sont pas sauvegardées.</p>
        <p class="asc-small" data-hub-status role="status"></p>
      </section>
      <section class="seance-block" aria-labelledby="hub-sources-title"><h2 id="hub-sources-title">Sources connectées</h2>
        ${garmin ? `<p class="asc-small asc-muted">Consulte les autorisations et la disponibilité de Garmin dans ton profil avant de relier un compte.</p><a class="asc-btn asc-btn-secondary" href="/profile#sources" data-hub-garmin>Gérer Garmin et mes autorisations ${icon("arrow")}</a>` : `<p class="asc-small asc-muted">Garmin est indisponible pour le moment. Tu peux importer un GPX ou saisir ton activité.</p>`}
        <p class="asc-small asc-faint">Santé Connect nécessite l’application Android et une autorisation sur l’appareil. Aucun accès depuis ce navigateur.</p>
      </section>
      </div>`;
  }

  function replaceFromHub(action) {
    if (S.step !== "form") return action();
    const draft = S, id = owner(), epoch = window.titanAccountTransition?.epoch;
    window.titanShell.confirm({title:"Remplacer le brouillon ?", message:"Le brouillon actuel sera remplacé. Tu peux annuler pour le reprendre.", confirmLabel:"Remplacer", action:()=>{
      if (S === draft && owner() === id && epoch === window.titanAccountTransition?.epoch && !window.titanAccountTransition?.active) action();
    }});
  }

  /* Families whose whole catalogue is unfolded in the picker (V12-07): the picker shows the popular sports first and keeps the 260
     sports one tap away, without a second search field or a long page by default. */
  const openFamilies = new Set();
  const familyTotals = () => {
    const out = {};
    for (const s of S_().all()) out[s.family] = (out[s.family] || 0) + 1;
    return out;
  };
  /* One family is shown at a time (tabs): the one of the sport done last, endurance on a first visit. */
  let pickFamily = null;
  const logMain = (l) => {
    const m = P().minutesOf(l);
    return l.unit === "km" ? F().distance(l.val) : l.unit === "m" ? `${F().number(l.val)} m` : l.details?.exercises?.length ? `${l.details.exercises.length} exercice${l.details.exercises.length > 1 ? "s" : ""}` : F().duration(m.minutes);
  };

  /* Sessions kept on this device until the server has them (offline, or refused): said on the page where one records. */
  function queueHtml() {
    const items = window.TitanQueue?.list?.() || [];
    if (!items.length) return "";
    const refused = items.filter((i) => i.status === "error").length;
    const waiting = items.length - refused;
    const many = waiting > 1;
    const text = refused
      ? `${refused} séance${refused > 1 ? "s" : ""} refusée${refused > 1 ? "s" : ""} par le serveur${waiting ? `, ${waiting} en attente d’envoi` : ""}.`
      : `${waiting} séance${many ? "s" : ""} gardée${many ? "s" : ""} sur cet appareil : ${navigator.onLine ? "envoi en attente" : `${many ? "elles partiront" : "elle partira"} au retour du réseau`}.`;
    return `<a class="sp-queue" data-queue href="/journal#attente" data-kind="${refused ? "err" : "wait"}">${icon(refused ? "alert" : "cloudUp")}<span>${esc(text)}</span><strong>Voir</strong></a>`;
  }
  function placeQueue() {
    if (!root || S?.step !== "pick" || hubOpen) return;
    const old = root.querySelector("[data-queue]");
    const html = queueHtml();
    if (old) old.outerHTML = html;
    else if (html) root.querySelector(".seance-pick")?.insertAdjacentHTML("beforebegin", html);
  }

  // E4.1 (B3-28): the sports already shown under « Les plus pratiqués sur TITAN » (first visit) are not listed again beside them.
  let startersShown = new Set();
  function familyPanelHtml(f, totals) {
    const open = openFamilies.has(f);
    let ids, skipped = false;
    if (open) ids = S_().all().filter((s) => s.family === f).map((s) => s.id).sort((a, b) => S_().label(a).localeCompare(S_().label(b), "fr"));
    else {
      const shown = (id) => { if (!startersShown.has(id)) return false; skipped = true; return true; };
      ids = S_().POPULAR.filter((id) => window.SPORTS_CONFIG?.[id] && S_().familyOf(id) === f && !shown(id));
      for (const s of S_().all().sort((a, b) => (window.SPORTS_CONFIG[a.id]?.sortOrder ?? 999) - (window.SPORTS_CONFIG[b.id]?.sortOrder ?? 999)))
        if (s.family === f && ids.length < 8 && !ids.includes(s.id) && !shown(s.id)) ids.push(s.id);
    }
    const chip = (id) => `<button type="button" class="seance-chip sp-sport" data-sport="${esc(id)}">${icon(S_().iconOf(id))}<span>${esc(S_().label(id))}</span></button>`;
    let body;
    if (open) {
      // Every sport of the family, alphabetical, under its initial: a list one can run a finger down.
      const groups = new Map();
      for (const id of ids) {
        const letter = S_().norm(S_().label(id)).charAt(0).toUpperCase() || "#";
        if (!groups.has(letter)) groups.set(letter, []);
        groups.get(letter).push(id);
      }
      body = [...groups].map(([letter, list]) => `<div class="sp-letter-group"><span class="sp-letter" aria-hidden="true">${esc(letter)}</span><div class="sp-sports">${list.map(chip).join("")}</div></div>`).join("");
    } else body = `<div class="sp-sports">${ids.map(chip).join("")}</div>`;
    return `<div class="sp-panel" role="tabpanel" id="family-${esc(f)}" aria-labelledby="family-tab-${esc(f)}" data-family="${esc(f)}"${open ? ' data-open="true"' : ""}>
      <p class="sp-panel-head asc-small">${open ? `Les ${totals[f]} sports, de A à Z` : skipped ? `D’autres sports sur ${totals[f]}` : totals[f] > ids.length ? `Les plus pratiqués sur ${totals[f]}` : `${totals[f]} sport${totals[f] > 1 ? "s" : ""}`}</p>
      ${body}
      ${totals[f] > 8 ? `<button type="button" class="seance-chip seance-chip-more" data-family-more="${esc(f)}" aria-expanded="${open}" aria-controls="family-${esc(f)}">${open ? "Réduire" : `Voir les ${totals[f]} sports`}</button>` : ""}</div>`;
  }

  function pickHtml() {
    const recents = recentSports();
    const last3 = recents.slice(0, 3);
    const favorites = (window.state?.user?.favoriteSports || []).filter((id) => window.SPORTS_CONFIG?.[id]);
    const mine = [...new Set([...recents.map((l) => l.sport), ...favorites])].slice(0, 8);
    const lastOf = new Map(recents.map((l) => [l.sport, l]));
    // (the day of the last session is said by « Refaire », just under)
    const counts = new Map();
    for (const l of P().activeLogs(window.state?.history || [])) counts.set(l.sport, (counts.get(l.sport) || 0) + 1);
    const routines = (window.state?.user?.gymRoutines || []).slice(0, 6);
    const fams = Object.keys(S_().FAMILY_LABEL);
    const totals = familyTotals();
    if (!fams.includes(pickFamily)) pickFamily = recents[0] && fams.includes(S_().familyOf(recents[0].sport)) ? S_().familyOf(recents[0].sport) : fams[0];
    const all = S_().all().length;
    const tile = (id) => {
      const last = lastOf.get(id), n = counts.get(id) || 0, fav = favorites.includes(id);
      return `<button type="button" class="seance-chip sp-tile" data-sport="${esc(id)}" data-family="${esc(S_().familyOf(id))}">
        <span class="sp-tile-icon">${icon(S_().iconOf(id))}</span>
        <span class="sp-tile-text"><strong>${esc(S_().label(id))}</strong><small>${last ? `${n} séance${n > 1 ? "s" : ""}${fav ? " · favori" : ""}` : fav ? "Favori" : esc(S_().FAMILY_LABEL[S_().familyOf(id)])}</small></span></button>`;
    };
    // A first visit has no sport of its own yet: the most practised ones, all families together, take that place.
    const starters = mine.length ? [] : S_().POPULAR.filter((id) => window.SPORTS_CONFIG?.[id]).slice(0, 12);
    startersShown = new Set(starters);
    // The lime field asks one question and holds the one action: the search. On a wide screen « mine » and « every sport » sit side by side.
    return `
      <header class="asc-page-head seance-field"><div><div class="seance-heading"><h1 tabindex="-1" data-pick-title>Nouvelle séance</h1><nav class="asc-subnav" data-subnav></nav></div>${modeHtml()}</div>
      <div class="seance-search">
        <label class="sr-only" for="sport-q">Rechercher un sport</label>
        <span class="seance-search-icon">${icon("search")}</span>
        <input id="sport-q" class="asc-input" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="Rechercher un sport…" value="${esc(S.query)}" aria-autocomplete="list" aria-controls="sport-results">
      </div></header>
      ${outingHtml()}
      <div id="sport-results" class="seance-results"></div>
      ${liveEntryHtml()}
      ${queueHtml()}
      <div class="seance-pick${mine.length || starters.length || last3.length || routines.length ? " has-mine" : ""}"><div class="seance-pick-mine">
      ${starters.length ? `<section class="asc-section"><div class="asc-section-head"><h2>Les plus pratiqués sur TITAN</h2></div><div class="sp-mine">${starters.map(tile).join("")}</div></section>` : ""}
      ${mine.length ? `<section class="asc-section"><div class="asc-section-head"><h2>Tes sports</h2></div><div class="sp-mine">${mine.map(tile).join("")}</div></section>` : ""}
      ${last3.length ? `<section class="asc-section"><div class="asc-section-head"><h2>Refaire</h2><span class="asc-small asc-faint">Mêmes mesures, date du jour</span></div><div class="asc-list">${last3.map((l) => {
        const m = P().minutesOf(l);
        return `<button type="button" class="asc-row" data-repeat="${esc(l.client_event_id || l.id)}"><span class="asc-row-icon">${icon("copy")}</span><span class="asc-row-main"><span class="asc-row-title">${esc(S_().label(l.sport))}</span><span class="asc-row-sub">${esc(F().relativeDay(l.date))} · ${esc(logMain(l))}${m.minutes && l.unit === "km" ? " · " + esc(F().duration(m.minutes)) : ""}</span></span>${icon("chevron")}</button>`;
      }).join("")}</div></section>` : ""}
      ${routines.length ? `<section class="asc-section"><div class="asc-section-head"><h2>Tes routines</h2></div><div class="asc-list">${routines.map((r) => `<button type="button" class="asc-row" data-routine="${esc(r.id)}"><span class="asc-row-icon">${icon("layers")}</span><span class="asc-row-main"><span class="asc-row-title">${esc(r.label)}</span><span class="asc-row-sub">${r.exercises.length} exercice${r.exercises.length > 1 ? "s" : ""}</span></span>${icon("chevron")}</button>`).join("")}</div></section>` : ""}
      </div><div class="seance-pick-all">
      <section class="asc-section"><div class="asc-section-head"><h2>Par famille</h2><span class="asc-small asc-muted">${all} sports</span></div>
        <div class="sp-fams" role="tablist" aria-label="Familles de sports">${fams.map((f) => `<button type="button" role="tab" class="sp-fam" id="family-tab-${esc(f)}" data-family-tab="${esc(f)}" data-family="${esc(f)}" aria-selected="${f === pickFamily}" aria-controls="family-${esc(f)}" tabindex="${f === pickFamily ? 0 : -1}">${icon(S_().FAMILY_ICON[f])}<span>${esc(S_().FAMILY_LABEL[f])}</span><small>${totals[f] || 0}</small></button>`).join("")}</div>
        <div class="seance-families">${familyPanelHtml(pickFamily, totals)}</div>
      </section></div></div>`;
  }

  /* What was typed, found in the name of the sport: the match is marked. Accents and case are ignored, one character for one. */
  const fold = (text) => Array.from(String(text)).map((c) => { const n = c.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase(); return n.length === 1 ? n : c.toLowerCase(); });
  function marked(label, query) {
    const chars = Array.from(String(label)), hay = fold(label).join(""), needle = fold(query.trim()).join("");
    const at = needle ? hay.indexOf(needle) : -1;
    if (at < 0 || hay.length !== chars.length) return esc(label);
    return `${esc(chars.slice(0, at).join(""))}<mark>${esc(chars.slice(at, at + needle.length).join(""))}</mark>${esc(chars.slice(at + needle.length).join(""))}`;
  }
  const RESULT_LIMIT = 40; // B1 § 6.3 and § 10.5: up to 40 sports, the arrows still go through every one
  let activeResult = -1;
  function resultsHtml() {
    activeResult = -1;
    if (!S.query.trim()) return "";
    const list = S_().search(S.query, { limit: RESULT_LIMIT });
    if (!list.length) return `<div class="sig-empty sp-none">${icon("search")}<h2>Aucun sport ne correspond à « ${esc(S.query.trim())} »</h2><p>Essaie un mot plus court ou une famille : endurance, force, raquette, combat. Tous les sports restent listés par famille une fois la recherche effacée.</p><button type="button" class="asc-btn asc-btn-secondary" data-act="clear-search">${icon("restore")} Effacer et voir tous les sports</button></div>`;
    const done = new Set(recentSports().map((l) => l.sport));
    const needle = fold(S.query.trim()).join("");
    // Found only with a typing slip forgiven: said in words, so a near neighbour is never taken for the sport typed (SIM-05).
    const approx = list[0].approximate === true;
    const count = list.length === RESULT_LIMIT ? `Les ${RESULT_LIMIT} premiers sports : précise pour affiner` : `${list.length} sport${list.length > 1 ? "s" : ""}`;
    return `<p class="sp-count asc-small" role="status" data-approx="${approx}">${approx ? `Aucun sport ne s’écrit « ${esc(S.query.trim())} ». Sports au nom proche : ` : ""}${count}<span class="sp-keys" aria-hidden="true">↑ ↓ pour choisir · Entrée pour ouvrir</span></p>
      <div class="asc-list sp-results" role="listbox" id="sport-list" aria-label="Sports trouvés">${list
      .map((r, i) => {
        // Found by another name (« footing » for running): say which, so the row explains itself.
        const alias = fold(r.label).join("").includes(needle) ? "" : (S_().aliasesOf(r.id) || []).find((a) => fold(a).join("").includes(needle)) || "";
        return `<button type="button" class="asc-row sp-result" role="option" aria-selected="false" id="opt-${i}" data-sport="${esc(r.id)}" data-family="${esc(r.family)}"><span class="asc-row-icon">${icon(S_().iconOf(r.id))}</span><span class="asc-row-main"><span class="asc-row-title">${marked(r.label, S.query)}</span><span class="asc-row-sub">${esc(S_().FAMILY_LABEL[r.family])} · ${esc(S_().FORMS[r.form].label.toLowerCase())}${alias ? ` · « ${esc(alias)} »` : ""}</span></span>${done.has(r.id) ? '<span class="sig-state sp-done">Déjà pratiqué</span>' : ""}${icon("chevron")}</button>`;
      })
      .join("")}</div>`;
  }
  /* The search drives the page: while something is typed the results take the place of the lists; the arrows move through them. */
  function showResults() {
    const box = document.getElementById("sport-results");
    if (!box) return;
    box.innerHTML = resultsHtml();
    const searching = !!S.query.trim();
    root.toggleAttribute("data-searching", searching);
    document.getElementById("sport-q")?.removeAttribute("aria-activedescendant");
  }
  function moveResult(step) {
    const options = [...root.querySelectorAll("#sport-results [role=option]")];
    if (!options.length) return;
    activeResult = activeResult < 0 ? (step > 0 ? 0 : options.length - 1) : (activeResult + step + options.length) % options.length;
    options.forEach((o, i) => o.setAttribute("aria-selected", String(i === activeResult)));
    document.getElementById("sport-q")?.setAttribute("aria-activedescendant", options[activeResult].id);
    options[activeResult].scrollIntoView({ block: "nearest" });
  }

  function whenHtml() {
    const at = performedAt();
    const old = at && E().isHistorical(at.getTime());
    return `<section class="seance-block" aria-labelledby="w-title"><h2 id="w-title" class="seance-label">Quand</h2>
      <div class="asc-seg seance-when" role="group" aria-label="Moment de la séance">
        ${[["now", "Maintenant"], ["yesterday", "Hier"], ["other", "Autre jour"]].map(([k, l]) => `<button type="button" data-when="${k}" aria-pressed="${S.when === k}">${l}</button>`).join("")}
      </div>
      ${S.when !== "now" ? `<div class="asc-form-grid seance-when-fields">${S.when === "other" ? `<label class="asc-field"><span>Date</span><input class="asc-input" type="date" data-k="date" value="${esc(S.date)}" max="${F().dateKey(new Date())}"></label>` : ""}<label class="asc-field"><span>Heure</span><input class="asc-input" type="time" data-k="time" value="${esc(S.time)}"></label></div>` : ""}
      ${old ? `<p class="asc-note warn">${icon("info")}<span>${window.TitanData?.rulesV300?.() ? "Cette séance date de plus de 30 jours : elle rejoindra ton historique, tes statistiques et tes records, sans XP ni progression d’aventure." : "Cette séance date de plus de 30 jours : elle reste sur cet appareil, sans XP. Le serveur ne l’a pas encore acceptée ; elle partira d’elle-même dès qu’il le pourra."}</span></p>` : ""}
    </section>`;
  }

  function durationHtml(label = "Durée", optional = false, seconds = false) {
    return `<div class="asc-field"><span>${label}${optional ? ' <small class="asc-faint">facultatif</small>' : ""}</span>
      <div class="seance-duration${seconds ? " has-seconds" : ""}"><label><input class="asc-input" inputmode="numeric" type="number" min="0" max="24" step="1" data-k="durH" value="${esc(S.durH)}" placeholder="0" aria-label="Heures"><span>h</span></label>
      <label><input class="asc-input" inputmode="numeric" type="number" min="0" max="59" step="1" data-k="durM" value="${esc(S.durM)}" placeholder="00" aria-label="Minutes"><span>min</span></label>
      ${seconds ? `<label><input class="asc-input" inputmode="numeric" type="number" min="0" max="59" step="1" data-k="durS" value="${esc(S.durS)}" placeholder="00" aria-label="Secondes"><span>s</span></label>` : ""}
      <button type="button" class="asc-btn asc-btn-secondary asc-btn-sm seance-chrono-apply" data-chrono-apply hidden>${icon("timer")} Reporter le chrono</button></div></div>`;
  }

  function setsEditor(kind) {
    const moves = kind === "bodyweight";
    const list = S.exercises;
    return `<section class="seance-block"><div class="asc-between"><h2 class="seance-label">${moves ? "Mouvements" : "Exercices"}</h2>
        ${!moves ? `<div class="asc-row-flex">${(window.state?.user?.gymRoutines || []).length ? `<button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" data-act="load-routine">${icon("layers")} Routine</button>` : ""}${list.length ? `<button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" data-act="save-routine">${icon("download")} Mémoriser</button>` : ""}</div>` : ""}</div>
      <datalist id="ex-names">${[...new Set([...(moves ? COMMON_MOVES : COMMON_EXERCISES), ...historyExercises()])].map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
      <div class="seance-exercises">${list
        .map((e, i) => {
          const hold = e.kind === "hold";
          const volume = e.sets.reduce((n, s) => n + (num(s.weight) || 0) * (num(s.reps) || 0), 0);
          return `<article class="seance-ex" aria-label="${esc(e.name || "Exercice")}">
            <div class="seance-ex-head">
              <input class="asc-input seance-ex-name" list="ex-names" data-k="exercises.${i}.name" value="${esc(e.name)}" placeholder="${moves ? "Mouvement" : "Exercice"}" aria-label="Nom">
              <button type="button" class="asc-btn asc-btn-ghost asc-btn-icon" data-act="del-ex" data-i="${i}" aria-label="Retirer l’exercice">${icon("trash")}</button>
            </div>
            <div class="seance-ex-meta">
              <input class="asc-input" data-k="exercises.${i}.variant" value="${esc(e.variant || "")}" placeholder="${moves ? "Variante (strict, assisté, lesté…)" : "Variante (barre, haltères, machine…)"}" aria-label="Variante">
              ${moves ? `<div class="asc-seg" role="group" aria-label="Type"><button type="button" data-act="kind" data-i="${i}" data-kind="bodyweight" aria-pressed="${!hold}">Répétitions</button><button type="button" data-act="kind" data-i="${i}" data-kind="hold" aria-pressed="${hold}">Maintien</button></div>` : ""}
            </div>
            <div class="seance-sets" role="table" aria-label="Séries">
              <div class="seance-set seance-set-head" role="row"><span role="columnheader">#</span><span role="columnheader">${moves ? "Lest kg" : "kg"}</span><span role="columnheader">${hold ? "secondes" : "rép."}</span>${hold ? "<span></span>" : '<span role="columnheader">RIR</span>'}<span></span></div>
              ${e.sets
                .map(
                  (s, j) => `<div class="seance-set" role="row"><span class="asc-faint" role="cell">${j + 1}</span>
                <input class="asc-input" role="cell" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" data-k="exercises.${i}.sets.${j}.weight" value="${esc(s.weight ?? "")}" placeholder="${moves ? "0" : "kg"}" aria-label="Charge série ${j + 1}"${hintAttrs("seance-weight-hint")}>
                <input class="asc-input" role="cell" inputmode="numeric" type="number" min="1" max="${hold ? 3600 : 500}" step="1" data-k="exercises.${i}.sets.${j}.${hold ? "seconds" : "reps"}" value="${esc((hold ? s.seconds : s.reps) ?? "")}" placeholder="${hold ? "s" : "rép."}" aria-label="${hold ? "Secondes" : "Répétitions"} série ${j + 1}">
                ${hold ? "<span></span>" : `<input class="asc-input" role="cell" inputmode="numeric" type="number" min="0" max="10" step="1" data-k="exercises.${i}.sets.${j}.rir" value="${esc(s.rir ?? "")}" placeholder="—" aria-label="Répétitions en réserve série ${j + 1}">`}
                <button type="button" class="asc-btn asc-btn-ghost asc-btn-icon" data-act="del-set" data-i="${i}" data-j="${j}" aria-label="Retirer la série ${j + 1}">${icon("minus")}</button></div>`,
                )
                .join("")}
            </div>
            <div class="asc-between"><button type="button" class="asc-btn asc-btn-secondary asc-btn-sm" data-act="add-set" data-i="${i}">${icon("plus")} Série</button><span class="asc-small asc-faint" data-volume="${i}">${!moves && volume ? `Volume ${F().weight(volume)}` : ""}</span></div>
          </article>`;
        })
        .join("")}</div>
      ${list.some((e) => e.sets.length) ? `<p class="asc-small asc-faint" id="seance-weight-hint">${moves ? "Lest" : "Charge"} par série : ${esc(rangeText(0, 1000, "kg").toLowerCase())}</p>` : ""}
      <button type="button" class="asc-btn asc-btn-secondary asc-btn-block" data-act="add-ex">${icon("plus")} ${moves ? "Ajouter un mouvement" : "Ajouter un exercice"}</button>
      ${!moves ? '<p class="asc-small asc-faint">RIR : répétitions que tu aurais encore pu faire. Facultatif ; laissé vide, il reste vide.</p>' : ""}
    </section>
    <section class="seance-block">${durationHtml("Durée totale", true)}</section>`;
  }

  function historyExercises() {
    const names = new Map();
    for (const l of window.state?.history || []) for (const e of l.details?.exercises || []) if (e.name) names.set(e.name, (names.get(e.name) || 0) + 1);
    return [...names.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([n]) => n);
  }

  /* V11-09: the sport's own measures. The first 2-3 (by catalogue priority) are shown right away, the others stay in an optional section.
     A field can depend on another one (visibleWhen: field + equals/in), as in football where saves only concern the goalkeeper. */
  const extraVisible = (f) => {
    const w = f.visibleWhen;
    if (!w || !w.field) return true;
    const cur = S.extras[w.field];
    if (w.equals !== undefined) return cur === w.equals;
    if (Array.isArray(w.in)) return w.in.includes(cur);
    return true;
  };
  /* The sport contract (js/core/sport-contracts.js) keeps only the fields that describe this discipline: a historical field of the
     catalogue that does not (a cadence under freediving, a generic 1–10 score) is no longer asked, and a value already typed stays. */
  function sportMeasures(skip = []) {
    const raw = (window.SPORTS_CONFIG?.[S.sport]?.extraFields || []).filter((f) => f && f.id && ["number", "select", "checkbox", "text"].includes(f.type));
    const contract = window.TitanSportContracts;
    const all = (contract ? contract.entryFields(S.sport, raw, { values: S.extras, skip: [...new Set([...skip, ...contract.structuredKeys(S.sport)])] }) : raw.filter((f) => !skip.includes(f.id)))
      .sort((a, b) => (a.priority || 99) - (b.priority || 99));
    const shown = all.filter(extraVisible);
    const primary = shown.filter((f) => f.type !== "text" && !f.eliteOnly).slice(0, 3);
    const rest = shown.filter((f) => !primary.includes(f));
    return { primary, rest, all };
  }
  /* B2 (SIM-06): a section the athlete opened stays open when the form is drawn again; folding it keeps its values (they live in S). */
  let moreOpen = false;
  function measuresExtrasHtml(skip = [], title = "Mesures") {
    const { primary, rest } = sportMeasures(skip);
    const name = esc(S_().label(S.sport).toLowerCase());
    return `${primary.length ? `<section class="seance-block" data-primary-measures><p class="asc-eyebrow">${esc(title)} · ${name}</p><div class="asc-form-grid">${primary.map(extraField).join("")}</div></section>` : ""}
      ${rest.length ? `<details class="seance-block seance-more" data-more ${moreOpen || rest.some((f) => S.extras[f.id] !== undefined && S.extras[f.id] !== "") ? "open" : ""}><summary>Détails de ${name} <small class="asc-faint">facultatif</small></summary><div class="asc-form-grid">${rest.map(extraField).join("")}</div></details>` : ""}`;
  }
  /** Values of the visible fields only: a hidden field never leaves stale data in the session. */
  function collectExtras(skip = []) {
    const out = {};
    for (const f of sportMeasures(skip).all) {
      const v = S.extras[f.id];
      if (extraVisible(f) && v !== "" && v !== null && v !== undefined) out[f.id] = f.type === "number" && typeof v === "string" ? v.trim().replace(",", ".") : v;
    }
    return out;
  }

  function effortHtml() {
    return `<section class="seance-block" aria-labelledby="rpe-title"><div class="asc-between"><h2 id="rpe-title" class="seance-label">Ressenti <small class="asc-faint">facultatif</small></h2><span class="asc-small asc-muted" id="rpe-text">${S.rpe ? `${S.rpe}/10 · ${RPE_TEXT[S.rpe]}` : "Non renseigné"}</span></div>
          <div class="asc-scale" role="group" aria-label="Effort ressenti de 1 à 10">${Array.from({ length: 10 }, (_, i) => i + 1).map((n) => `<button type="button" data-rpe="${n}" aria-pressed="${S.rpe === n}" aria-label="${n}, ${RPE_TEXT[n]}">${n}</button>`).join("")}</div>
          <p class="asc-small asc-faint">${window.TitanData?.rulesV300?.() ? "L’intensité ajuste ton XP : 1 minute d’effort modéré ≈ 10 XP." : "L’intensité reste dans ton journal ; l’XP est calculée par le serveur."}</p>
        </section>`;
  }

  function measuresHtml() {
    const form = S_().formOf(S.sport);
    if (form === "distance") {
      const mode = S_().paceMode(S.sport);
      return `<section class="seance-block"><div class="seance-big">
          <label class="asc-field"><span>Distance</span><div class="seance-unit"><input class="asc-input seance-input-big" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" data-k="distance" value="${esc(S.distance)}" placeholder="0,0"${hintAttrs("seance-distance-hint")}><span>km</span></div><small class="asc-faint" id="seance-distance-hint">${esc(rangeText(0, 1000, "km"))} Distance inconnue ? Laisse vide et indique la durée.</small></label>
          ${durationHtml("Durée", false, true)}
        </div>
        <p class="seance-derived asc-small" id="derived" aria-live="polite"></p>
        ${S_().hasElevation(S.sport) ? `<label class="asc-field seance-elev"><span>Dénivelé positif <small class="asc-faint">facultatif</small></span><div class="seance-unit"><input class="asc-input" inputmode="numeric" type="number" min="0" max="12000" step="1" data-k="elevation" value="${esc(S.elevation)}" placeholder="0"><span>m</span></div></label>` : ""}
        ${gpxImportHtml()}
        ${S.gpx ? window.TitanGpxView?.render(S.gpx, { preview: true, download: localGpxOriginal?.draft === S }) || "" : ""}
        <input type="hidden" data-mode="${mode}">
      </section>
      ${effortHtml()}
      ${measuresExtrasHtml(["elevation", "avg_speed", "avg_pace", "distance"])}`;
    }
    if (form === "swim")
      return `<section class="seance-block"><div class="seance-big">
          <label class="asc-field"><span>Distance nagée</span><div class="seance-unit"><input class="asc-input seance-input-big" inputmode="numeric" type="number" min="0" max="20000" step="25" data-k="meters" value="${esc(S.meters)}" placeholder="0"><span>m</span></div></label>
          ${durationHtml("Durée", false, true)}
        </div>
        <p class="seance-derived asc-small" id="derived" aria-live="polite"></p>
        <div class="asc-field"><span>Bassin</span><div class="asc-seg" role="group" aria-label="Bassin">${[["25", "25 m"], ["50", "50 m"], ["open", "Eau libre"]].map(([k, l]) => `<button type="button" data-pool="${k}" aria-pressed="${S.pool === k}">${l}</button>`).join("")}</div></div>
      </section>
      ${measuresExtrasHtml(["pool", "distance"])}`;
    if (form === "strength") return `${setsEditor("strength")}${measuresExtrasHtml(["sets", "reps", "top_load", "volume"], "Précisions")}`;
    if (form === "bodyweight") return `${setsEditor("bodyweight")}${measuresExtrasHtml(["sets", "best_set", "reps"], "Précisions")}`;
    if (form === "climbing") {
      const c = S.climbing;
      const systems = GRADE_SYSTEMS[c.discipline] || GRADE_SYSTEMS.Bloc;
      return `<section class="seance-block">${durationHtml()}</section>
      <section class="seance-block">
        <div class="asc-form-grid">
          <div class="asc-field"><span>Discipline</span><div class="asc-seg" role="group" aria-label="Discipline">${["Bloc", "Voie"].map((d) => `<button type="button" data-climb="discipline" data-v="${d}" aria-pressed="${c.discipline === d}">${d}</button>`).join("")}</div></div>
          <div class="asc-field"><span>Lieu</span><div class="asc-seg" role="group" aria-label="Lieu">${["Salle", "Extérieur"].map((d) => `<button type="button" data-climb="location" data-v="${d}" aria-pressed="${c.location === d}">${d}</button>`).join("")}</div></div>
        </div>
        <div class="asc-form-grid">
          <label class="asc-field"><span>Système de cotation</span><select data-k="climbing.system">${systems.map((s) => `<option ${c.system === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
          ${c.discipline === "Voie" ? `<label class="asc-field"><span>Assurage</span><select data-k="climbing.belay"><option value="">—</option>${["Tête", "Moulinette", "Auto-assurage"].map((b) => `<option ${c.belay === b ? "selected" : ""}>${b}</option>`).join("")}</select></label>` : ""}
        </div>
        <div class="asc-form-grid">
          <label class="asc-field"><span>Essais</span><input class="asc-input" inputmode="numeric" type="number" min="0" max="500" data-k="climbing.attempts" value="${esc(c.attempts)}" placeholder="—"></label>
          <label class="asc-field"><span>Réussites</span><input class="asc-input" inputmode="numeric" type="number" min="0" max="500" data-k="climbing.successes" value="${esc(c.successes)}" placeholder="—"></label>
          <label class="asc-field"><span>Meilleure réussie</span><input class="asc-input" data-k="climbing.best" value="${esc(c.best)}" placeholder="${c.system === "V-scale bloc" ? "V4" : c.system === "Français voie" ? "6b+" : "6A"}" autocapitalize="characters"></label>
        </div>
        <p class="asc-small asc-faint">Les cotations restent comparées dans leur système et leur contexte : un 6A en bloc n’est pas un 6a en voie.</p>
      </section>${measuresExtrasHtml(["attempts", "successful_routes", "routes", "grade_max", "max_done", "max_tried"], "Précisions")}`;
    }
    const unit = S_().unitOf(S.sport);
    return `<section class="seance-block"><div class="seance-big">${!["min", "h"].includes(unit) ? `<label class="asc-field"><span>Valeur</span><div class="seance-unit"><input class="asc-input seance-input-big" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" data-k="value" value="${esc(S.value)}" placeholder="0"${hintAttrs("seance-value-hint")}><span>${esc(unit)}</span></div><small class="asc-faint" id="seance-value-hint">${esc(rangeText(0, null, unit))}</small></label>` : ""}${durationHtml()}</div></section>
      ${measuresExtrasHtml()}`;
  }

  /* B2 (SIM-09): the import is shown before anything is saved — the sport, the kind of file, its date, its time in movement and its
     distance when the file holds them; what it does not hold is said, never filled in. The file picker itself sits in the ways of the
     sport (intentsHtml); a correction of a refused session, which has no ways, keeps it here. */
  function gpxImportHtml() {
    const picker = S.replaces ? `<label class="asc-btn asc-btn-secondary asc-btn-sm">${icon("upload")} Importer un GPX<input type="file" accept=".gpx,application/gpx+xml" data-gpx hidden></label>` : "";
    const g = S.gpx;
    if (!g) return picker ? `<div class="seance-gpx">${picker}<span class="asc-small asc-faint">Distance, temps et altitude sont lus uniquement lorsqu’ils existent dans le fichier.</span></div>` : "";
    const timed = g.movingMinutes > 0;
    const start = g.start ? new Date(g.start) : null;
    const kind = g.kind === "recorded" ? "Trace enregistrée, horodatée" : g.kind === "route" ? (g.routeType === "planned_route" ? "Itinéraire prévu, sans temps" : "Trace sans horodatage") : "Trace à l’horodatage incomplet";
    const noTime = g.timing === "missing" || g.kind === "route" ? "Ce GPX n’a pas d’horodatage" : "L’horodatage de ce GPX est incomplet ou incohérent";
    const fact = (k, dt, dd, missing) => `<div data-gpx-fact="${k}"${missing ? ' data-missing="true"' : ""}><dt>${dt}</dt><dd>${esc(dd)}</dd></div>`;
    return `<section class="seance-gpx seance-gpx-sum" data-gpx-summary tabindex="-1" aria-labelledby="gpx-sum-title">${picker}
      <h3 id="gpx-sum-title" class="seance-label">Aperçu de l’import, avant enregistrement</h3>
      <dl class="seance-gpx-facts">
        ${fact("sport", "Sport", S_().label(S.sport))}
        ${fact("kind", "Fichier", kind)}
        ${fact("date", "Date", start && !Number.isNaN(start.getTime()) ? start.toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Non fournie", !start)}
        ${fact("moving", "Durée en mouvement", timed ? F().duration(g.movingMinutes) : "Non fournie", !timed)}
        ${fact("distance", "Distance", Number.isFinite(g.distanceKm) ? F().distance(g.distanceKm) : "Non fournie", !Number.isFinite(g.distanceKm))}
        ${Number.isFinite(g.ascent) && g.ascent !== null ? fact("ascent", "Dénivelé positif", `${g.ascent} m`) : ""}
      </dl>
      ${timed ? "" : `<p class="asc-small seance-gpx-notime" data-gpx-notime>${icon("info")}<span>${noTime} : TITAN n’en tire ni durée ni date et ne remplit pas le champ Durée.</span></p>`}
      <p class="asc-small asc-muted">Trace importée : ${esc(F().distance(g.distanceKm))}${timed ? `, ${esc(F().duration(g.movingMinutes))} en mouvement` : ""}${g.ascent ? `, +${g.ascent} m` : ""}. Le tracé GPS n’est pas conservé. Ces chiffres remplissent le formulaire et restent modifiables ; rien n’est enregistré avant « Enregistrer ».</p></section>`;
  }

  /* B2 C2-17: a field typed as text (SIM-06) lost the range its number field showed; the range is said again in the field's help,
     read with the field (aria-describedby), from the very bounds the number field carried. Nothing more is validated. */
  const bound = (b) => F().number(b, Number(b) % 1 ? (String(b).split(".")[1].length > 1 ? 2 : 1) : 0);
  const hasBound = (b) => b !== undefined && b !== null && b !== "" && Number.isFinite(Number(b));
  function rangeText(min, max, unit) {
    const u = unit ? ` ${unit}` : "";
    if (hasBound(min) && hasBound(max)) return `Entre ${bound(min)} et ${bound(max)}${u}.`;
    if (hasBound(min)) return `${bound(min)}${u} au moins.`;
    if (hasBound(max)) return `${bound(max)}${u} au plus.`;
    return "";
  }
  const hintAttrs = (id) => (id ? ` aria-describedby="${id}" data-hint="${id}"` : "");

  function extraField(f) {
    const v = S.extras[f.id] ?? "";
    const label = esc(f.label || f.id) + (f.unit ? ` <small class="asc-faint">${esc(f.unit)}</small>` : "");
    if (f.type === "select") return `<label class="asc-field"><span>${label}</span><select data-k="extras.${esc(f.id)}"><option value="">—</option>${(f.options || []).map((o) => `<option ${v === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`;
    if (f.type === "checkbox") return `<label class="asc-field seance-check"><input type="checkbox" data-k="extras.${esc(f.id)}" ${v ? "checked" : ""}><span>${label}</span></label>`;
    // B2 (SIM-06): a decimal is typed with a comma or a point (a number field of the browser dropped the comma: « 5,2 » became 52);
    // the unit sits against the field.
    if (f.type === "number") {
      const range = rangeText(f.min, f.max, f.unit), hint = range ? `seance-extra-hint-${esc(f.id)}` : "";
      const input = `<input class="asc-input" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" data-k="extras.${esc(f.id)}" value="${esc(v)}"${hintAttrs(hint)}>`;
      return `<label class="asc-field"><span>${esc(f.label || f.id)}</span>${f.unit ? `<div class="seance-unit">${input}<span>${esc(f.unit)}</span></div>` : input}${hint ? `<small class="asc-faint" id="${hint}">${esc(range)}</small>` : ""}</label>`;
    }
    return `<label class="asc-field"><span>${label}</span><input class="asc-input" maxlength="120" data-k="extras.${esc(f.id)}" value="${esc(v)}"></label>`;
  }

  const isFavorite = (sport) => (window.state?.user?.favoriteSports || []).includes(sport);
  function favoriteHtml() {
    const on = isFavorite(S.sport), label = S_().label(S.sport);
    return `<button type="button" class="asc-btn asc-btn-ghost asc-btn-icon seance-fav" data-act="favorite" aria-pressed="${on}" aria-label="${esc(`${on ? "Retirer" : "Ajouter"} ${label} ${on ? "des" : "aux"} favoris`)}">${icon("star")}</button>`;
  }
  const ago = (ms) => {
    const min = Math.max(0, Math.round((Date.now() - ms) / 60000));
    return min < 1 ? "à l’instant" : min < 60 ? `il y a ${min} min` : min < 1440 ? `il y a ${Math.floor(min / 60)} h` : min < 2880 ? "hier" : `il y a ${Math.floor(min / 1440)} jours`;
  };
  /* Nothing typed yet: no measure, no exercise named, no file. */
  const pristine = () => !S.distance && !S.meters && !S.value && !S.durH && !S.durM && !S.durS && !S.gpx
    && !S.exercises.some((e) => String(e.name || "").trim() || (e.sets || []).some((x) => x.weight || x.reps || x.seconds));
  /* A draft found on the device is said, with the way out: starting again from an empty form. */
  function resumeHtml() {
    if (!resumed) return "";
    return `<section class="seance-resume" data-resume aria-label="Brouillon repris">${icon("restore")}<p><strong>Brouillon repris</strong><span>Modifié ${esc(ago(resumed.at))}. Vérifie la date et les mesures.</span></p><button type="button" class="asc-btn asc-btn-secondary asc-btn-sm" data-act="discard-draft">Repartir de zéro</button></section>`;
  }
  /* The last session of this sport, as a reference and a shortcut: the same measures, dated now. */
  const lastOfSport = () => recentSports().find((l) => l.sport === S.sport) || null;
  function lastHtml() {
    const l = !resumed && pristine() ? lastOfSport() : null;
    if (!l) return "";
    const m = P().minutesOf(l);
    return `<div class="seance-last" data-last><p><span>Dernière séance</span><strong>${esc(F().relativeDay(l.date))} · ${esc(logMain(l))}${m.minutes && l.unit === "km" ? " · " + esc(F().duration(m.minutes)) : ""}</strong></p><button type="button" class="asc-btn asc-btn-secondary asc-btn-sm" data-act="repeat-last">${icon("copy")} Reprendre</button></div>`;
  }
  /* B2 (SIM-07): « Refaire » takes the measures of a past session as a starting point, dated now. The past session stays shown as a
     reference of its own, apart from the fields; its id, its GPS trace, its XP, its note and its time are never carried over. */
  function repeatRef(l) {
    const d = new Date(l.date), m = P().minutesOf(l);
    const parts = [logMain(l)];
    if (m.minutes && l.unit === "km") parts.push(F().duration(m.minutes));
    if (Number(l.details?.elevation) > 0) parts.push(`D+ ${Number(l.details.elevation)} m`);
    if (Number(l.details?.bio?.rpe) > 0) parts.push(`ressenti ${Number(l.details.bio.rpe)}/10`);
    const day = Number.isNaN(d.getTime()) ? "" : `${d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} à ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
    return { day, text: parts.join(" · ") };
  }
  const repeatOf = (l) => ({ ...prefillFromLog(l), repeatOf: repeatRef(l) });
  function repeatHtml() {
    const r = S?.repeatOf;
    if (!r || typeof r !== "object") return "";
    return `<section class="seance-repeat" data-repeat-ref aria-labelledby="seance-repeat-title">${icon("copy")}<p><strong id="seance-repeat-title">${esc(r.day ? `Refaite d’après ta séance du ${r.day}` : "Refaite d’après une séance passée")}</strong><span class="seance-repeat-ref">Référence : ${esc(r.text || "—")}</span><span>Ses mesures sont reprises ci-dessous et restent modifiables. Date et heure : celles d’aujourd’hui. Ni trace GPS, ni XP, ni note ne sont recopiées.</span></p></section>`;
  }

  /* Offline is a state of the save, not an error: the session stays on the device and leaves with the network. */
  function updateNet() {
    const el = root?.querySelector("[data-net]");
    if (!el) return;
    el.hidden = navigator.onLine;
    el.textContent = navigator.onLine ? "" : "Hors ligne : la séance sera gardée sur cet appareil et partira au retour du réseau.";
  }

  /* V1.6.1 « Corriger et renvoyer »: the form holds the fields of a session the server refused. Saving replaces that refused entry. */
  const replacedItem = () => (S?.replaces ? (window.TitanQueue?.list?.() || []).find((i) => i.key === S.replaces) : null) || null;
  function correctionHtml() {
    const item = replacedItem();
    if (!item || !window.TitanSyncState?.replaceable(item)) return "";
    return `<p class="asc-note err seance-correction" data-correction>${icon("alert")}<span><strong>Correction d’une séance refusée.</strong> ${esc(item.reason ? `Motif : ${item.reason}. ` : "")}L’enregistrer remplace la séance refusée, sans doublon.</span></p>`;
  }
  function correctionOf(log) {
    const d = new Date(log.date);
    if (Number.isNaN(d.getTime())) return {};
    return { when: "other", date: F().dateKey(d), time: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`, note: String(log.details?.note || "") };
  }
  function formHtml() {
    const t = timer();
    const fam = S_().familyOf(S.sport);
    return `
      <header class="asc-page-head seance-head" data-family="${esc(fam)}">
        <button type="button" class="asc-btn asc-btn-ghost asc-btn-icon" data-act="back" aria-label="Changer de sport">${icon("chevronLeft")}</button>
        <div class="seance-head-main"><h1 class="seance-title" tabindex="-1" data-form-title>${esc(S_().label(S.sport))}</h1>
          <p class="seance-contract">${icon(S_().FAMILY_ICON[fam])}<span>${esc(S_().FAMILY_LABEL[fam])} · ${esc(S_().FORMS[S_().formOf(S.sport)].label.toLowerCase())}</span></p></div>
        ${favoriteHtml()}
      </header>
      ${outingHtml()}
      ${(intentsMarkup = intentsHtml())}
      ${resumeHtml()}
      ${repeatHtml()}
      ${correctionHtml()}
      ${lastHtml()}
      <div class="seance-chrono"${t.started || elapsedMs(t) || S.replaces || outing() || openLive() ? "" : " hidden"} data-running="${!!t.started}">
        <span class="asc-num seance-chrono-time" id="chrono" aria-live="off">00:00</span>
        <button type="button" class="asc-btn asc-btn-secondary asc-btn-sm" data-act="chrono">${icon(t.started ? "pause" : "play")}${t.started ? "Pause" : elapsedMs(t) ? "Reprendre" : "Chrono"}</button>
        ${elapsedMs(t) ? `<button type="button" class="asc-btn asc-btn-ghost asc-btn-sm" data-act="chrono-reset" aria-label="Remettre le chrono à zéro">${icon("restore")}</button>` : ""}
      </div>
      <div class="seance-form">
        ${whenHtml()}
        ${measuresHtml()}
        ${S_().formOf(S.sport) === "distance" ? "" : effortHtml()}
        <section class="seance-block"><label class="asc-field"><span>Note <small class="asc-faint">facultatif</small></span><textarea data-k="note" maxlength="2000" placeholder="Un repère pour plus tard : sensations, parcours, partenaire…">${esc(S.note)}</textarea></label></section>
        ${modeHtml(true)}
      </div>
      <div class="seance-bar" role="region" aria-label="Enregistrer">
        <p class="asc-small seance-net" data-net hidden></p>
        <p id="seance-status" class="asc-small seance-status" role="status"></p>
        <div class="seance-bar-preview" id="preview" aria-live="polite"></div>
        <button type="button" class="asc-btn asc-btn-primary seance-save" data-act="save">${icon("check")} Enregistrer</button>
      </div>`;
  }

  function render() {
    if (!root) return;
    const oldSport = root.querySelector("[data-hub-sport]")?.value;
    if (oldSport) hubSport = oldSport;
    const focusSelector = hubOpen && ["[data-hub-query]", ...importSports().map(s => `[data-hub-choice="${s.id}"]`), "[data-hub-gpx]", "[data-hub-garmin]", '[data-act="hub"]', '[data-act="manual"]', '[data-act="resume"]', "[data-hub-title]"]
      .find(selector => document.activeElement?.matches(selector));
    root.innerHTML = hubOpen ? hubHtml() : S.step === "pick" ? pickHtml() : formHtml();
    if (hubOpen) {
      window.titanShell?.refresh();
      if (focusSelector) (root.querySelector(focusSelector) || root.querySelector("[data-hub-title]"))?.focus({preventScroll:true});
      return;
    }
    root.removeAttribute("data-searching");
    if (S.step === "pick") {
      showResults();
      window.titanShell?.refresh();
    } else {
      updateDerived();
      updateNet();
      tick();
    }
  }

  function updateDerived() {
    const form = S_().formOf(S.sport);
    const d = document.getElementById("derived");
    const dur = duration();
    if (d) {
      if (form === "distance") {
        const km = num(S.distance);
        d.textContent = km > 0 && dur ? (S_().paceMode(S.sport) === "pace" ? `Allure moyenne ${F().pace(km, dur)}` : `Vitesse moyenne ${F().speed(km, dur)}`) : "";
      } else if (form === "swim") {
        const m = num(S.meters);
        if (m > 0 && dur) {
          const sec = Math.round((dur * 60) / (m / 100));
          d.textContent = `Allure ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")} /100 m`;
        } else d.textContent = "";
      }
    }
    document.querySelectorAll("[data-volume]").forEach((el) => {
      const e = S.exercises[Number(el.dataset.volume)];
      const vol = e ? e.sets.reduce((n, s) => n + (num(s.weight) || 0) * (num(s.reps) || 0), 0) : 0;
      el.textContent = vol && S_().formOf(S.sport) === "strength" ? `Volume ${F().weight(vol)}` : "";
    });
    const p = document.getElementById("preview");
    if (p) {
      const b = build();
      const rpeText = document.getElementById("rpe-text");
      if (rpeText) rpeText.textContent = S.rpe ? `${S.rpe}/10 · ${RPE_TEXT[S.rpe]}` : "Non renseigné";
      if (S.gpx && (S.gpx.kind !== "recorded" || !(S.gpx.movingMinutes > 0))) p.innerHTML = `<strong>Itinéraire</strong><span>aucune activité ni XP</span>`;
      else if (b.at && E().isHistorical(b.at.getTime())) p.innerHTML = `<strong>Historique</strong><span>sans XP</span>`;
      else if (b.val > 0) {
        const e = E().effort({ sport: S.sport, profile: S_().profileOf(S.sport), unit: b.unit, val: b.val, details: b.data });
        p.innerHTML = window.TitanData?.rulesV300?.()
          ? `<strong>≈ ${F().number(e.xp)} XP</strong><span>${F().duration(e.minutes)}${e.estimated ? " estimées" : ""}${S.rpe ? ` · RPE ${S.rpe}` : ""}</span>`
          : `<strong>${F().duration(e.minutes)}${e.estimated ? " estimées" : ""}</strong><span>XP calculée par le serveur${S.rpe ? ` · RPE ${S.rpe}` : ""}</span>`;
      } else p.innerHTML = `<strong>${esc(S_().label(S.sport))}</strong>`;
    }
  }

  function tick() {
    const el = document.getElementById("chrono");
    if (!el) return;
    const t = timer();
    const sec = Math.floor(elapsedMs(t) / 1000);
    const h = Math.floor(sec / 3600);
    el.textContent = `${h ? h + ":" : ""}${String(Math.floor((sec % 3600) / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
    document.querySelectorAll("[data-chrono-apply]").forEach((b) => (b.hidden = sec < 30));
  }

  /* ---------- Actions ---------- */
  /* Picker → form is one step of browser history: the Back button (or gesture) returns to the list of sports instead of leaving
     the page. `step: false` is for a form opened by a link or at start-up, where the address is only corrected. */
  function choose(sport, prefill, { step = true } = {}) {
    if (!window.SPORTS_CONFIG?.[sport]) return;
    invalidateGpx();
    localGpxOriginal = null;
    hubOpen = false;
    resumed = null;
    moreOpen = false;
    directOpen = false;
    S = { ...fresh(sport), ...(prefill || {}) };
    if (S_().formOf(sport) === "strength" && !S.exercises.length) S.exercises = [{ name: "", variant: "", kind: "weighted", sets: [{ weight: "", reps: "", rir: "" }] }];
    if (S_().formOf(sport) === "bodyweight" && !S.exercises.length) S.exercises = [{ name: "", variant: "", kind: "bodyweight", sets: [{ weight: "", reps: "", rir: "" }] }];
    if (S_().formOf(sport) === "climbing") S.climbing.system = S.climbing.discipline === "Voie" ? "Français voie" : S.climbing.system || "Fontainebleau bloc";
    const url = `/training?sport=${encodeURIComponent(sport)}`;
    if (step && history.state?.seance !== "form") history.pushState({ seance: "form" }, "", url);
    else history.replaceState(history.state?.seance === "form" ? history.state : null, "", url);
    const hadFocus = root.contains(document.activeElement);
    render();
    persist();
    window.scrollTo({ top: 0 });
    // The chosen chip or row is gone with the list: the keyboard continues from the title of the form, not from the top of the page.
    if (hadFocus && document.activeElement === document.body) root.querySelector("[data-form-title]")?.focus({ preventScroll: true });
  }

  /* Back / Forward inside the page. Back from the form shows the picker and keeps the draft on the device (the QG and the next
     visit offer to resume it); Forward reopens the form with that draft. Nothing moves while a session is being saved. */
  function onHistory() {
    if (!booted || !S || saving || window.titanAccountTransition?.active) return;
    const sport = new URLSearchParams(location.search).get("sport");
    if (!sport) {
      if (S.step !== "form") return;
      invalidateGpx();
      localGpxOriginal = null;
      resumed = null;
      S = fresh();
      hubOpen = false;
      render();
      (root.querySelector("[data-pick-title]") || root.querySelector("[data-hub-title]"))?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
      return;
    }
    if (!window.SPORTS_CONFIG?.[sport] || (S.step === "form" && S.sport === sport)) return;
    const draft = window.TitanData.sessionDraft();
    if (draft && draft.sport === sport) {
      hubOpen = false;
      S = { ...fresh(sport), ...draft, step: "form" };
      resumed = { at: Number(draft.updatedAt) || Date.now() };
      render();
    } else choose(sport, null, { step: false });
  }

  /** TITAN LIVE: remember a saved live session so the live page settles it once the server has confirmed it. */
  function queueLiveSettlement(ownerId, eventId) {
    try {
      const key = `titan_live_settle_v1:${ownerId}`;
      const list = JSON.parse(localStorage.getItem(key) || "[]");
      if (!list.some((p) => p.eventId === eventId)) list.push({ eventId, addedAt: Date.now() });
      localStorage.setItem(key, JSON.stringify(list.slice(-30)));
    } catch { /* storage full: the session is saved, only the world reaction is skipped */ }
    // Settle right away when possible, so the world reacts without reopening /seance-live in this browser; the queued entry stays
    // as the retry (kept on any error, dropped only on a final answer by js/app/live.js).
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
      if (form === "climbing") p.climbing = { discipline: x.climbing_discipline || "Bloc", location: x.location || "Salle", system: x.grade_system || "Fontainebleau bloc", belay: x.belay || "", attempts: "", successes: "", best: "" };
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
    const minutes = b.data.duration || (b.unit === "min" ? b.val : null);
    // The refused session being corrected is not a twin of its own correction (V1.6.1).
    const replaced = replacedItem()?.payload?.details?.client_event_id;
    const history = (window.state?.history || []).filter((l) => !replaced || X_id(l) !== replaced);
    if (M?.classify) {
      const draft = { sport: S.sport, unit: b.unit, val: b.val, date: b.data.performedAt, details: { duration: minutes, hasGpx: b.data.hasGpx, gpxStats: b.data.gpxStats, gpxFingerprint: b.data.gpxFingerprint, extras: b.data.extras, live: b.data.live } };
      const m = M.classify(draft, history);
      return m?.b?.raw ? { log: m.b.raw, match: m } : null;
    }
    const twin = C?.findDuplicate?.({ sport: S.sport, date: b.data.performedAt, minutes }, history);
    return twin ? { log: twin, match: null } : null;
  }
  function duplicateQuestion(twin, m) {
    const M = window.TitanSessionMatch;
    const when = new Date(twin.date).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
    if (!m || !M) return {
      title: "Cette séance semble déjà dans ton journal",
      message: `${S_().label(twin.sport)}, ${when}${twin.details?.import_source || twin.details?.source ? " (importée)" : ""} : elle couvre au moins la moitié de cet effort.`,
      detail: "Enregistrer quand même crée une seconde séance. Si c’est le même effort, garde l’existante.",
    };
    const file = m.rule && m.rule.startsWith("Même fichier");
    const journalSource = M.SOURCES[m.b.source] || "Saisie manuelle", newSource = M.SOURCES[m.a.source] || "Saisie manuelle";
    const saved = m.b.savedAt ? `, enregistrée le ${new Date(m.b.savedAt).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "";
    const diffs = m.divergences.map((d) => `${d.label} : ${d.b} dans le journal, ${d.a} ici`).join(" · ");
    return {
      title: file ? "Ce fichier GPX est déjà dans ton journal" : m.verdict === "ambiguous" ? "Même séance ? À vérifier" : "Cette séance semble déjà dans ton journal",
      message: `Dans ton journal : ${S_().label(twin.sport)}, ${when} (${journalSource}${saved}). Cette saisie : ${newSource}. ${file ? "Le même fichier a déjà été importé." : m.rule}${m.reasons.length ? ` ${m.reasons.map((r) => M.REASONS[r]).join(" ")}` : ""}`,
      detail: `${diffs ? `${diffs}. ` : ""}Si c’est le même effort, garde l’existante : rien n’est ajouté. Si ce sont deux efforts, enregistre : ton choix est gardé avec la séance.`,
    };
  }

  async function save(btn) {
    if (saving || btn.disabled) return;
    const b = build();
    const found = !b.errors.length ? duplicateOf(b) : null;
    const twin = found?.log || null;
    if (twin && duplicateAccepted !== X_id(twin)) {
      const q = duplicateQuestion(twin, found.match);
      return window.titanShell.confirm({
        ...q,
        confirmLabel: "Ce sont deux séances",
        action: () => { duplicateAccepted = X_id(twin); },
      }).then(() => { if (duplicateAccepted === X_id(twin)) save(btn); });
    }
    if (twin && duplicateAccepted === X_id(twin)) b.data.match = { distinct_from: [...new Set([X_id(twin), twin.id].filter(Boolean).map(String))], decided_at: new Date().toISOString() };
    if (b.errors.length) {
      // Move the live message beside the field when the error has a target.
      status(b.errors[0], "err");
      const field = b.fields[0] && root.querySelector(`[data-k="${b.fields[0]}"]`);
      // B2 (SIM-06): a faulty field in a folded section opens it, so the focus and the message land on a field one can see.
      const fold = field?.closest("details:not([open])");
      if (fold) fold.open = true;
      if (field) {
        const group = field.closest(".seance-duration, .seance-unit, .asc-field, .seance-ex") || field;
        const feedback = document.getElementById("seance-status");
        if (feedback) group.after(feedback);
        field.setAttribute("aria-invalid", "true");
        field.setAttribute("aria-describedby", ["seance-status", field.dataset.hint].filter(Boolean).join(" ")); // the message, then the range (C2-17)
        field.scrollIntoView({ block: "center", behavior: "smooth" });
        field.focus({ preventScroll: true });
      }
      return;
    }
    const form = root.querySelector(".seance-form");
    const task = { controls: new Map(), labels: new Map(), busy: new Map() };
    const draft = S, submitOwner = owner(), client = window.titanClient, epoch = window.titanAccountTransition?.epoch;
    const submittedKey = draftKey(), submissionId = crypto.randomUUID();
    persist(submissionId);
    const current = () => saving === task && S === draft && owner() === submitOwner && client === window.titanClient
      && epoch === window.titanAccountTransition?.epoch && !window.titanAccountTransition?.active;
    saving = task; // Reserve before logActivity can start a durable write.
    invalidateGpx(); // A file read from before this submission cannot replace its draft.
    root.querySelectorAll("button, input, select, textarea").forEach(control => {
      task.controls.set(control, control.disabled);
      control.disabled = true;
    });
    root.querySelectorAll("label.asc-btn, label[data-intent=\"gpx\"]").forEach(label => {
      task.labels.set(label, label.getAttribute("aria-disabled"));
      label.setAttribute("aria-disabled", "true");
    });
    for (const region of [form, btn]) {
      task.busy.set(region, region.getAttribute("aria-busy"));
      region.setAttribute("aria-busy", "true");
    }
    // The existing status is in the save bar, outside the busy form and button.
    status("Enregistrement…");
    try {
      const sport = draft.sport;
      const t = timer();
      const log = await window.logActivity(sport, b.data, { quiet: true, replaces: draft.replaces || null });
      if (log) clearSubmittedDraft(submittedKey, submissionId);
      if (!current()) return;
      if (!log) throw new Error("Séance non enregistrée.");
      if (b.data.live) queueLiveSettlement(submitOwner, log.client_event_id);
      if (elapsedMs(t)) setTimer({ elapsed: 0, started: null });
      window.dispatchEvent(new CustomEvent("titan:session-stored", { detail: { ownerId: submitOwner, logId: log.client_event_id } }));
      if (!current()) return;
      const count = P().activeLogs(window.state?.history || []).length;
      if (count <= 2) window.TitanAnalytics?.track(count === 1 ? "first_session" : "second_session", { family: S_().familyOf(sport) });
      localGpxOriginal = null;
      const fromPicker = history.state?.seance === "form";
      resumed = null;
      S = fresh();
      hubOpen = false;
      // The form was one history step after the picker: step back onto it, so Back after the result leaves the page in one press.
      if (fromPicker) history.back();
      else history.replaceState(null, "", "/training");
      render();
      // The save button is gone with the form: give the result sheet a place to hand the focus back to when it closes.
      if (document.activeElement === document.body) (root.querySelector("[data-pick-title]") || root.querySelector("[data-hub-title]"))?.focus({ preventScroll: true });
      window.TitanMoment?.open(log);
    } catch (error) {
      if (!current()) return;
      status(error?.message || "Séance non enregistrée.", "err");
      window.titanShell.toast({ type: "err", title: "Séance non enregistrée", message: error?.message || "Réessaie : rien n’a été perdu, le brouillon est conservé." });
    } finally {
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

  async function onGpx(file, hubSport = null) {
    if (!file || saving) return;
    const problem = message => {
      const el = hubSport && root.querySelector("[data-hub-status]");
      if (el) el.textContent = message;
      // In the form the reason stays beside the save button, where a toast would leave (B2, SIM-09); elsewhere, the toast.
      else if (root.querySelector("#seance-status")) status(message, "warn");
      else window.titanShell.toast({ type: "warn", title: "GPX illisible", message });
    };
    if (file.name && !/\.gpx$/i.test(file.name)) return problem(`Format non pris en charge${/\.[a-z0-9]{1,8}$/i.test(file.name) ? ` (${file.name.slice(file.name.lastIndexOf(".")).toLowerCase()})` : ""}. Format attendu : un fichier GPX (.gpx). Les formats FIT et TCX ne sont pas pris en charge.`);
    if (file.size > 15 * 1024 * 1024) return problem("Le GPX doit faire moins de 15 Mo.");
    if (hubSport && S_().formOf(hubSport) !== "distance") return problem("Choisis un sport de distance pour ce GPX.");
    const draft = S, sequence = invalidateGpx();
    const requestOwner = owner(), epoch = window.titanAccountTransition?.epoch, client = window.titanClient;
    const current = () => !saving && S === draft && sequence === gpxSequence && owner() === requestOwner
      && epoch === window.titanAccountTransition?.epoch && client === window.titanClient && !window.titanAccountTransition?.active;
    if (hubSport) root.querySelector("[data-hub-status]").textContent = "Analyse du fichier…";
    let r;
    try {
      const text = await file.text();
      if (!current()) return;
      r = await analyseGpx(text);
    } catch (error) {
      if (current()) problem(error?.message || "Le fichier n’a pas pu être lu. Réessaie.");
      return;
    }
    if (!current() || !r) return;
    if (!r.ok) return problem(`${r.error} Format attendu : un fichier GPX (.gpx) exporté par ta montre ou ton application, avec une trace ou un itinéraire.`);
    if (hubSport) {
      root.querySelector("[data-hub-status]").textContent = "Fichier analysé.";
      replaceFromHub(() => {
        if (!current()) return;
        choose(hubSport);
        applyGpx(r, { file, owner: requestOwner, epoch, client });
      });
    } else applyGpx(r, { file, owner: requestOwner, epoch, client });
  }

  function durationFields(minutes) {
    if (!(minutes > 0)) return { durH: "", durM: "", durS: "" };
    const secs = Math.round(minutes * 60);
    return { durH: String(Math.floor(secs / 3600) || ""), durM: String(Math.floor((secs % 3600) / 60)), durS: String(secs % 60 || "") };
  }

  function applyGpx(r, original) {
    const previousDuration = durationFields(S.gpx?.movingMinutes);
    const hadDerivedTime = S.gpx && !S.gpxDurationEdited && Object.keys(previousDuration).every(key => S[key] === previousDuration[key]);
    if (r.movingMinutes > 0 || hadDerivedTime) {
      Object.assign(S, durationFields(r.movingMinutes));
      S.gpxDurationEdited = false;
    }
    S.gpx = r;
    localGpxOriginal = { ...original, draft: S };
    S.distance = String(r.distanceKm);
    S.elevation = r.ascent === null ? "" : String(r.ascent);
    if (r.start) {
      const d = new Date(r.start);
      S.when = "other";
      S.date = F().dateKey(d);
      S.time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    }
    render();
    persist();
    status(`GPX analysé : ${F().distance(r.distanceKm)} · ${r.points} points${r.ignoredPoints ? `, ${r.ignoredPoints} aberrants ignorés` : ""}${r.movingMinutes > 0 ? "" : " · aucune durée dans le fichier"}. Vérifie l’aperçu avant d’enregistrer.`);
    // The preview is where the eye and the keyboard go next (B2, SIM-09): the import may have started from the top of the form.
    const summary = root.querySelector("[data-gpx-summary]");
    summary?.scrollIntoView({ block: "start" });
    summary?.focus({ preventScroll: true });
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
      status("Le téléchargement du GPX original a été demandé à ton navigateur.");
    } catch {
      status("Téléchargement impossible. Réessaie ou récupère le GPX auprès de sa source.", "warn");
    } finally {
      if (url) setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  }

  let routineDialog = null;
  function routineSheet(mode) {
    if (routineDialog?.open || !S || window.titanAccountTransition?.active) return;
    const draft = S, draftOwner = owner(), client = window.titanClient, epoch = window.titanAccountTransition?.epoch;
    const current = (dialog) => routineDialog === dialog && dialog.open && !saving && S === draft
      && owner() === draftOwner && client === window.titanClient && epoch === window.titanAccountTransition?.epoch
      && !window.titanAccountTransition?.active;
    const routines = window.state?.user?.gymRoutines || [];
    const limit = window.titanIsElite?.() ? 20 : 5;
    const body = document.createElement("div");
    body.className = "asc-stack";
    const open = (title) => {
      const dialog = window.titanShell.sheet({ title, eyebrow: "Ta bibliothèque", body, onClose: () => {
        if (routineDialog === dialog) routineDialog = null;
      } });
      routineDialog = dialog;
      return dialog;
    };
    if (mode === "load") {
      body.innerHTML = `<div class="asc-list">${routines.map((r, i) => `<button type="button" class="asc-row" data-r="${i}"><span class="asc-row-icon">${icon("layers")}</span><span class="asc-row-main"><span class="asc-row-title">${esc(r.label)}</span><span class="asc-row-sub">${r.exercises.map((e) => esc(e.name)).slice(0, 4).join(" · ")}</span></span>${icon("chevron")}</button>`).join("")}</div>`;
      const d = open("Charger une routine");
      body.querySelectorAll("[data-r]").forEach((b) =>
        b.addEventListener("click", () => {
          if (!current(d)) return;
          const r = routines[Number(b.dataset.r)];
          S.exercises = r.exercises.map((e) => ({ name: e.name, variant: e.variant || "", kind: e.kind || "weighted", sets: (e.setRows?.length ? e.setRows : Array.from({ length: e.sets || 3 }, () => ({ weight: e.weight, reps: e.reps }))).map((s) => ({ weight: s.weight ?? "", reps: s.reps ?? "", rir: "", seconds: s.seconds ?? "" })) }));
          d.close();
          render();
          persist();
        }),
      );
    } else {
      body.innerHTML = `<label class="asc-field"><span>Nom de la routine</span><input class="asc-input" maxlength="60" placeholder="Haut du corps · A" id="routine-name"></label><p class="asc-small asc-faint">${routines.length}/${limit} routines. Un nom existant la remplace.${limit === 5 ? " TITAN+ : jusqu’à 20 routines." : ""}</p><button type="button" class="asc-btn asc-btn-primary" id="routine-save">Mémoriser</button><p class="asc-small" role="alert" id="routine-err"></p>`;
      const d = open("Mémoriser la routine");
      body.querySelector("#routine-save").addEventListener("click", () => {
        if (!current(d)) return;
        const name = body.querySelector("#routine-name").value.trim();
        const err = body.querySelector("#routine-err");
        if (!name) return (err.textContent = "Donne un nom à ta routine.");
        const existing = routines.find((r) => r.label.toLocaleLowerCase("fr") === name.toLocaleLowerCase("fr"));
        if (!existing && routines.length >= limit) return (err.textContent = `Ta bibliothèque contient déjà ${limit} routines. Réutilise un nom pour en remplacer une.`);
        const exercises = exercisesPayload().map((e) => ({ name: e.name, variant: e.variant, kind: e.kind, setRows: e.setRows }));
        if (!exercises.length) return (err.textContent = "Ajoute au moins un exercice avec une série.");
        window.state.user.gymRoutines = [{ id: existing?.id || crypto.randomUUID(), label: name, exercises }, ...routines.filter((r) => r !== existing)];
        window.saveState?.();
        d.close();
        window.titanShell.toast({ type: "ok", title: "Routine mémorisée", message: name });
        render();
      });
    }
  }
  window.addEventListener("titan:account-changing", () => {
    const dialog = routineDialog;
    routineDialog = null;
    if (dialog?.open) dialog.close();
  });

  /* ---------- Events ---------- */
  function onInput(e) {
    if (saving) return;
    const el = e.target;
    if (el.matches("[data-hub-query]")) {
      hubQuery = el.value;
      root.querySelector("#hub-sport-results").innerHTML = importResults();
      return;
    }
    if (el.id === "sport-q") {
      S.query = el.value;
      showResults();
      return;
    }
    const k = el.dataset.k;
    if (!k || !S) return;
    if (el.getAttribute("aria-invalid") === "true") status("");
    setPath(S, k, el.type === "checkbox" ? el.checked : el.value);
    if (["durH", "durM", "durS"].includes(k)) S.gpxDurationEdited = true;
    const dependsOn = k.startsWith("extras.") && (window.SPORTS_CONFIG?.[S.sport]?.extraFields || []).some((f) => f?.visibleWhen?.field === k.slice(7));
    if (k === "climbing.system" || k === "date" || dependsOn) {
      render();
      const again = root.querySelector(`[data-k="${k}"]`);
      again?.focus();
    }
    updateDerived();
    persist();
  }

  function onClick(e) {
    if (saving) { e.preventDefault(); return; }
    const t = e.target.closest("button, [data-sport], [data-repeat], [data-routine]");
    if (!t || !root.contains(t) || t.disabled) return;
    if (t.dataset.act === "clear-import-search") {
      hubQuery = "";
      const query = root.querySelector("[data-hub-query]");
      query.value = "";
      root.querySelector("#hub-sport-results").innerHTML = importResults();
      query.focus({ preventScroll: true });
      return;
    }
    if (t.dataset.hubChoice) {
      if (!importSports().some(s => s.id === t.dataset.hubChoice)) return;
      invalidateGpx();
      hubSport = t.dataset.hubChoice;
      root.querySelector("[data-hub-sport]").value = hubSport;
      root.querySelectorAll("[data-hub-choice]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.hubChoice === hubSport)));
      root.querySelector("[data-hub-selection]").innerHTML = `${icon(S_().iconOf(hubSport))}<strong>${esc(S_().label(hubSport))}</strong><span>Sélectionné</span>`;
      root.querySelector("[data-hub-status]").textContent = "";
      return;
    }
    if (t.dataset.intent === "direct") {
      if (t.getAttribute("aria-disabled") === "true") return root.querySelector("[data-intent-why]")?.scrollIntoView({ block: "nearest" });
      directOpen = t.getAttribute("aria-expanded") !== "true";
      t.setAttribute("aria-expanded", String(directOpen));
      const panel = root.querySelector("[data-intent-panel]");
      if (panel) panel.hidden = !directOpen;
      intentsMarkup = intentsHtml(); // changed in place: the page holds this markup now (C2-07)
      return;
    }
    if (t.dataset.intent === "manual") {
      const first = root.querySelector(".seance-form [data-k]:not([type=hidden]), .seance-form [data-when]");
      first?.scrollIntoView({ block: "center" });
      return first?.focus({ preventScroll: true });
    }
    if (t.dataset.intentWay === "chrono") {
      const tm = timer();
      directOpen = false;
      if (!tm.started) setTimer({ elapsed: tm.elapsed, started: Date.now() });
      render();
      const chrono = root.querySelector('[data-act="chrono"]');
      chrono?.scrollIntoView({ block: "center" });
      return chrono?.focus({ preventScroll: true });
    }
    if (t.dataset.act === "download-gpx") return downloadOriginalGpx();
    if (t.dataset.gpxColor) return window.TitanGpxView?.setMode(t.closest(".gpx-preview"),S.gpx,t.dataset.gpxColor);
    if (t.dataset.act === "hub") {
      if (hubOpen || !hubOn()) return;
      invalidateGpx(); persist(); hubOpen = true; manualRequested = false; importRequested = true;
      history.replaceState(null,"","/training?mode=import"); render(); root.querySelector("[data-hub-title]")?.focus(); return;
    }
    if (t.dataset.act === "resume") { invalidateGpx(); hubOpen = false; render(); root.querySelector("h1")?.setAttribute("tabindex","-1"); root.querySelector("h1")?.focus(); return; }
    if (t.dataset.act === "manual") {
      if (!hubOpen && !S.gpx) return;
      invalidateGpx();
      return replaceFromHub(() => {
        localGpxOriginal = null;
        manualRequested = true; importRequested = false; hubOpen = false; S = fresh(); clearDraft();
        history.replaceState(null,"","/training?mode=manual"); render(); root.querySelector("#sport-q")?.focus();
      });
    }
    if (t.dataset.familyTab) return showFamily(t.dataset.familyTab, false);
    if (t.dataset.act === "clear-search") {
      S.query = "";
      const q = document.getElementById("sport-q");
      if (q) { q.value = ""; q.focus({ preventScroll: true }); }
      return showResults();
    }
    if (t.dataset.familyMore) {
      const f = t.dataset.familyMore;
      if (openFamilies.has(f)) openFamilies.delete(f); else openFamilies.add(f);
      showFamily(f, false);
      root.querySelector(`[data-family-more="${f}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (t.dataset.sport) return choose(t.dataset.sport);
    if (t.dataset.act === "clear-gpx") {
      invalidateGpx();
      localGpxOriginal = null;
      S.gpx = null; S.distance = ""; S.elevation = "";
      if (!S.gpxDurationEdited) Object.assign(S, durationFields(null));
      S.when = "now";
      render(); persist();
      root.querySelector('[data-k="distance"]')?.focus();
      return;
    }
    if (t.dataset.repeat) {
      const l = (window.state?.history || []).find((x) => (x.client_event_id || x.id) === t.dataset.repeat);
      if (l) choose(l.sport, repeatOf(l));
      return;
    }
    if (t.dataset.routine) {
      const r = (window.state?.user?.gymRoutines || []).find((x) => x.id === t.dataset.routine);
      if (r) {
        const sport = window.SPORTS_CONFIG?.muscu_gym ? "muscu_gym" : "muscu_builder";
        choose(sport, prefillFromLog({ sport, unit: "kg", details: { exercises: r.exercises } }));
      }
      return;
    }
    if (t.dataset.when) {
      S.when = t.dataset.when;
      if (S.when === "yesterday" && !S.time) S.time = "18:00";
      render();
      return persist();
    }
    if (t.dataset.pool) {
      S.pool = t.dataset.pool;
      render();
      return persist();
    }
    if (t.dataset.rpe) {
      const n = Number(t.dataset.rpe);
      S.rpe = S.rpe === n ? null : n;
      root.querySelectorAll("[data-rpe]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.rpe) === S.rpe)));
      updateDerived();
      return persist();
    }
    if (t.dataset.climb) {
      S.climbing[t.dataset.climb] = t.dataset.v;
      if (t.dataset.climb === "discipline") S.climbing.system = t.dataset.v === "Voie" ? "Français voie" : "Fontainebleau bloc";
      render();
      return persist();
    }
    const act = t.dataset.act;
    if (!act) {
      if (t.hasAttribute("data-chrono-apply")) {
        S.gpxDurationEdited = true;
        const secs = Math.max(60, Math.round(elapsedMs(timer()) / 1000));
        const mins = Math.floor(secs / 60);
        S.durH = String(Math.floor(mins / 60) || "");
        S.durM = String(mins % 60);
        S.durS = ["distance", "swim"].includes(S_().formOf(S.sport)) && secs % 60 ? String(secs % 60) : "";
        render();
        persist();
        window.titanShell.toast({ type: "ok", title: "Durée reportée", message: F().duration(mins) });
      }
      return;
    }
    if (act === "favorite") {
      if (!window.state?.user) return;
      const list = Array.isArray(window.state.user.favoriteSports) ? window.state.user.favoriteSports : [];
      window.state.user.favoriteSports = list.includes(S.sport) ? list.filter((x) => x !== S.sport) : [...new Set([...list, S.sport])];
      window.saveState?.({ forceCloud: true });
      t.outerHTML = favoriteHtml();
      root.querySelector('[data-act="favorite"]')?.focus({ preventScroll: true });
      return window.titanShell?.toast?.({ type: "ok", title: isFavorite(S.sport) ? "Ajouté à tes sports" : "Retiré de tes favoris", message: S_().label(S.sport) });
    }
    if (act === "discard-draft") {
      clearDraft();
      choose(S.sport, null, { step: false });
      return root.querySelector("[data-form-title]")?.focus({ preventScroll: true });
    }
    if (act === "repeat-last") {
      const l = lastOfSport();
      if (l) choose(S.sport, repeatOf(l), { step: false });
      return root.querySelector("[data-form-title]")?.focus({ preventScroll: true });
    }
    if (act === "back") {
      resumed = null;
      localGpxOriginal = null;
      clearDraft();
      // Opened from the picker: undo that history step, so Back does not need a second press on the same list.
      if (history.state?.seance === "form") { S = { ...S, step: "form" }; return history.back(); }
      S = { ...fresh(), query: "" };
      history.replaceState(null, "", "/training");
      return render();
    }
    if (act === "save") return save(t);
    if (act === "chrono") {
      const tm = timer();
      if (tm.started) setTimer({ elapsed: elapsedMs(tm), started: null });
      else setTimer({ elapsed: tm.elapsed, started: Date.now() });
      return render();
    }
    if (act === "chrono-reset") {
      setTimer({ elapsed: 0, started: null });
      return render();
    }
    if (act === "add-ex") {
      const kind = S_().formOf(S.sport) === "bodyweight" ? "bodyweight" : "weighted";
      S.exercises.push({ name: "", variant: "", kind, sets: [{ weight: "", reps: "", rir: "", seconds: "" }] });
      render();
      root.querySelectorAll(".seance-ex-name")[S.exercises.length - 1]?.focus();
      return persist();
    }
    const i = Number(t.dataset.i);
    if (act === "del-ex") S.exercises.splice(i, 1);
    if (act === "add-set") {
      const last = S.exercises[i].sets[S.exercises[i].sets.length - 1] || {};
      S.exercises[i].sets.push({ weight: last.weight ?? "", reps: last.reps ?? "", rir: "", seconds: last.seconds ?? "" });
    }
    if (act === "del-set") {
      S.exercises[i].sets.splice(Number(t.dataset.j), 1);
      if (!S.exercises[i].sets.length) S.exercises[i].sets.push({ weight: "", reps: "", rir: "", seconds: "" });
    }
    if (act === "kind") S.exercises[i].kind = t.dataset.kind;
    if (act === "load-routine") return routineSheet("load");
    if (act === "save-routine") return routineSheet("save");
    render();
    persist();
  }

  function onChange(e) {
    if (saving) return;
    if (e.target.matches("[data-hub-gpx]")) {
      const sport = root.querySelector("[data-hub-sport]")?.value;
      onGpx(e.target.files?.[0], sport);
      e.target.value = "";
      return;
    }
    if (e.target.matches("[data-gpx]")) onGpx(e.target.files?.[0]);
  }

  function onKey(e) {
    if (saving) return;
    if (e.target.id === "sport-q") {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!root.querySelector("#sport-results [role=option]")) return;
        e.preventDefault();
        return moveResult(e.key === "ArrowDown" ? 1 : -1);
      }
      if (e.key === "Escape" && S.query) {
        e.preventDefault();
        S.query = "";
        e.target.value = "";
        return showResults();
      }
      if (e.key === "Enter") {
        const picked = root.querySelectorAll("#sport-results [role=option]")[Math.max(0, activeResult)];
        const first = picked?.dataset.sport || S_().search(S.query, { limit: 1 })[0]?.id;
        if (first) choose(first);
      }
      return;
    }
    // Families are tabs: the arrows go from one to the next, Home and End to the ends.
    const tab = e.target.closest?.("[data-family-tab]");
    if (tab && ["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) {
      const tabs = [...root.querySelectorAll("[data-family-tab]")];
      const at = tabs.indexOf(tab);
      const next = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (at + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      e.preventDefault();
      showFamily(tabs[next].dataset.familyTab, true);
    }
  }

  /* Changing the family redraws its panel only: the search, the field and « mine » do not move. */
  function showFamily(f, focus) {
    if (!S_().FAMILY_LABEL[f]) return;
    pickFamily = f;
    root.querySelectorAll("[data-family-tab]").forEach((t) => {
      const on = t.dataset.familyTab === f;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) { t.focus({ preventScroll: true }); t.scrollIntoView({ block: "nearest", inline: "nearest" }); }
    });
    const box = root.querySelector(".seance-families");
    if (box) box.innerHTML = familyPanelHtml(f, familyTotals());
  }

  function boot() {
    root = document.getElementById("seance");
    if (!root || !window.state?.user || !window.TitanSports) return;
    S_().ensure();
    const params = new URLSearchParams(location.search);
    manualRequested = params.get("mode") === "manual";
    // B2 FF-02: « mode=hub » (the Android doors) is the same request as « mode=import »: the import hub, when it is open.
    importRequested = params.get("mode") === "import" || params.get("mode") === "hub";
    hubOpen = false;
    let duplicate = null;
    try {
      duplicate = JSON.parse(sessionStorage.getItem("titan_duplicate_session") || "null");
      sessionStorage.removeItem("titan_duplicate_session");
    } catch {}
    const draft = window.TitanData.sessionDraft();
    if (duplicate?.ownerId === owner() && duplicate.log?.sport && window.SPORTS_CONFIG?.[duplicate.log.sport]) {
      S = fresh();
      const prefill = duplicate.replaces ? prefillFromLog(duplicate.log) : repeatOf(duplicate.log);
      if (duplicate.replaces) Object.assign(prefill, correctionOf(duplicate.log), { replaces: String(duplicate.replaces) });
      choose(duplicate.log.sport, prefill, { step: false });
    } else if (params.get("sport") && window.SPORTS_CONFIG?.[params.get("sport")] && (!draft || draft.sport !== params.get("sport"))) {
      S = fresh();
      choose(params.get("sport"), null, { step: false });
    } else if (draft && window.SPORTS_CONFIG?.[draft.sport]) {
      S = { ...fresh(draft.sport), ...draft, step: "form" };
      resumed = { at: Number(draft.updatedAt) || Date.now() };
      render();
    } else {
      S = fresh();
      hubOpen = hubOn() && importRequested;
      render();
    }
    root.addEventListener("input", onInput);
    root.addEventListener("change", onChange);
    root.addEventListener("click", onClick);
    root.addEventListener("keydown", onKey);
    root.addEventListener("toggle", (e) => { if (e.target.matches?.("details[data-more]")) moreOpen = e.target.open; }, true);
    window.removeEventListener("popstate", onHistory);
    window.addEventListener("popstate", onHistory);
    clearInterval(timerTick);
    timerTick = setInterval(tick, 1000);
  }

  let booted = false;
  window.addEventListener("titan:account-changing", () => {
    invalidateGpx();
    localGpxOriginal = null;
    saving = null;
    clearInterval(timerTick);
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
    S = null; hubOpen = false; hubSport = null; hubQuery = ""; manualRequested = false; importRequested = false; booted = false;
    if (root) root.innerHTML = '<p class="asc-small asc-muted" role="status">Synchronisation du compte…</p>';
  });
  window.addEventListener("titan:account-changed", () => start());
  window.addEventListener("titan:flags-updated", () => {
    if (!booted || !S) return;
    const modes = root.querySelector(".seance-modes");
    if (!hubOn()) modes?.remove();
    else if (!modes) placeModes();
    if (hubOpen) { if (!hubOn()) { invalidateGpx(); hubOpen = false; } render(); }
    else if (S.step === "pick" && !S.query && importRequested && hubOn()) { hubOpen = true; render(); }
    // A late rollout response must never replace an edited form or search.
    // The live entry follows its own flag without redrawing the page: it is added or removed in place.
    const entry = root.querySelector("[data-live-entry]");
    if (!liveOn()) entry?.remove();
    else if (!entry && S.step === "pick" && !hubOpen) (root.querySelector("#sport-results") || root.querySelector("[data-subnav]"))?.insertAdjacentHTML("afterend", liveEntryHtml());
    placeOuting(); // the ways of the sport follow screens.gps and screens.live in place
  });
  // B2 (B1 § 10.6): the outing marker is written by /sortie, possibly in another tab; the banner follows it without a redraw.
  window.addEventListener("storage", (e) => { if (booted && S && (e.key === null || e.key === window.TitanData?.outingKey?.())) placeOuting(); });
  document.addEventListener("visibilitychange", () => { if (booted && S && document.visibilityState === "visible") placeOuting(); });
  function start() {
    if (booted || !window.state?.user || window.titanAccountTransition?.active) return;
    booted = true;
    boot();
  }
  window.addEventListener("titan:history-updated", () => {
    if (!booted) start();
    else if (S?.step === "pick") render();
    else if (S?.step === "form" && !hubOpen && !saving && !root.querySelector("[data-last]")) {
      // The journal arrived after the form was drawn: the reference is added in place, the form being typed is not redrawn.
      const html = lastHtml();
      if (html) (root.querySelector("[data-resume]") || root.querySelector(".seance-head"))?.insertAdjacentHTML("afterend", html);
    }
  });
  ["online", "offline"].forEach((ev) => window.addEventListener(ev, () => { if (booted) { updateNet(); placeQueue(); } }));
  window.addEventListener("titan:pending-changed", () => { if (booted) placeQueue(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
  else setTimeout(start, 0);
})();
