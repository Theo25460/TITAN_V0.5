/* TITAN 300 — first-party product analytics, consent-aware and minimal.
   - Only the events below, only the whitelisted properties (never health, weight, GPS, notes or free text).
   - Consent granted: the event is linked to the account so funnels (first → second session) can be read.
   - No answer yet: anonymous count only (no account, no referrer).  Refused: nothing is sent at all.
   - Support counters are always anonymous and require explicit consent; no ticket content or key. */
(function () {
  "use strict";
  const EVENTS = new Set([
    "signup",
    "onboarding_completed",
    "first_session",
    "second_session",
    "goal_created",
    "record_unlocked",
    "campaign_started",
    "campaign_progress",
    "challenge_joined",
    "weekly_recap_viewed", // no longer sent since R8 (one per page load told nothing); the name stays reserved for its history
    "progress_opened",
    "guest_first_session",
    "premium_checkout_started",
    "premium_activated",
    "sport_navigation_searched",
    "sport_navigation_filtered",
    "analysis_comparison_viewed",
    "analysis_report_viewed",
    "analysis_report_exported",
    "analysis_view_created",
    "analysis_view_renamed",
    "analysis_view_deleted",
    "analysis_view_opened",
    "dynamic_page_opened",
    "support_opened",
    "support_category_selected",
    "support_submission_result",
    // « Partager » (before V2): the story-card flow. Only `kind` (session | achievement); never a sport, a value or a name.
    // An export or an opened share sheet is not a publication nor an install.
    "share_preview_opened",
    "share_export_succeeded",
    "share_export_failed",
    "share_sheet_opened",
  ]);
  const ANALYSIS = new Set([...EVENTS].filter(name => name.startsWith("analysis_")));
  const PUBLIC = new Set(["dynamic_page_opened"]);
  // R8: one opening of « Progrès » a day and by account; the first session of a visitor without account. No campaign attribution.
  const FIRST_WEEK = { progress_opened: [], guest_first_session: ["family"] };
  const DAILY = new Set(["progress_opened"]);
  const SHARE = new Set([...EVENTS].filter(name => name.startsWith("share_")));
  const SUPPORT = new Set(["support_opened", "support_category_selected", "support_submission_result"]);
  const SUPPORT_CATEGORIES = new Set(["bug", "compte", "titanplus", "donnees", "communaute", "autre"]);
  const SUPPORT_RESULTS = new Set(["received", "rejected", "uncertain", "unavailable", "offline"]);
  const ONCE = new Set(["signup", "onboarding_completed", "first_session", "second_session", "guest_first_session", "premium_activated"]);
  const PROPS = { family: /^[a-z]{2,20}$/, sport: /^[a-z0-9_]{2,40}$/, step: /^[a-z0-9_-]{1,30}$/, source: /^[a-z0-9_-]{1,30}$/, plan: /^[a-z0-9_-]{1,30}$/, world: /^[a-z0-9_-]{1,30}$/, chapter: /^\d{1,2}$/, kind: /^[a-z_]{1,20}$/, count: /^\d{1,4}$/ };
  const PRIVACY_KEY = "titan_privacy_v1";
  const ONCE_KEY = "titan_analytics_once_v1", DAY_KEY = "titan_analytics_day_v1";
  const sending = new Set();
  let consentSequence = 0;
  let memoryPreference, memoryPreferenceBase; // Keep an unsaved choice only while the stored preference is unchanged.
  let authClient = null, authSequence = 0, authSubscription = null;

  function observeAuth(client) {
    if (client === authClient) return;
    authSubscription?.unsubscribe();
    authClient = client; authSequence++;
    authSubscription = client.auth.onAuthStateChange?.(event => {
      if (client === authClient && event !== "INITIAL_SESSION" && event !== "TOKEN_REFRESHED") authSequence++;
    })?.data?.subscription || null;
  }

  function consentSnapshot() {
    let persisted;
    try { persisted = localStorage.getItem(PRIVACY_KEY) || ""; } catch { return null; }
    if (memoryPreference !== undefined && persisted === memoryPreferenceBase) return memoryPreference;
    memoryPreference = memoryPreferenceBase = undefined;
    return persisted;
  }
  function consent() {
    const raw = consentSnapshot();
    if (raw === null) return "denied";
    try {
      const v = JSON.parse(raw || "null");
      if (v !== null && (typeof v !== "object" || Array.isArray(v))) return "denied";
      return v?.analytics === "granted" ? "granted" : v?.analytics === "denied" ? "denied"
        : v && Object.hasOwn(v, "analytics") ? "denied" : null;
    } catch {
      return "denied";
    }
  }
  function setConsent(granted) {
    consentSequence++;
    let v;
    try { v = JSON.parse(consentSnapshot() || "{}"); } catch {}
    if (!v || typeof v !== "object" || Array.isArray(v)) v = {};
    v.analytics = granted ? "granted" : "denied";
    v.at = new Date().toISOString();
    // An opaque, local revision survives reload and avoids same-millisecond deny→grant collisions.
    v.revision = window.crypto?.randomUUID?.() || `${Date.now()}-${consentSequence}-${Math.random()}`;
    const raw = JSON.stringify(v);
    try {
      localStorage.setItem(PRIVACY_KEY, raw);
      memoryPreference = memoryPreferenceBase = undefined;
      return true;
    } catch {
      memoryPreference = raw;
      try { memoryPreferenceBase = localStorage.getItem(PRIVACY_KEY) || ""; } catch { memoryPreferenceBase = null; }
      return false;
    }
  }

  function clean(props, name) {
    if (SUPPORT.has(name)) {
      if (name === "support_opened") return {};
      if (typeof props?.category !== "string" || !SUPPORT_CATEGORIES.has(props.category)) return null;
      if (name === "support_category_selected") return { category: props.category };
      return typeof props.result === "string" && SUPPORT_RESULTS.has(props.result) ? { category: props.category, result: props.result } : null;
    }
    if (PUBLIC.has(name)) return {};
    if (SHARE.has(name)) return ["session", "achievement"].includes(props?.kind) ? { kind: props.kind } : {};
    if (ANALYSIS.has(name)) {
      return name.startsWith("analysis_view_") && ["report", "comparison"].includes(props?.kind) ? { kind: props.kind } : {};
    }
    const out = {}, closed = Object.hasOwn(FIRST_WEEK, name) ? FIRST_WEEK[name] : null;
    for (const [k, v] of Object.entries(props || {})) {
      if (closed && !closed.includes(k)) continue;
      if (!PROPS[k] || v === null || v === undefined) continue;
      const s = String(v);
      if (PROPS[k].test(s)) out[k] = /^\d+$/.test(s) && k !== "sport" ? Number(s) : s;
    }
    return out;
  }

  function onceKey(name, owner) {
    return `${owner || "anon"}:${name}`;
  }
  function seen(key) {
    try {
      return (JSON.parse(localStorage.getItem(ONCE_KEY) || "[]") || []).includes(key);
    } catch {
      return false;
    }
  }
  function remember(key) {
    try {
      const list = JSON.parse(localStorage.getItem(ONCE_KEY) || "[]") || [];
      list.push(key);
      localStorage.setItem(ONCE_KEY, JSON.stringify(list.slice(-200)));
    } catch {}
  }

  /** The day is kept, not a history: yesterday's entries leave with the next one. */
  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function days() {
    try {
      const v = JSON.parse(localStorage.getItem(DAY_KEY) || "{}");
      return v && typeof v === "object" && !Array.isArray(v) ? v : {};
    } catch {
      return {};
    }
  }
  function rememberDay(key, day) {
    try { localStorage.setItem(DAY_KEY, JSON.stringify({ ...Object.fromEntries(Object.entries(days()).filter(([, d]) => d === day)), [key]: day })); } catch {}
  }
  /** The event of the n-th session kept: an account counts its first and its second, a visitor without account only a first. */
  function sessionEvent(count) {
    if (window.TitanData?.isGuest?.()) return count === 1 ? "guest_first_session" : null;
    return count === 1 ? "first_session" : count === 2 ? "second_session" : null;
  }

  async function track(name, props = {}, attribution = {}) {
    if (!EVENTS.has(name)) return false;
    const c = consent();
    if (c === "denied") return false;
    const support = SUPPORT.has(name), supportProps = support ? clean(props, name) : null;
    const supportPage = ["/service", "/service.html"].includes(location.pathname) ? "/service" : ["/social", "/social.html"].includes(location.pathname) ? "/social" : null;
    if (support && (c !== "granted" || !supportProps || !supportPage)) return false;
    if (!navigator.onLine || !window.titanClient || window.titanAccountTransition?.active) return false;
    const client = window.titanClient, owner = window.state?.user?.id, epoch = window.titanAccountTransition?.epoch, revision = consentSequence, preference = consentSnapshot();
    try { observeAuth(client); } catch { return false; }
    const sessionRevision = authSequence, signupOwner = name === "signup" ? attribution?.owner || null : null;
    const current = () => client === window.titanClient && owner === window.state?.user?.id && epoch === window.titanAccountTransition?.epoch
      && !window.titanAccountTransition?.active && revision === consentSequence && preference === consentSnapshot()
      && sessionRevision === authSequence && consent() === c && navigator.onLine;
    const unique = ONCE.has(name), daily = DAILY.has(name), day = daily ? today() : ""; let key, locked = false;
    try {
      let userId = null, token = null;
      if (c === "granted" && !support) {
        const { data, error } = await client.auth.getSession();
        if (error) return false;
        userId = data?.session?.user?.id || null;
        token = data?.session?.access_token || null;
        if (userId && !token) return false;
        if (signupOwner && userId && userId !== signupOwner) return false;
        if (owner && !window.TitanData?.isGuest?.() && userId !== owner) return false;
      }
      key = onceKey(name, c === "granted" ? userId || signupOwner || owner : owner);
      if (!current() || ((unique || daily) && sending.has(key)) || (unique && seen(key)) || (daily && days()[key] === day)) return false;
      if (unique || daily) { sending.add(key); locked = true; }
      // This token-only client has no persisted auth or refresh loop. The guard runs after
      // every SDK await, immediately before native dispatch; the shared client is untouched.
      const transport = window.supabase.createClient(window.TITAN_SUPABASE_URL, window.TITAN_SUPABASE_ANON_KEY, {
        accessToken: async () => token,
        db: { retry: false },
        global: { fetch: (input, init) => {
          if (!current()) throw new Error("STALE_ANALYTICS");
          return fetch(input, init);
        } },
      });
      const { error } = await transport.from("analytics_events").insert({
        user_id: userId,
        event_name: name,
        page: support ? supportPage : location.pathname.slice(0, 80),
        source: c === "granted" && !ANALYSIS.has(name) && !PUBLIC.has(name) && !SHARE.has(name) && !Object.hasOwn(FIRST_WEEK, name) && !support ? new URLSearchParams(location.search).get("utm_source")?.slice(0, 40) || null : null,
        referrer: null,
        metadata: { ...(support ? supportProps : clean(props, name)), consent: c === "granted" ? "granted" : "anonymous", v: 300 },
      });
      if (!error && unique) remember(key);
      // Answered, even by a refusal (a database without the R8 migration): one attempt a day is enough.
      if (daily && current()) rememberDay(key, day);
      return !error;
    } catch {
      return false;
    } finally {
      if (locked) sending.delete(key);
    }
  }

  window.addEventListener?.("storage", e => { if (e.key === PRIVACY_KEY || e.key === null) consentSequence++; });

  window.TitanAnalytics = { track, sessionEvent, consent, consentSnapshot, setConsent, EVENTS };
  // Legacy callers (landing pages) keep working, through the same filter.
  if (!window.titanTrackEvent) window.titanTrackEvent = (name, metadata) => track(name, metadata);
})();
