/* TITAN GA4 — separate explicit opt-in; no Google request before approval.
   This is independent of the first-party analytics privacy setting. */
(function () {
  "use strict";
  const ID = "G-WYXQPP00H2";
  const KEY = "titan_ga4_consent_v1";
  // What a yes covers. "2" (R10): also where the visit comes from. A yes without this mark is older: it keeps what it covered, and the
  // question is asked again. A refusal stays a refusal.
  const SCOPE_KEY = "titan_ga4_scope_v1", SCOPE = "2";
  const EXCLUDED = /^\/(?:auth(?:\/|$)|u\/|update-password(?:\/|$)|supprimer-mon-compte(?:\/|$)|en\/delete-account(?:\/|$)|de\/konto-loeschen(?:\/|$))/i;
  const PENDING = "titan_ga4_pending_signup_v1";
  // Previews must never contribute to production. Staff can opt this browser out independently of consent.
  function excludedTraffic() {
    if (location.hostname.endsWith(".netlify.app")) return true;
    try { return localStorage.getItem("titan_ga4_internal") === "1"; } catch { return true; }
  }
  let started = false;
  let banner = null;
  let settingsButton = null;

  function savedChoice() {
    try {
      const choice = localStorage.getItem(KEY);
      return choice === "granted" || choice === "denied" ? choice : null;
    } catch (_) {
      return null;
    }
  }

  function coversOrigin() {
    try { return savedChoice() === "granted" && localStorage.getItem(SCOPE_KEY) === SCOPE; } catch { return false; }
  }

  function remember(choice) {
    try {
      localStorage.setItem(KEY, choice);
      localStorage.setItem(SCOPE_KEY, SCOPE);
      return true;
    } catch (_) {
      return false;
    }
  }

  // Called only after opt-in. A referring address is never forwarded: at most the site it belongs to, and never after a click on an ad.
  function visitOrigin() {
    if (!document.body?.classList.contains("pub") || !document.referrer) return "";
    try {
      const source = new URL(document.referrer), covered = coversOrigin();
      if (source.protocol !== "https:" || source.port || source.username || source.password) return "";
      if (/[?&](?:msclkid|gclid|dclid|gbraid|wbraid)=/i.test(location.search) || (!covered && /[?&]utm_[^=&]+=/i.test(location.search))) return "";
      if (/(?:^|\.)(?:google|bing|duckduckgo)\./.test(source.hostname)) {
        if (!/^\/(?:search|webhp)?$/.test(source.pathname)) return "";
        if (/^(?:www\.)?bing\.com$/.test(source.hostname)) return "https://www.bing.com/";
        if (source.hostname === "duckduckgo.com" && source.pathname === "/") return "https://duckduckgo.com/";
        return /^(?:www\.)?google\.(?:com|fr|de|ch|be|ca|co\.uk)$/.test(source.hostname) ? "https://www.google.com/" : "";
      }
      // Another site: a public name only, never a private network, an address in figures or this site itself.
      if (!covered || source.hostname === location.hostname || !/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(source.hostname)
        || /\.(?:local|localdomain|internal|intranet|lan|home|corp|private|test)$/.test(source.hostname)) return "";
      return "https://" + source.hostname + "/";
    } catch { return ""; }
  }

  // The campaign written in the address of the link: three short words, or nothing. A name, an e-mail or a sentence never has this form.
  function campaign() {
    const out = {};
    if (!coversOrigin()) return out;
    const query = new URLSearchParams(location.search);
    for (const [key, parameter] of [["campaign_source", "utm_source"], ["campaign_medium", "utm_medium"], ["campaign_name", "utm_campaign"]]) {
      const value = query.get(parameter) || "";
      if (/^[a-z0-9._-]{1,40}$/.test(value)) out[key] = value;
    }
    return out;
  }

  function initTag() {
    if (started || excludedTraffic() || EXCLUDED.test(location.pathname) || savedChoice() !== "granted") return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied"
    });
    window.gtag("consent", "update", { analytics_storage: "granted" });
    window.gtag("js", new Date());
    // These defaults also cover conversions and automatic engagement events.
    window.gtag("config", ID, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: location.origin + location.pathname,
      page_title: "TITAN",
      page_referrer: visitOrigin(),
      ...campaign()
    });
    window.gtag("event", "page_view");
    const loader = document.createElement("script");
    loader.async = true;
    loader.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
    document.head.appendChild(loader);
  }

  // Conversions: sent only when the player accepted GA4 AND the server has confirmed the fact. No identifier, no e-mail, no sport data, no GPS:
  // the event carries nothing but its name. Each conversion is counted once per browser (a list of names, never of accounts).
  const CONVERSIONS = { sign_up: "sign_up", first_session: "first_session_confirmed", second_session: "second_session_confirmed" };
  const ONCE_KEY = "titan_ga4_once_v1";
  function conversion(name) {
    const eventName = CONVERSIONS[name];
    if (!eventName || !started || savedChoice() !== "granted" || typeof window.gtag !== "function") return false;
    let done = [];
    try { done = JSON.parse(localStorage.getItem(ONCE_KEY) || "[]") || []; } catch (_) {}
    if (done.includes(name)) return false;
    // E4.1 (REPO-B3-33): the « once » mark is written after the event left, so a failed send is not recorded as counted.
    try { window.gtag("event", eventName); } catch (_) { return false; }
    try { localStorage.setItem(ONCE_KEY, JSON.stringify([...done, name].slice(-10))); } catch (_) { /* sent; may be counted again */ }
    return true;
  }
  /* M1 — the shop-window funnel (docs/v2/marketing/M1_MESURE.md). Same rule as the conversions: nothing unless GA4 was accepted;
     the event carries its name only (no sport, no effort, no address, no identifier); each name at most once per page load.
     These are client events (a touch on the example), never a confirmed fact: the real activation stays first_session_confirmed. */
  const FUNNEL = { start: "onboarding_click", signup: "signup_click", signup_start: "signup_start", calculator: "calculator_used", example_used: "m1_example_used", example_adventure: "m1_example_adventure", example_to_record: "m1_example_to_record", example_to_login: "m1_example_to_login" };
  const sentThisPage = new Set();
  function funnel(name) {
    const eventName = FUNNEL[name];
    if (!eventName || sentThisPage.has(name) || !started || savedChoice() !== "granted" || typeof window.gtag !== "function") return false;
    try { window.gtag("event", eventName); } catch (_) { return false; }
    sentThisPage.add(name);
    return true;
  }
  // Supabase may return an unconfirmed user, even a masked duplicate. A successful response alone is not a conversion.
  // Match a pending email signup to the confirmed session in this browser without storing an email or an account ID.
  function pendingTime() {
    try {
      const t = Number(localStorage.getItem(PENDING));
      const age = Date.now() - t;
      if (t && age >= -60000 && age < 86400000 && savedChoice() === "granted" && !excludedTraffic()) return t;
      if (t) localStorage.removeItem(PENDING);
    } catch { /* storage disabled */ }
    return null;
  }
  function confirmedSignup(user) {
    if (!started || !user?.email_confirmed_at || user.is_anonymous || !user.id) return;
    const pending = pendingTime();
    if (!pending || pending !== Date.parse(user.created_at)) return;
    if (conversion("sign_up")) {
      try { localStorage.removeItem(PENDING); } catch { /* once-only guard still applies */ }
    }
  }
  function signupResponse(data) {
    const user = data?.user;
    if (!started || savedChoice() !== "granted" || !user?.id || !user.identities?.length) return;
    const t = Date.parse(user.created_at);
    if (!Number.isFinite(t) || Math.abs(Date.now() - t) > 300000) return;
    try { localStorage.setItem(PENDING, String(t)); } catch { return; }
    confirmedSignup(data.session?.user);
  }
  window.TitanGa4 = { conversion, funnel, signupResponse, confirmedSignup };
  document.addEventListener("input", event => {
    if (event.target.closest?.("#auth-form")?.querySelector?.('input[autocomplete="new-password"]')) funnel("signup_start");
    if (event.target.closest?.("[data-grade-picker], [data-load-editor]")) funnel("calculator");
  });
  document.addEventListener("change", (event) => {
    const input = event.target;
    if (!input || !input.closest || !input.closest("[data-m1]")) return;
    funnel(input.id === "m1-rpg" && input.checked ? "example_adventure" : "example_used");
  });
  document.addEventListener("click", (event) => {
    const action = event.target.closest?.("a[href], button[data-mode]");
    if (action?.matches('button[data-mode="signup"]')) funnel("signup");
    if (action?.origin === location.origin) {
      if (action.pathname === "/onboarding" && document.body.classList.contains("pub")) funnel("start");
      if (action.pathname === "/login" && new URLSearchParams(action.search).get("mode") === "signup") funnel("signup");
    }
    const link = event.target && event.target.closest ? event.target.closest("a[data-m1-cta]") : null;
    if (link) funnel(link.getAttribute("data-m1-cta") === "login" ? "example_to_login" : "example_to_record");
  });

  // A session counts as a conversion when the SERVER confirmed it (never the local save, never a guest session).
  window.addEventListener("titan:session-confirmed", event => {
    try {
      const owner = event.detail && event.detail.ownerId;
      if (!owner || String(owner).startsWith("guest_") || owner !== (window.state && window.state.user && window.state.user.id)) return;
      const logs = window.TitanProgress ? window.TitanProgress.activeLogs(window.state.history || []) : [];
      const confirmed = logs.filter(l => l.syncStatus !== "pending" && l.syncStatus !== "error" && l.syncStatus !== "local").length;
      if (confirmed === 1) conversion("first_session");
      else if (confirmed === 2) conversion("second_session");
    } catch (_) {}
  });

  function expireAnalyticsCookies() {
    const names = document.cookie.split(";").map(part => part.trim().split("=")[0])
      .filter(name => name === "_ga" || name.startsWith("_ga_"));
    const hostname = location.hostname;
    for (const name of names) {
      document.cookie = name + "=; Max-Age=0; path=/; SameSite=Lax";
      if (hostname === "titan-app.fr" || hostname.endsWith(".titan-app.fr")) {
        document.cookie = name + "=; Max-Age=0; path=/; domain=.titan-app.fr; SameSite=Lax";
      }
    }
  }

  function setChoice(choice) {
    const persisted = remember(choice);
    if (banner) { banner.remove(); banner = null; reserveRoom(); }
    if (choice === "granted") {
      window["ga-disable-" + ID] = false;
      // If storage is unavailable, don't start analytics; show the choice on next visit.
      if (persisted) initTag();
    } else {
      window["ga-disable-" + ID] = true;
      if (typeof window.gtag === "function") {
        window.gtag("consent", "update", { analytics_storage: "denied" });
      }
      try { localStorage.removeItem(PENDING); } catch { /* storage disabled */ }
      expireAnalyticsCookies();
      if (started) location.reload(); // Unload the script after revocation.
    }
  }

  function showBanner() {
    if (banner) return;
    const make = (tag, content, props = {}) => Object.assign(document.createElement(tag), { textContent: content }, props);
    banner = make("section", "", { className: "titan-ga4-banner" });
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "Mesure d’audience");
    const controls = make("div", "", { className: "titan-ga4-controls" });
    const deny = make("button", "Refuser", { type: "button" }), agree = make("button", "Accepter", { type: "button" });
    deny.addEventListener("click", () => setChoice("denied"));
    agree.addEventListener("click", () => setChoice("granted"));
    controls.append(make("a", "Confidentialité", { href: "/legal_privacy" }), deny, agree);
    banner.append(make("p", "Mesurer les visites et leur provenance avec Google Analytics\u202f? Aucun suivi Google sans ton accord."), controls);
    document.body.appendChild(banner);
    reserveRoom();
    window.addEventListener("resize", reserveRoom);
  }

  function addSettingsButton() {
    settingsButton = document.createElement("button");
    settingsButton.type = "button";
    settingsButton.className = "titan-ga4-settings";
    settingsButton.textContent = "Gérer la mesure d’audience";
    settingsButton.addEventListener("click", showBanner);
    document.addEventListener("click", event => {
      if (!(event.target instanceof Element) || !event.target.closest("[data-ga4-open]")) return;
      showBanner();
      banner.tabIndex = -1; // Asked for by the person: the keyboard and the screen reader go to the question.
      banner.focus({ preventScroll: true });
    });
    // On pages with a footer the button lives there, in the flow, like any other link: nothing floats over the content.
    const footer = document.querySelector(".pub-footer .pub-wrap") || document.querySelector("body > footer, .pub-footer");
    if (footer) footer.appendChild(settingsButton);
    else { settingsButton.classList.add("is-floating"); document.body.appendChild(settingsButton); }
  }

  function addStyles() {
    const style = document.createElement("style");
    // The values of css/titan/jetons.css, written out: this script also runs on pages that do not load it. A refusal and a yes weigh the
    // same (ENT-04). The page keeps a bottom margin of the banner's height, and the button that saves a session rises above it.
    style.textContent = [
      ".titan-ga4-banner,.titan-ga4-settings{font-family:Archivo,system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}",
      ".titan-ga4-banner{position:fixed;z-index:10001;inset:auto 0 0;box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 24px;padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--trait,rgba(19,36,42,.13));background:var(--fond-feuille,#FFFFFF);color:var(--encre,#13242A)}",
      ".titan-ga4-banner p{flex:0 1 auto;margin:0;max-width:none;font-size:.875rem;line-height:1.43;color:inherit;text-wrap:pretty}",
      ".titan-ga4-controls{display:flex;flex:0 1 420px;gap:8px}",
      ".titan-ga4-controls>*{flex:1 1 0;min-width:0;min-height:44px;box-sizing:border-box;padding:4px 8px;border:0;border-radius:8px;font:700 .875rem/1.3 Archivo,system-ui,sans-serif}",
      ".titan-ga4-controls a{flex:0 1 auto;display:flex;align-items:center;padding-inline:0 8px;color:var(--encre-2,#3E4E54);font-weight:500;text-decoration:underline;text-underline-offset:3px}",
      ".titan-ga4-controls button{background:var(--creux-2,#DDE4E1);color:var(--encre,#13242A);text-align:center;cursor:pointer}",
      ".titan-ga4-settings{display:block;min-height:44px;padding:0;border:0;background:none;color:var(--encre-2,#3E4E54);font-size:.875rem;font-weight:500;text-align:start;cursor:pointer}",
      "@media(hover:hover){.titan-ga4-controls button:hover{opacity:.82}.titan-ga4-settings:hover{color:var(--encre,#13242A);text-decoration:underline;text-underline-offset:3px}}",
      ".titan-ga4-settings.is-floating{position:fixed;z-index:10000;left:16px;bottom:env(safe-area-inset-bottom,0px)}",
      ".titan-ga4-settings:focus-visible,.titan-ga4-banner :focus-visible{outline:3px solid var(--cyan,#B8107A);outline-offset:2px}",
      "html.titan-ga4-open body{padding-bottom:var(--ga4-h,0px)}",
      // Not over the side rail of the app, nor over its tab bar; the choice reopens from Réglages.
      "@media(min-width:700px){body[data-territory] .titan-ga4-banner{left:var(--rail,88px)}}",
      "@media(max-width:699.98px){body[data-territory]:not([data-en-seance]) .titan-ga4-banner{bottom:calc(var(--tabbar,64px) + env(safe-area-inset-bottom,0px));padding-bottom:12px}html.titan-ga4-open .saisie-pied{bottom:var(--ga4-h,0px)}}",
      "body[data-territory] .titan-ga4-settings,body[data-shell=none] .titan-ga4-settings,body:has(.auth-card) .titan-ga4-settings{display:none}",
      "@media(prefers-reduced-motion:no-preference){.titan-ga4-banner{animation:titan-ga4-in .12s ease-out both}@keyframes titan-ga4-in{from{opacity:0}}}"
    ].join("");
    document.head.appendChild(style);
  }

  // Keeps the end of the page reachable above the open banner.
  function reserveRoom() {
    const root = document.documentElement;
    if (!banner) { root.classList.remove("titan-ga4-open"); root.style.removeProperty("--ga4-h"); return; }
    root.style.setProperty("--ga4-h", Math.ceil(banner.getBoundingClientRect().height) + "px");
    root.classList.add("titan-ga4-open");
  }

  function boot() {
    pendingTime();
    addStyles();
    addSettingsButton();
    if (savedChoice() === "granted") initTag();
    if ((savedChoice() === null || (savedChoice() === "granted" && !coversOrigin())) && !EXCLUDED.test(location.pathname)) showBanner();
    window.addEventListener("storage", event => {
      if ((event.key === KEY || event.key === "titan_ga4_internal") && event.newValue !== event.oldValue) location.reload();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
