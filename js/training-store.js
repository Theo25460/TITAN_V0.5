/* Durable operations, immutable payloads and measured sports data. */
(function (root) {
  "use strict";
  const DAY = 86400000;
  const number = (v) =>
    v === null || v === undefined || v === ""
      ? null
      : Number.isFinite(Number(v))
        ? Number(v)
        : null;
  /** The duration the player gave or corrected: it always comes before the one of a file. */
  function declared(log) {
    const d = log?.details || {};
    return [d.duration, d.val2].map(number).find((n) => n !== null && n > 0) ?? null;
  }
  function duration(log) {
    const d = log?.details || {};
    for (const v of [
      declared(log),
      d.gpxStats?.movingMinutes,
      log?.unit === "min" ? log.val : null,
      log?.unit === "h" ? number(log.val) * 60 : null,
    ]) {
      const n = number(v);
      if (n !== null && n > 0) return n;
    }
    return null;
  }
  /** Une nage se note en mètres, les autres sports de distance en kilomètres. La même règle que TitanInsights.records. */
  const swims = (sport) => (root.SPORTS_CONFIG?.[sport]?.balanceProfile || root.TitanSports?.profileOf?.(sport)) === "swimming";
  /** Les kilomètres d'une séance, une nage comprise ; null quand elle n'a pas de distance. Une charge portée sur 200 m n'en est pas une. */
  function distanceKm(log) {
    const v = number(log?.val);
    if (v === null || v <= 0) return null;
    return log.unit === "km" ? v : log.unit === "m" && swims(log.sport) ? v / 1000 : null;
  }
  function load(log) {
    const r = number(log?.details?.bio?.rpe),
      m = duration(log);
    return r >= 1 && r <= 10 && m !== null ? m * r : null;
  }
  const dateKey = (d) => {
    const t = new Date(d);
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  };
  /* The day of a session (mission R4). One rule for the website, the applications and the server
     (supabase/migrations/20261226040100_session_day.sql): the calendar of the zone the session was recorded in (details.timezone), Paris
     when that zone is missing or unknown. Both sides replay the same cases: sql/tests/300_session_day.sql, tests/jour-actif.test.mjs. */
  const HOME_ZONE = "Europe/Paris";
  /** An active day: ten minutes of practice in the day, all sports together, in one or several times. */
  const ACTIVE_MINUTES = 10;
  /** The names the server accepts too: never a hand-written offset (« UTC+5 »), which PostgreSQL would read as a zone. */
  const ZONE_NAME = /^(?:UTC|GMT|[A-Za-z_]+(?:\/[A-Za-z_-]+){1,2}|Etc\/GMT(?:\+(?:\d|1[0-2])|-(?:\d|1[0-4])))$/;
  const QUARTER = 900000, WEEK = 7 * 86400000;
  const clocks = new Map(); // zone → its clock, null when the device does not know it
  const offsets = new Map(); // zone + quarter of an hour → minutes ahead of UTC (a five-year journal asks for the same instants on every screen)
  const weeks = new Map(); // zone + week → the same, when it is the same at both ends of the week; null in a week where the clocks change
  function clockOf(zone) {
    if (!clocks.has(zone)) {
      let clock = null;
      try {
        if (ZONE_NAME.test(zone)) clock = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });
      } catch (_) { /* unknown zone */ }
      clocks.set(zone, clock);
    }
    return clocks.get(zone);
  }
  const recordedZone = (log) => {
    const zone = log?.details?.timezone;
    return typeof zone === "string" && clockOf(zone) ? zone : null;
  };
  const zoneOf = (log) => recordedZone(log) || HOME_ZONE;
  /** Minutes ahead of UTC in the session's zone at that instant; the device's own offset when it knows no zone at all. Asking the device is
      slow: a week whose two ends agree has one offset (no zone changes its clocks twice in seven days), so a journal of 5 000 sessions
      asks for its weeks, not for each of its sessions. */
  function offsetOf(log, t) {
    const zone = zoneOf(log), week = Math.floor(t / WEEK), key = `${zone}|${week}`;
    let offset = weeks.get(key);
    if (offset === undefined) {
      const first = quarterOffset(zone, week * WEEK);
      offset = first !== null && first === quarterOffset(zone, (week + 1) * WEEK) ? first : null;
      if (weeks.size > 20000) weeks.clear();
      weeks.set(key, offset);
    }
    return offset ?? quarterOffset(zone, t) ?? -new Date(t).getTimezoneOffset();
  }
  /** The same, read from the device for one quarter of an hour; null when it cannot say. */
  function quarterOffset(zone, t) {
    const quarter = Math.floor(t / QUARTER), key = `${zone}|${quarter}`;
    let offset = offsets.get(key);
    if (offset === undefined) {
      const clock = clockOf(zone);
      if (!clock) return null;
      const part = {};
      for (const p of clock.formatToParts(new Date(quarter * QUARTER))) part[p.type] = Number(p.value);
      offset = (Date.UTC(part.year, part.month - 1, part.day, part.hour % 24, part.minute) - quarter * QUARTER) / 60000;
      if (!Number.isFinite(offset)) return null;
      if (offsets.size > 20000) offsets.clear();
      offsets.set(key, offset);
    }
    return offset;
  }
  /** The session's own clock, as a Date to read with local getters (getHours, getDate, TitanFormat.dateKey…): a run at 21:30 in
      Martinique stays a run at 21:30 that day on a device back in Paris. For days and weeks only: its instant is log.date. */
  function at(log) {
    const date = new Date(log?.date), t = date.getTime();
    if (!Number.isFinite(t)) return date;
    const offset = offsetOf(log, t);
    if (offset === -date.getTimezoneOffset()) return date;
    const wall = new Date(t + offset * 60000);
    return new Date(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate(), wall.getUTCHours(), wall.getUTCMinutes(), wall.getUTCSeconds(), wall.getUTCMilliseconds());
  }
  /** The hour a screen prints: the session's own clock; the device's when no zone was recorded (a session imported from a watch). */
  const shown = (log) => (recordedZone(log) ? at(log) : new Date(log?.date));
  /** YYYY-MM-DD, "" when the session has no readable date. */
  function dayOf(log) {
    const t = new Date(log?.date).getTime();
    return Number.isFinite(t) ? new Date(t + offsetOf(log, t) * 60000).toISOString().slice(0, 10) : "";
  }
  /** The active days of a list of sessions. minutesOf(log): the minutes of practice, declared or estimated (TitanProgress.minutesOf). */
  function activeDays(logs, minutesOf) {
    const days = new Map();
    for (const log of logs || []) {
      const day = dayOf(log);
      if (day) days.set(day, (days.get(day) || 0) + (Number(minutesOf(log)) || 0));
    }
    return new Set([...days].filter(([, minutes]) => Math.round(minutes * 10) / 10 >= ACTIVE_MINUTES).map(([day]) => day));
  }
  function summarize(logs, days = 30, sport = "all", now = new Date()) {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - days + 1);
    const selected = logs.filter(
      (l) =>
        !l.archived_at &&
        at(l) >= start &&
        new Date(l.date) <= now &&
        (sport === "all" || l.sport === sport),
    );
    const counts = Object.create(null),
      buckets = new Map();
    for (let d = new Date(start); d <= now; d.setDate(d.getDate() + 1))
      buckets.set(dateKey(d), { date: dateKey(d), minutes: 0, sessions: 0 });
    let minutes = 0,
      measured = 0,
      distance = 0,
      distanceMeasured = 0;
    for (const l of selected) {
      counts[l.sport] = (counts[l.sport] || 0) + 1;
      const m = duration(l);
      if (m !== null) {
        minutes += m;
        measured++;
      }
      const km = distanceKm(l);
      if (km !== null) {
        distance += km;
        distanceMeasured++;
      }
      const b = buckets.get(dayOf(l));
      if (b) {
        b.sessions++;
        b.minutes += m || 0;
      }
    }
    return {
      sessions: selected.length,
      minutes,
      measured,
      distance,
      distanceMeasured,
      counts,
      buckets: [...buckets.values()],
      selected,
      dominant:
        Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || null,
    };
  }
  function chartBuckets(buckets, maxBars = 31) {
    const size = Math.max(1, Math.ceil(buckets.length / maxBars)),
      result = [];
    for (let i = 0; i < buckets.length; i += size) {
      const group = buckets.slice(i, i + size);
      result.push({
        date: group[0].date,
        endDate: group.at(-1).date,
        minutes: group.reduce((n, b) => n + b.minutes, 0),
        sessions: group.reduce((n, b) => n + b.sessions, 0),
      });
    }
    return result;
  }
  async function paginate(client, userId, pageSize = 500) {
    const logs = [], seen = new Set();
    let offset = 0,
      total = null;
    for (;;) {
      const result = await client
        .from("training_logs")
        .select("*", { count: "exact" })
        .eq("user_id", userId)
        .order("date", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + pageSize - 1);
      if (result.error) throw result.error;
      const page = result.data || [];
      if (result.count !== null && result.count !== undefined)
        total = result.count;
      // E4.1 (E1-R-11): a session written by another device between two pages shifts the offsets; a row seen twice is kept once.
      for (const row of page) if (!seen.has(row.id)) { seen.add(row.id); logs.push(row); }
      offset += page.length;
      if (!page.length && total !== null && offset < total)
        throw new Error("Historique incomplet. Réessaie la synchronisation.");
      if (
        !page.length ||
        (total !== null && offset >= total) ||
        (total === null && page.length < pageSize)
      )
        break;
    }
    return { logs, total: total ?? logs.length };
  }
  /* Bounds shared by the website and the Android app, aligned on the server trigger (titan_validate_training_log) so that a
     session the server would refuse is refused in the form, with a message, instead of failing later in the offline queue. */
  const BOUNDS = { maxKm: 1000, kmWithoutDuration: 300, maxKmh: 120, maxFootKmh: 45, maxMeters: 300000, maxMinutes: 1440, maxElevation: 12000, maxExercises: 30 };
  /** The average speed a form accepts. On foot, 45 km/h is already beyond any sprinter: 5 km « in 3 min » is a slip of the finger (30 min). */
  const maxKmhOf = (sport) => (sport && root.TitanSports?.paceMode?.(sport) === "pace" ? BOUNDS.maxFootKmh : BOUNDS.maxKmh);
  /** Issues of the measured part of a session: [{ code, field, message }]. Empty means plausible, not true. */
  function measureIssues({ sport = null, km = null, minutes = null, meters = null, exercises = null } = {}) {
    const out = [];
    const add = (code, field, message) => out.push({ code, field, message });
    const k = number(km), m = number(minutes), w = number(meters);
    if (m !== null && (m <= 0 || m > BOUNDS.maxMinutes)) add("DURATION_RANGE", "duration", "Une séance dure entre 1 minute et 24 h.");
    if (k !== null) {
      if (k <= 0) add("DISTANCE_ZERO", "distance", "Indique la distance.");
      else if (k > BOUNDS.maxKm) add("DISTANCE_RANGE", "distance", `La distance d’une séance est limitée à ${BOUNDS.maxKm} km.`);
      else if (k > BOUNDS.kmWithoutDuration && m === null) add("ULTRA_NEEDS_DURATION", "duration", `Au-delà de ${BOUNDS.kmWithoutDuration} km, indique aussi la durée.`);
      else if (m !== null && m > 0 && k / (m / 60) > maxKmhOf(sport)) add("SPEED_IMPLAUSIBLE", "distance", "Cette vitesse moyenne semble irréaliste : vérifie la distance et la durée.");
    }
    if (w !== null && (w <= 0 || w > BOUNDS.maxMeters)) add("METERS_RANGE", "meters", "La distance nagée va de 1 m à 300 km.");
    if (Array.isArray(exercises) && exercises.length > BOUNDS.maxExercises) add("EXERCISES_RANGE", "exercises", `Une séance compte au plus ${BOUNDS.maxExercises} exercices.`);
    return out;
  }
  /** A session statistics may count: in the journal (not archived), not held or refused by the server's checks. The same rule
      as career, endurance and the month report, now shared by records, progress, weekly summaries and the Android app. */
  const EXCLUDED_STATUS = ["rejected", "flagged", "pending_review"];
  function counted(log) {
    if (!log || log.archived_at || log.is_suspicious) return false;
    if (EXCLUDED_STATUS.includes(String(log.status || ""))) return false;
    return log.syncStatus !== "error";
  }
  /** A measured value a record or a trend may use: within the server's bounds and at a plausible average speed. Older sessions
      edited before the edit form checked speed (a marathon corrected to 1 minute) stay in the journal but feed no record. */
  function plausible(log) {
    const m = duration(log);
    if (m !== null && m > BOUNDS.maxMinutes) return false;
    if (log?.unit === "km") {
      const km = number(log.val);
      if (km === null || km <= 0 || km > BOUNDS.maxKm) return false;
      if (m !== null && km / (m / 60) > BOUNDS.maxKmh) return false;
    }
    if (log?.unit === "m" && number(log.val) !== null && number(log.val) > BOUNDS.maxMeters) return false;
    return true;
  }
  /* What a failed send means for the session (mission R6). Only a refusal that TITAN's receiver names, or a value the database cannot
     accept, is final. A right taken away by mistake, a missing function or an unknown error is a fault of the server: the session waits and
     leaves again by itself. `stop`: the fault concerns every session (network, sign-in, limit, service down), so the pass ends there;
     otherwise the next session is tried. Replayed by tests/file-attente.test.mjs and mobile/__tests__/queue.test.ts. */
  const REFUSALS = ["TRAINING_REJECTED", "TRAINING_VALUE_OUT_OF_RANGE", "TRAINING_DURATION_OUT_OF_RANGE", "TRAINING_DATE_OUT_OF_RANGE", "TRAINING_DATE_REQUIRED",
    "TRAINING_DETAILS_INVALID", "TRAINING_USER_MISMATCH", "EVENT_CONTENT_CONFLICT", "ACCOUNT_SUSPENDED", "PROFILE_UNAVAILABLE"];
  const CONTENT_CODES = ["22023", "22P02", "23514", "23505"];
  function sendFailure(error) {
    const message = String(error?.message ?? error ?? ""), code = String(error?.code ?? ""), status = Number(error?.status) || 0;
    const rate = status === 429 || code === "PT429" || /rate[ _]?limit|too many/i.test(message);
    if (rate) return { refused: false, stop: true, rate, name: null };
    const name = status >= 500 ? null : REFUSALS.find((n) => message.includes(n)) || null;
    if (name || (status < 500 && CONTENT_CODES.includes(code))) return { refused: true, stop: false, rate, name };
    const network = error instanceof TypeError || ["AbortError", "TimeoutError"].includes(error?.name) || code === "NETWORK" || /Failed to fetch|NetworkError|Load failed|network|timed out/i.test(message);
    const signedOut = status === 401 || /AUTH_REQUIRED|JWT|NO_CLOUD_SESSION/i.test(message) || /^PGRST3/.test(code);
    const down = status > 500 || /^PGRST(0|202)/.test(code) || /Could not find the function/i.test(message);
    return { refused: false, stop: network || signedOut || down, rate, name: null };
  }
  /** A session an older version marked « refused » for a fault of the server: it leaves again like the others. */
  const wronglyRefused = (item) => item?.status === "error" && !item.deferred
    && /^(42501|P0001|PGRST202|UNAVAILABLE|AUTH_REQUIRED)$|permission denied|Could not find the function/i.test(String(item.code || ""));
  root.TitanTraining = {
    BOUNDS,
    sendFailure,
    wronglyRefused,
    measureIssues,
    maxKmhOf,
    counted,
    plausible,
    number,
    declared,
    duration,
    distanceKm,
    load,
    dateKey,
    ACTIVE_MINUTES,
    zoneOf,
    at,
    shown,
    dayOf,
    activeDays,
    summarize,
    paginate,
    chartBuckets,
  };
  if (typeof module !== "undefined") module.exports = root.TitanTraining;
  /* R6 (F5) : ce qui n'existe que sur cet appareil, rangé sous « début:compte ». La séance en direct et sa récompense, la sortie GPS,
     les noms donnés aux parcours ; un point ou un parcours seulement tant que le serveur ne l'a pas reçu. */
  const DEVICE_ONLY = ["titan_live_v1:", "titan_live_settle_v1:", "titan.gps.marker.v1:", "titan.gps.rec.v2:", "titan.gps.follow.v1:", "titan.routes.meta.v1:",
    "titan_library_v1:", // N2 : les modèles et les exercices pas encore reçus par le compte
    "titan_hameau_v1:", // F24 : le nom du village, ses décors et les habitants rencontrés
    "titan_trouvailles_v1:", // F25 : ce qui a déjà été trouvé et vu, qui accompagne et devant quel paysage
    "titan_accords_v1:"]; // R7 : la réponse sur les données de santé, tant que le compte ne l'a pas reçue
  const GUEST_ONLY = ["titan_goals_v1:", "titan_adventure_v1:"]; // la découverte n'a pas de serveur
  const PARTIES = ["titan_atlas_v1:", "titan_village_v1:"]; // N5 et le village : la partie sans compte, ou les gestes que le compte n'a pas encore reçus
  const PLACES = "titan.places.v1:", ROUTES = "titan.routes.offline.v1:", LABO = "titan_labo_v1:", ASIDE = "titan_pending_training_logs_v1_aside_";
  /** Les clés à ne pas prendre pour des copies : celles de tous les comptes, ou d'un seul (`only`). */
  function deviceOnlyKeys(keys, read, only) {
    const json = (key) => { try { return JSON.parse(read(key) || "null"); } catch { return null; } };
    const under = (key, starts) => { const start = starts.find((x) => key.startsWith(x)), id = start && key.slice(start.length); return id && (only === undefined || id === String(only)) ? id : null; };
    const found = new Set();
    for (const key of keys) {
      if (key.startsWith(ASIDE) || under(key, DEVICE_ONLY) || under(key, GUEST_ONLY)?.startsWith("guest_")) found.add(key);
      else if (under(key, PARTIES)) { if (under(key, PARTIES)?.startsWith("guest_") || json(key)?.file?.length) found.add(key); }
      else if (under(key, [PLACES])) { const points = json(key); if (Array.isArray(points) && points.some((p) => p?.dirty)) found.add(key); }
      else if (under(key, [LABO])) { if (json(key)?.attend === true) found.add(key); } // N7 : reçu par le compte, ce n'est plus qu'une copie
      else if (under(key, [ROUTES])) {
        const items = json(key)?.items;
        if (Array.isArray(items) && items.some((r) => r?.queued)) { found.add(key); for (const r of items) found.add(`${key}:${r?.id}`); }
      }
    }
    return keys.filter((key) => found.has(key));
  }
  root.titanDeviceOnlyKeys = deviceOnlyKeys;
  /** Efface les copies de cet appareil. Une fin de session (titanEndLostSession, dans chaque onglet) garde ce qui n'existe qu'ici, pour
      tous les comptes ; « Vider le cache » ne le garde que pour le compte ouvert (`only`). Un effacement voulu passe d'abord par
      titanForgetOwnerDrafts, qui retire tout ce qui est au compte. */
  root.titanSafeClearCache = ({ only } = {}) => {
    const keys = Object.keys(localStorage), unique = new Set(deviceOnlyKeys(keys, (key) => localStorage.getItem(key), only));
    for (const key of keys) {
      if (
        !unique.has(key) &&
        !key.startsWith("titan_profile_edits_v2_") &&
        !key.startsWith("titan_profile_control_v2_") &&
        !key.startsWith("titan_training_draft_") &&
        !key.startsWith("titan_seance_draft_") &&
        !key.startsWith("titan_seance_timer_") &&
        !key.startsWith("titan_onboarding_draft_v1:") &&
        key !== "titan_pending_training_logs_v1" &&
        key !== "titan_guest_device_id_v1" &&
        key !== "titan_guest_imported_v1" &&
        // E4.1 (M1-28): the cookie choice belongs to this browser, not to an account or a discovery: erasing data never asks it again.
        key !== "titan_ga4_consent_v1" &&
        key !== "titan_ga4_scope_v1"
      )
        localStorage.removeItem(key);
    }
    sessionStorage.clear();
  };
  /** Se déconnecter, ou perdre sa session : les copies de cet appareil partent, celle du journal comprise. Les séances à envoyer et la
      découverte restent. La promesse se résout toujours : une base qui ne répond pas ne retient personne ici. */
  root.titanQuitterAppareil = async ({ attente = 3000 } = {}) => {
    root.titanSafeClearCache();
    let minuteur;
    const limite = new Promise((ok) => { minuteur = setTimeout(ok, attente); });
    await Promise.race([Promise.resolve(root.TitanQueue?.forgetHistory?.()).catch(() => {}), limite]);
    clearTimeout(minuteur);
  };
  // Drafts kept by titanSafeClearCache: legacy key, then the session draft/timer of js/app/seance.js.
  root.titanForgetOwnerDrafts = (ownerId) => {
    root.titanInvalidateProfileWrites?.(ownerId);
    try { for (const key of Object.keys(localStorage)) {
      if (key !== `titan_profile_control_v2_${ownerId}` && !key.startsWith(`titan_profile_edits_v2_${ownerId}_`)) continue;
      try { localStorage.removeItem(key); } catch { /* keep the remaining owner erasure paths running */ }
    } } catch { /* unavailable storage must not stop IndexedDB erasure */ }
    // B2 C2-13: the optional heading of /onboarding (« Plus tard », still offered) is remembered per account on this device: erased too.
    for (const key of [`titan_training_draft_${ownerId}`, `titan_seance_draft_v3:${ownerId}`, `titan_seance_draft_v3:${ownerId}:trace`, `titan_seance_timer_v3:${ownerId}`, `titan_onboarding_draft_v1:${ownerId}`,
      `titan_onboarding_cap_later_v1:${ownerId}`, `titan_onboarding_cap_offer_v1:${ownerId}`]) {
      try {
        localStorage.removeItem(key);
      } catch {
        // Blocked storage must not stop the queue and history purge that follows.
      }
    }
    // R6 (F5) : ce que titanSafeClearCache garde parce qu'il n'existe qu'ici part avec le compte.
    try {
      const mine = [...DEVICE_ONLY, ...GUEST_ONLY, ...PARTIES, PLACES, ROUTES, LABO].map((start) => start + ownerId);
      for (const key of Object.keys(localStorage)) {
        if (mine.includes(key) || key.startsWith(`${ROUTES}${ownerId}:`)) localStorage.removeItem(key);
        else if (key.startsWith(ASIDE)) {
          // Une file mise de côté peut mêler des comptes ; illisible, elle peut contenir celui qu'on efface.
          let items = null;
          try { items = JSON.parse(localStorage.getItem(key)); } catch { /* unreadable: removed below */ }
          const others = Array.isArray(items) ? items.filter((item) => item?.ownerId && item.ownerId !== ownerId) : [];
          if (others.length) localStorage.setItem(key, JSON.stringify(others)); else localStorage.removeItem(key);
        }
      }
    } catch { /* unavailable storage must not stop IndexedDB erasure */ }
    // The legacy pending-session blob is kept by titanSafeClearCache until migrate() moves it to IndexedDB: drop this
    // owner's entries from it so a later migration cannot bring a deleted account's sessions back. Unreadable content is left alone.
    try {
      const raw = localStorage.getItem("titan_pending_training_logs_v1");
      const old = raw ? JSON.parse(raw) : null;
      if (Array.isArray(old)) {
        const kept = old.filter((item) => item && (item.ownerId || "unassigned") !== ownerId);
        if (kept.length === 0) localStorage.removeItem("titan_pending_training_logs_v1");
        else if (kept.length !== old.length) localStorage.setItem("titan_pending_training_logs_v1", JSON.stringify(kept));
      }
    } catch {
      // Same rule: storage or content problems never stop the purge.
    }
  };
  /* V1.6.6: what this page holds of each account's history (js/core/history-window.js coverageOf), for the views that must not
     present a partial copy as a complete total. Kept per owner, so a coverage never crosses accounts. */
  const coverages = new Map();
  root.titanHistoryCoverageOf = (ownerId) => coverages.get(String(ownerId)) || null;
  root.titanSetHistoryCoverage = (ownerId, coverage) => {
    if (coverage) coverages.set(String(ownerId), coverage);
    else coverages.delete(String(ownerId));
    if (String(ownerId) === String(root.state?.user?.id)) root.titanHistoryCoverage = coverage || null;
  };
  if (!root.indexedDB) return;
  let connection,
    cache = [];
  const owner = () => root.state?.user?.id || "unassigned";
  const open = () =>
    connection ||
    (connection = new Promise((resolve, reject) => {
      const request = indexedDB.open("titan-training", 3);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("operations"))
          request.result.createObjectStore("operations", { keyPath: "key" });
        if (!request.result.objectStoreNames.contains("history"))
          request.result.createObjectStore("history", { keyPath: "ownerId" });
        // V1.6.6: an account history is kept in blocks of CHUNK_ROWS sessions, key « owner:n ».
        if (!request.result.objectStoreNames.contains("historyChunks"))
          request.result.createObjectStore("historyChunks", { keyPath: "key" });
      };
      // E4.1 (E1-R-11): a tab that holds the base lets a newer version open it (it closes and reopens on its next use), and a failed
      // opening is not kept: the next call tries again instead of failing for the whole life of the page.
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); connection = null; };
        resolve(db);
      };
      request.onerror = () => { connection = null; reject(request.error); };
    }));
  async function transaction(mode, run, store = "operations") {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const request = run(tx.objectStore(store));
      tx.oncomplete = () => resolve(request?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("STORAGE_ABORT"));
    });
  }
  async function refresh(notifyOwner) {
    cache = (await transaction("readonly", (s) => s.getAll())) || [];
    if (notifyOwner === undefined || (owner() === notifyOwner && !root.titanAccountTransition?.active)) {
      root.dispatchEvent(new CustomEvent("titan:pending-changed"));
    }
    return cache.filter((x) => x.ownerId === owner());
  }
  async function writeForOwner(ownerId, store, write) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store === "history" ? ["history"] : ["history", store], "readwrite");
      const receipt = tx.objectStore("history").get(ownerId);
      receipt.onsuccess = () => {
        if (!receipt.result?.erased) write(tx.objectStore(store));
      };
      tx.oncomplete = () => {
        if (receipt.result?.erased) reject(Object.assign(new Error("Compte supprimé sur cet appareil."), { code: "TRAINING_OWNER_ERASED" }));
        else resolve();
      };
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("STORAGE_ABORT"));
    });
  }
  /* V1.6.6 — the account copy in blocks. Rows are sorted by id, so a correction, an archive or a confirmation changes one block and
     only that block is written again (the whole copy was rewritten each time: 345 ms of main thread on 10 000 sessions). The head
     record (store « history », key ownerId) holds the number of blocks and the coverage; a discovery account keeps its single
     record (saveGuestSession). A block is written again when one of its rows changed what the server can change. */
  const CHUNK_ROWS = 500;
  const written = new Map();
  let left = false; // the session of this page has ended: an answer still on its way writes no copy of an account
  const byId = (a, b) => (String(a?.id) < String(b?.id) ? -1 : String(a?.id) > String(b?.id) ? 1 : 0);
  const rowSig = (r) => `${r?.id}~${r?.revision ?? ""}~${r?.syncStatus ?? ""}~${r?.archived_at ?? ""}~${r?.status ?? ""}~${r?.is_suspicious ? 1 : 0}~${r?.date ?? ""}~${r?.val ?? ""}~${r?.xp ?? ""}`;
  const chunkKeys = (ownerId, n) => Array.from({ length: Math.max(0, Number(n) || 0) }, (_, i) => `${ownerId}:${i}`);
  async function saveChunked(ownerId, logs, coverage) {
    if (String(ownerId).startsWith("guest_")) return writeForOwner(ownerId, "history", (s) => s.put({ ownerId, logs, coverage }));
    if (left) return;
    const rows = [...(logs || [])].sort(byId);
    const blocks = [];
    for (let i = 0; i < rows.length; i += CHUNK_ROWS) blocks.push(rows.slice(i, i + CHUNK_ROWS));
    const sigs = blocks.map((b) => b.map(rowSig).join("|"));
    const before = written.get(ownerId) || null;
    const db = await open();
    let wrote = 0;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(["history", "historyChunks"], "readwrite");
      const head = tx.objectStore("history").get(ownerId);
      head.onsuccess = () => {
        if (head.result?.erased || left) return;
        const chunks = tx.objectStore("historyChunks");
        const known = head.result?.chunked ? before : null;
        blocks.forEach((b, i) => {
          if (known && known[i] === sigs[i]) return;
          chunks.put({ key: `${ownerId}:${i}`, ownerId, i, rows: b });
          wrote++;
        });
        const had = Math.max(Number(head.result?.chunks) || 0, known?.length || 0);
        for (let i = blocks.length; i < had; i++) chunks.delete(`${ownerId}:${i}`);
        tx.objectStore("history").put({ ownerId, chunked: true, chunks: blocks.length, count: rows.length, coverage, savedAt: Date.now() });
      };
      tx.oncomplete = () => {
        if (head.result?.erased) reject(Object.assign(new Error("Compte supprimé sur cet appareil."), { code: "TRAINING_OWNER_ERASED" }));
        else { written.set(ownerId, sigs); resolve(); }
      };
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("STORAGE_ABORT"));
    });
    root.titanHistoryWriteStats = { blocks: blocks.length, wrote };
  }
  async function readEntry(ownerId) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(["history", "historyChunks"], "readonly");
      const head = tx.objectStore("history").get(ownerId);
      let blocks = null;
      head.onsuccess = () => {
        if (!head.result?.chunked) return;
        blocks = [];
        const store = tx.objectStore("historyChunks");
        for (const key of chunkKeys(ownerId, head.result.chunks)) {
          const one = store.get(key);
          one.onsuccess = () => { if (one.result) blocks.push(one.result); };
        }
      };
      tx.oncomplete = () => {
        const e = head.result;
        if (!e || e.erased) return resolve(null);
        if (!e.chunked) return resolve(Array.isArray(e.logs) ? { logs: e.logs, coverage: e.coverage, legacy: true } : null);
        // A missing block (storage cleared halfway) makes the copy partial, never silently complete.
        const parts = (blocks || []).filter((b) => b.i < e.chunks).sort((a, b) => a.i - b.i);
        const logs = parts.flatMap((b) => b.rows || []);
        const whole = parts.length === e.chunks;
        if (whole) written.set(ownerId, parts.map((b) => (b.rows || []).map(rowSig).join("|")));
        resolve({ logs, coverage: whole ? e.coverage : e.coverage && { ...e.coverage, complete: false, count: logs.length } });
      };
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("STORAGE_ABORT"));
    });
  }
  /* E4.1 (V161-04): « Corriger et renvoyer » writes the corrected session and drops the refused one it replaces in ONE transaction,
     so an interruption can never leave both listed. Only a refused entry of the same owner leaves (never one on its way). */
  async function put(item, { replaces = null } = {}) {
    await writeForOwner(item.ownerId, "operations", (s) => {
      s.put(item);
      if (!replaces || replaces === item.key) return;
      const old = s.get(replaces);
      old.onsuccess = () => {
        const v = old.result;
        if (v && v.ownerId === item.ownerId && v.status === "error" && !v.deferred) s.delete(replaces);
      };
    });
    await refresh(item.ownerId);
    return item;
  }
  async function remove(key, ownerId) {
    await transaction("readwrite", (s) => s.delete(key));
    await refresh(ownerId);
  }
  /** Audit 05, point 8: without an account these sessions exist in this browser only, which may erase them (Safari after seven days
      without a visit). Asked once a session is written, and again at the next one after a no: a browser accepts a site it knows better. */
  async function keepOnDevice() {
    const storage = typeof navigator === "undefined" ? null : navigator.storage;
    try { if (storage?.persist && !(await storage.persisted?.())) await storage.persist(); } catch { /* the session is written: the result says where it lives */ }
  }
  async function saveGuestSession(ownerId, log) {
    if (!String(ownerId).startsWith("guest_") || ownerId !== owner())
      throw new Error("Session locale non autorisée.");
    const db = await open();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(["history", "operations"], "readwrite"),
        history = tx.objectStore("history");
      let erased = false;
      const request = history.get(ownerId);
      request.onsuccess = () => {
        // E4.1 (E1-R-11): a discovery erased on this device stays erased: a late save never brings it back.
        if (request.result?.erased) { erased = true; tx.abort(); return; }
        const logs = request.result?.logs || [];
        history.put({
          ownerId,
          logs: [...logs.filter((l) => l.id !== log.id), log],
        });
        tx.objectStore("operations").delete(
          `${ownerId}:${log.client_event_id || log.details?.client_event_id || log.id}`,
        );
      };
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(erased ? Object.assign(new Error("Compte supprimé sur cet appareil."), { code: "TRAINING_OWNER_ERASED" }) : tx.error || new Error("STORAGE_ABORT"));
    });
    await refresh();
    void keepOnDevice(); // the answer may take a click, or never come: the save does not wait for it
    return log;
  }
  async function migrate() {
    const raw = localStorage.getItem("titan_pending_training_logs_v1");
    if (!raw) return refresh();
    // E4.1 (E1-R-11): an unreadable legacy queue, or an entry without a session in it, used to throw on every sync forever. It is
    // set aside under its own key (nothing is deleted) and the valid entries move on.
    const aside = (value) => { try { localStorage.setItem(`titan_pending_training_logs_v1_aside_${Date.now()}`, typeof value === "string" ? value : JSON.stringify(value)); } catch { /* storage full: kept below */ } };
    let old;
    try { old = JSON.parse(raw); } catch { old = null; }
    if (!Array.isArray(old)) { aside(raw); localStorage.removeItem("titan_pending_training_logs_v1"); return refresh(); }
    const invalid = old.filter((item) => !item || typeof item.payload !== "object" || !item.payload || typeof item.payload.details !== "object" || !item.payload.details);
    if (invalid.length) aside(invalid);
    for (const item of old.filter((x) => !invalid.includes(x))) {
      const id = item.payload?.details?.client_event_id || crypto.randomUUID();
      const ownerId = item.ownerId || "unassigned";
      const key = `${ownerId}:${item.key || id}`;
      const found = await transaction("readonly", (s) => s.get(key));
      if (!found) {
        try {
          await put({
            ...item,
            key,
            ownerId,
            status: "pending",
            payload: {
              ...item.payload,
              details: { ...item.payload.details, client_event_id: id },
            },
          });
        } catch (error) {
          if (error?.code !== "TRAINING_OWNER_ERASED") throw error;
        }
      }
    }
    localStorage.removeItem("titan_pending_training_logs_v1");
    return refresh();
  }
  /** La trace GPS d'un compte est dans sa propre base (js/app/sortie.js) : l'effacement du compte la retire, sans créer la base. */
  const forgetTrace = (ownerId) => new Promise((resolve, reject) => {
    const request = indexedDB.open("titan_gps_web_v1");
    let missing = false;
    request.onupgradeneeded = () => { missing = true; request.transaction.abort(); };
    request.onerror = (event) => { event.preventDefault?.(); if (missing) resolve(); else reject(request.error); };
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("recordings")) { db.close(); return resolve(); }
      const tx = db.transaction("recordings", "readwrite");
      tx.objectStore("recordings").delete(ownerId);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error || new Error("STORAGE_ABORT")); };
    };
  });
  root.TitanQueue = {
    refresh,
    put,
    remove,
    migrate,
    deleteOwner: async (ownerId) => {
      root.titanForgetOwnerDrafts(ownerId);
      const db = await open();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(["history", "historyChunks", "operations"], "readwrite");
        // Keep only the owner marker so older asynchronous writes cannot restore erased records.
        const head = tx.objectStore("history").get(ownerId);
        head.onsuccess = () => {
          for (const key of chunkKeys(ownerId, head.result?.chunks)) tx.objectStore("historyChunks").delete(key);
          tx.objectStore("history").put({ ownerId, erased: true });
        };
        written.delete(ownerId);
        const request = tx.objectStore("operations").openCursor();
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;
          if (cursor.value.ownerId === ownerId) cursor.delete();
          cursor.continue();
        };
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("STORAGE_ABORT"));
      });
      await refresh(ownerId);
      await forgetTrace(ownerId);
    },
    /** The copy of every account leaves the device; the discovery (nowhere else), the queue and the mark of an erased account stay. */
    forgetHistory: async () => {
      left = true;
      written.clear();
      const db = await open();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(["history", "historyChunks"], "readwrite");
        tx.objectStore("historyChunks").clear();
        const request = tx.objectStore("history").openCursor();
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;
          if (!cursor.value.erased && !String(cursor.value.ownerId).startsWith("guest_")) cursor.delete();
          cursor.continue();
        };
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("STORAGE_ABORT"));
      });
    },
    /* V1.6.6: the copy keeps its coverage (js/core/history-window.js): complete or not, from which date, checked when. A write
       without one keeps the coverage this page holds for the owner (a correction does not change what the device covers). */
    saveHistory: (ownerId, logs, coverage) =>
      saveChunked(ownerId, logs, coverage === undefined ? root.titanHistoryCoverageOf?.(ownerId) ?? null : coverage),
    readHistory: async (ownerId) => (await readEntry(ownerId))?.logs || [],
    /** { logs, coverage } of the owner's copy, or null. A copy saved before V1.6.6 has no coverage: those were only ever written
        after a complete read, so it is a complete copy whose check date is unknown (the next refresh verifies it). */
    readHistoryEntry: async (ownerId) => {
      const e = await readEntry(ownerId);
      if (!e) return null;
      const coverage = e.coverage || (e.legacy && e.logs.length ? { complete: true, count: e.logs.length, total: null, oldest: null, newest: null, checkedAt: null, mode: "legacy" } : null);
      return { logs: e.logs, coverage };
    },
    list: () => cache.filter((x) => x.ownerId === owner()),
  };
  root.TitanQueue.saveGuestSession = saveGuestSession;
  root.titanGetPendingTrainingLogs = () => root.TitanQueue.list();
  root.titanExportPending = async () => {
    const entries = await refresh();
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(entries, null, 2)], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "titan-seances-en-attente.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
})(typeof window !== "undefined" ? window : globalThis);
