/* TITAN 300 — application shell.
   One navigation for every app page: desktop rail, mobile top bar and tab bar.
   Also owns toasts, sheets and the sync indicator, and replaces the legacy
   injectSidebar / showNotification / titanSetSyncStatus globals in place. */
(function () {
  "use strict";
  const icon = (n, c) => (window.titanIcon ? window.titanIcon(n, c) : "");
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  window.titanEsc = esc;

  // Launched from the Android app (Trusted Web Activity): remembered so store rules can be respected.
  try {
    if (new URLSearchParams(location.search).get("source") === "twa" || document.referrer.startsWith("android-app://")) localStorage.setItem("titan_twa", "1");
  } catch {}
  window.titanInAndroidApp = () => {
    try {
      return localStorage.getItem("titan_twa") === "1";
    } catch {
      return false;
    }
  };

  /* The navigation model and its markup live in shell-nav.js, which draws them on the first frame of the page. */
  const NAV = window.titanShellNav;
  const TERRITORIES = NAV.TERRITORIES;
  const SECONDARY = NAV.SECONDARY;
  /* Pages of a territory; a page opts in with <nav class="asc-subnav" data-subnav></nav>. */
  const SUBNAV = {
    progres: () => NAV.PROGRESS,
    seance: () => [{ label: "Enregistrer", href: "/training" }, ...NAV.planning()],
  };
  const AVATARS = NAV.AVATARS;

  let syncState = { state: navigator.onLine ? "local" : "offline", label: "" };
  let explicitSync = null;

  function territory() {
    return document.body.dataset.territory || "";
  }

  function snapshot() {
    const id = window.state?.user?.id;
    if (!id) return null;
    if (window.TitanAdventure?.snapshot?.owner === id) return window.TitanAdventure.snapshot;
    try {
      const s = JSON.parse(localStorage.getItem("titan_adventure_v1:" + id) || "null");
      return s?.owner === id ? s : null;
    } catch {
      return null;
    }
  }

  function user() {
    const u = window.state?.user || {};
    const s = snapshot();
    const guest = !u.id || String(u.id).startsWith("guest_");
    return {
      id: u.id || null,
      guest,
      name: guest ? "Découverte" : u.name || u.username || "Athlète",
      level: Number(s?.level ?? u.level ?? 1) || 1,
      avatar: AVATARS.includes(s?.avatar) ? s.avatar : "scout",
      frame: guest ? null : look().frame,
      rank: window.TitanEffort?.rank?.(Number(s?.level ?? u.level ?? 1) || 1)?.id || "eclaireur",
    };
  }

  /* Server-resolved appearance is distinct from the raw profile preference. Permanent purchases
     remain visible after Titan+ ends; temporary access expires. Old servers use a conservative fallback. */
  const PLUS_PIECES = new Set(["frame-aegis", "frame-frost", "map-aurora", "card-obsidian"]);
  function look() {
    const u = window.state?.user || {};
    const access = window.titanAppearanceAccess?.owner === u.id ? window.titanAppearanceAccess : null;
    const a = access?.appearance || u.appearance || {};
    const ends = access ? access.endsAt : u.elite_ends_at;
    const plus = u.is_elite === true && !u.elite_refunded_at && (!ends || Date.parse(ends) > Date.now()) && (!access || access.plusActive);
    const out = {};
    for (const k of ["frame", "map", "card"]) {
      const v = String(a[k] || "");
      if (!/^[a-z]+-[a-z]+$/.test(v) || v.endsWith("-default") || v === "frame-standard") continue;
      if (access) {
        if (!access.permanent.includes(v) && !(plus && access.temporary.includes(v))) continue;
      } else if (PLUS_PIECES.has(v) && !plus) continue;
      out[k] = v;
    }
    return out;
  }

  function computeSync() {
    if (!navigator.onLine) return { state: "offline", label: "Hors ligne — tes séances restent sur cet appareil" };
    const pending = window.TitanQueue?.list?.().length || 0;
    if (explicitSync?.state === "error") return explicitSync;
    if (pending) return { state: "pending", label: `${pending} séance${pending > 1 ? "s" : ""} en attente de synchronisation` };
    if (user().guest) return { state: "local", label: "Sur cet appareil" };
    return { state: "cloud", label: "Synchronisé" };
  }

  // Restore only the exact navigation destination whose node this render replaces.
  function retainNavigationFocus() {
    const active = document.activeElement;
    const region = active?.closest(".asc-rail, .asc-topbar, .asc-tabbar, [data-subnav]");
    const selector = active?.matches("a[href]") ? "a[href]" : active?.matches("[data-shell-more]") ? "[data-shell-more]" : null;
    if (!region || !selector) return () => {};
    const href = active.getAttribute("href");
    const peers = () => [...region.querySelectorAll(selector)].filter(el => el.getAttribute("href") === href);
    const position = peers().indexOf(active);
    return () => {
      if (active.isConnected || document.activeElement !== document.body || document.querySelector("dialog[open]")) return;
      peers()[position]?.focus({ preventScroll: true });
    };
  }

  const put = NAV.put;

  function render() {
    const root = document.body;
    if (!root.classList.contains("asc")) return;
    if (root.dataset.shell === "none") {
      // Focused flows (onboarding): no navigation, but toasts still have a home.
      if (!document.querySelector(".asc-toasts")) {
        const t = document.createElement("div");
        t.className = "asc-toasts";
        t.setAttribute("role", "status");
        t.setAttribute("aria-live", "polite");
        root.append(t);
      }
      return;
    }
    const restoreFocus = retainNavigationFocus();
    const u = user();
    syncState = computeSync();
    NAV.mount(u, syncState);
    const status = document.getElementById("qg-sync");
    if (status && status.textContent !== syncState.label) status.textContent = syncState.label;
    // The account the next page will draw before its scripts are read. A profile still loading keeps what the device remembers.
    if (window.state?.user?.id) NAV.remember(u);
    // Drawn before the content on the first frame, the tab bar goes back to the end of the page, where a keyboard meets it last.
    const tabs = document.querySelector(".asc-tabbar");
    if (tabs && document.readyState !== "loading" && !tabs.dataset.placed) {
      tabs.dataset.placed = "1";
      if (tabs.nextElementSibling) root.append(tabs);
    }

    const sub = document.querySelector("[data-subnav]");
    // The persistent tab already opens Journal. Static HTML retains all
    // destinations when JavaScript is unavailable.
    const pages = SUBNAV[territory()]?.();
    if (sub && pages) {
      const here = location.pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/";
      sub.setAttribute("aria-label", "Pages de " + (NAV.model().primary.find((t) => t.id === NAV.territory())?.label || TERRITORIES.find((t) => t.id === territory())?.label || "la section"));

      put(sub, pages.map((p) => `<a href="${p.href}"${here === p.href ? ' aria-current="page"' : ""}>${esc(p.label)}</a>`).join(""));
      // B3 MAQ-19: on a phone the row scrolls sideways; the current page is brought into the row (never the page itself), so
      // « Objectifs » no longer reads « Obje… » at the right edge.
      const cur = sub.querySelector('[aria-current="page"]');
      if (cur && sub.scrollWidth > sub.clientWidth) {
        const box = sub.getBoundingClientRect(), at = cur.getBoundingClientRect();
        if (at.left < box.left || at.right > box.right) sub.scrollLeft += at.left - box.left - (box.width - at.width) / 2;
      }
    }

    if (!document.querySelector(".asc-toasts")) {
      const t = document.createElement("div");
      t.className = "asc-toasts";
      t.setAttribute("role", "status");
      t.setAttribute("aria-live", "polite");
      root.append(t);
    }
    restoreFocus();
  }

  let renderQueued = false;
  function refresh() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      render();
    });
  }

  /* ---------- Toasts ---------- */
  const QUIET = /^(DB|SYNC|CLOUD|SAUVEGARDE)|SUPABASE|POSTGREST|PGRST|TABLE\(S\) A VERIFIER|DB MODE SECOURS/i;
  function sentence(s) {
    const v = String(s || "").trim();
    if (!v) return "";
    if (v === v.toUpperCase() && /[A-ZÀ-Ü]{3}/.test(v)) return v.charAt(0) + v.slice(1).toLowerCase();
    return v;
  }
  function toast({ type = "info", title = "", message = "", timeout = 4800 } = {}) {
    const box = document.querySelector(".asc-toasts");
    if (!box) return null;
    const kind = { success: "ok", ok: "ok", level: "ok", error: "err", err: "err", warning: "warn", warn: "warn" }[type] || "info";
    const ic = { ok: "check", err: "alert", warn: "alert", info: "info" }[kind];
    const el = document.createElement("div");
    el.className = `asc-toast ${kind}`;
    el.innerHTML = `${icon(ic)}<div>${title ? `<strong>${esc(sentence(title))}</strong>` : ""}${message ? `<p>${esc(message)}</p>` : ""}</div>`;
    el.addEventListener("click", () => el.remove());
    box.append(el);
    while (box.children.length > 3) box.firstElementChild.remove();
    if (timeout) setTimeout(() => el.remove(), timeout);
    return el;
  }

  /* ---------- Sheets ---------- */
  function sheet({ title = "", eyebrow = "", body = "", onClose, dock = null } = {}) {
    const restoreFocus = retainNavigationFocus();
    const d = document.createElement("dialog");
    d.className = "asc-sheet";
    d.setAttribute("aria-label", title);
    d.innerHTML = `<div class="asc-sheet-body"><div class="asc-sheet-head"><div class="asc-stack-sm">${eyebrow ? `<p class="asc-eyebrow">${esc(eyebrow)}</p>` : ""}<h2 class="asc-h2">${esc(title)}</h2></div><button type="button" class="asc-btn asc-btn-ghost asc-btn-icon" data-close aria-label="Fermer">${icon("close")}</button></div><div data-sheet-content></div></div>`;
    const content = d.querySelector("[data-sheet-content]");
    if (body instanceof Node) content.append(body);
    else content.innerHTML = body;
    d.querySelector("[data-close]").addEventListener("click", () => d.close());
    d.addEventListener("click", (e) => {
      if (e.target === d) d.close();
    });
    d.addEventListener("close", () => {
      d.remove();
      onClose?.();
      restoreFocus();
    });
    if (dock) {
      d.classList.add("jr-detail");
      dock.append(d);
      d.addEventListener("keydown", event => {
        if (event.key === "Escape" && !event.defaultPrevented) d.close();
      });
      d.show();
    } else {
      document.body.append(d);
      d.showModal();
    }
    return d;
  }

  /** Accessible confirmation; resolves true only on an explicit confirm. `action` may be async and throw. */
  function confirm({ title = "", message = "", detail = "", confirmLabel = "Confirmer", danger = false, action } = {}) {
    return new Promise((resolve) => {
      let done = false, pending = false;
      const body = document.createElement("div");
      body.className = "asc-stack";
      body.innerHTML = `${message ? `<p>${esc(message)}</p>` : ""}${detail ? `<p class="asc-small asc-muted">${esc(detail)}</p>` : ""}<p class="asc-small asc-muted" role="status" data-progress></p><p class="asc-small" role="alert" data-error></p>
        <div class="asc-confirm-actions"><button type="button" class="asc-btn asc-btn-secondary" data-cancel>Annuler</button><button type="button" class="asc-btn ${danger ? "asc-btn-danger" : "asc-btn-primary"}" data-ok>${esc(confirmLabel)}</button></div>`;
      const d = sheet({ title, body, onClose: () => !done && resolve(false) });
      const cancel = body.querySelector("[data-cancel]");
      cancel.addEventListener("click", () => d.close());
      const ok = body.querySelector("[data-ok]");
      const close = d.querySelector("[data-close]");
      const progress = body.querySelector("[data-progress]");
      const errorText = body.querySelector("[data-error]");
      const setPending = value => {
        pending = value;
        d.setAttribute("aria-busy", String(value));
        ok.disabled = cancel.disabled = close.disabled = value;
        progress.textContent = value ? "Action en cours…" : "";
      };
      // Block user dismissal only. Account guards must still be able to call close().
      d.addEventListener("cancel", e => { if (pending) e.preventDefault(); });
      d.addEventListener("click", e => {
        if (pending && (e.target === d || e.target.closest?.("[data-close], [data-cancel]"))) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      }, true);
      ok.addEventListener("click", async () => {
        if (pending || done || !d.open) return;
        errorText.textContent = "";
        setPending(true);
        try {
          if (action) await action();
          done = true;
          resolve(true);
          d.close();
        } catch (error) {
          errorText.textContent = error?.message || "Action impossible pour le moment.";
          setPending(false);
          if (d.open) ok.focus();
        }
      });
      (danger ? cancel : ok).focus();
    });
  }

  /* Calmer interface on request; the system "reduce motion" setting is always honoured by the stylesheet. */
  const MOTION_KEY = "titan_motion_v1";
  function motionReduced() {
    try { return localStorage.getItem(MOTION_KEY) === "reduced"; } catch { return false; }
  }
  function applyMotion() {
    if (motionReduced()) document.documentElement.setAttribute("data-motion", "reduced");
    else document.documentElement.removeAttribute("data-motion");
  }
  applyMotion();
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-motion-toggle]");
    if (!button) return;
    try { localStorage.setItem(MOTION_KEY, motionReduced() ? "default" : "reduced"); } catch {}
    applyMotion();
    button.setAttribute("aria-pressed", String(motionReduced()));
    const sub = button.querySelector(".asc-row-sub");
    if (sub) sub.textContent = motionReduced() ? "Activées" : "Selon les réglages de ton appareil";
  });

  /* Secondary destinations on mobile: one tap from the top bar, out of the main tab bar. */
  function openMore() {
    const links = [...NAV.planning(), ...NAV.PROGRESS, ...NAV.model().secondary, NAV.SETTINGS];
    const here = location.pathname.replace(/\.html$/, "").replace(/\/$/, "");
    const body = `<nav class="asc-list asc-more-list" aria-label="Plus">${links.map(t =>
      `<a class="asc-row" href="${t.href}"${here === t.href || NAV.territory() === t.id ? ' aria-current="page"' : ""}><span class="asc-row-icon">${icon(t.icon)}</span><span class="asc-row-main"><span class="asc-row-title">${esc(t.label)}</span></span>${icon("chevron")}</a>`
    ).join("")}</nav>
      <button type="button" class="asc-row asc-more-motion" data-motion-toggle aria-pressed="${motionReduced()}"><span class="asc-row-main"><span class="asc-row-title">Animations réduites</span><span class="asc-row-sub">${motionReduced() ? "Activées" : "Selon les réglages de ton appareil"}</span></span></button>
      <p class="asc-small asc-faint asc-more-legal"><a href="/legal_cgu">Conditions</a> · <a href="/legal_privacy">Confidentialité</a> · <a href="/changelog">Nouveautés</a></p>`;
    const dialog = sheet({ title: "Plus", body });
    // Hash links inside the current page (e.g. Profile → Preferences) keep the document alive.
    dialog.querySelector(".asc-more-list").addEventListener("click", event => {
      if (event.target.closest("a") && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) dialog.close();
    });
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-shell-more]")) openMore();
  });

  /* ---------- Verification request alert (BOT06) ----------
     An administrator can ask a player to confirm something; the request stays readable on /recours. While one is open
     this alert is shown on every app page. It informs and links; it never blocks or decides anything. */
  const VERIFY_RECHECK_MS = 5 * 60 * 1000;
  let verifyCheckedAt = 0;
  let verifyOwner = null;
  let verifyRun = 0;
  function showVerifyAlert(open) {
    const main = document.querySelector("main");
    let el = document.querySelector("[data-verify-alert]");
    if (!open || !main) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement("div");
      el.className = "asc-verify-alert";
      el.setAttribute("role", "alert");
      el.setAttribute("data-verify-alert", "");
      main.prepend(el);
    }
    const text = `${open > 1 ? "Des vérifications te sont demandées" : "Une vérification t’est demandée"} par l’équipe TITAN. Aucune sanction automatique : lis la demande et réponds.`;
    el.innerHTML = `${icon("info")}<span>${esc(text)}</span><a class="asc-btn asc-btn-secondary" href="/recours#verification">Lire et répondre</a>`;
  }
  async function checkVerification(force) {
    const u = user();
    const client = window.titanClient;
    if (u.guest || !u.id || !client || typeof client.rpc !== "function" || document.body?.dataset?.shell === "none") return;
    if (verifyOwner !== u.id) { verifyOwner = u.id; verifyCheckedAt = 0; showVerifyAlert(0); }
    if (!force && Date.now() - verifyCheckedAt < VERIFY_RECHECK_MS) return;
    verifyCheckedAt = Date.now();
    const run = ++verifyRun;
    try {
      const { data, error } = await client.rpc("titan_my_verification_requests_v1");
      if (run !== verifyRun || user().id !== u.id) return;
      // An older server without this function simply shows nothing.
      showVerifyAlert(error ? 0 : Math.max(0, Number(data?.open) || 0));
    } catch {
      if (run === verifyRun) showVerifyAlert(0);
    }
  }
  window.titanRefreshVerificationAlert = () => checkVerification(true);
  window.addEventListener("titan:account-changing", () => { verifyRun++; verifyOwner = null; verifyCheckedAt = 0; showVerifyAlert(0); });
  ["titan:account-changed", "titan:history-updated"].forEach((ev) => window.addEventListener(ev, () => checkVerification(ev === "titan:account-changed")));

  /* ---------- Feature flags (IDEA10, ADS17) ----------
     window.titanFlags.enabled("ads.web", true) answers with the server's value for this player when the flag exists, and with
     the given default when it does not (or when the server has none yet, or is out of reach). A flag the server switched off is
     false whatever the default, so a network, format or screen can be stopped without a release. Values are cached on the
     device for ten minutes, per account. Nothing in the app consumes a flag yet. */
  const FLAGS_TTL_MS = 10 * 60 * 1000;
  let flagValues = {};
  // undefined, not null: null is the visitor, whose cached flags must be read on the first refresh too (B2).
  let flagsOwner;
  let flagsAt = 0;
  let flagsRun = 0;
  const flagsCacheKey = (id) => "titan_flags_v1:" + (id || "anon");
  function flagsIdentity() {
    const u = user();
    return u.guest || !u.id ? null : u.id;
  }
  function readFlagsCache(id) {
    try {
      const raw = JSON.parse(localStorage.getItem(flagsCacheKey(id)) || "null");
      if (raw && typeof raw.at === "number" && raw.flags && typeof raw.flags === "object") return raw;
    } catch {}
    return null;
  }
  function cleanFlags(input) {
    const out = {};
    if (input && typeof input === "object") for (const [k, v] of Object.entries(input)) if (typeof v === "boolean" && /^[a-z][a-z0-9_.-]{2,48}$/.test(k)) out[k] = v;
    return out;
  }
  let flagsInFlight = null;
  const FLAGS_RETRY_MS = 60 * 1000;
  function refreshFlags(force) {
    // One request at a time; a failure is not retried before a minute, so a server without the function is not hammered.
    if (flagsInFlight && !force) return flagsInFlight;
    flagsInFlight = doRefreshFlags(force).finally(() => { flagsInFlight = null; });
    return flagsInFlight;
  }
  async function doRefreshFlags(force) {
    const id = flagsIdentity();
    if (flagsOwner !== id) {
      flagsOwner = id;
      const cached = readFlagsCache(id);
      const before = JSON.stringify(flagValues);
      flagValues = cached ? cleanFlags(cached.flags) : {};
      flagsAt = cached ? cached.at : 0;
      if (JSON.stringify(flagValues) !== before) window.dispatchEvent(new CustomEvent("titan:flags-updated"));
    }
    if (!force && Date.now() - flagsAt < FLAGS_TTL_MS) return;
    const run = ++flagsRun;
    const retryLater = () => { if (run === flagsRun) flagsAt = Math.max(flagsAt, Date.now() - FLAGS_TTL_MS + FLAGS_RETRY_MS); };
    try {
      const client = window.titanClient || (typeof window.waitForTitanSupabase === "function" ? await window.waitForTitanSupabase() : null);
      if (!client || typeof client.rpc !== "function") return retryLater();
      const { data, error } = await client.rpc("titan_feature_flags_v1");
      if (run !== flagsRun || flagsIdentity() !== id) return;
      // An older server without the function keeps what the device already has; the caller's default applies otherwise.
      if (error || !data || typeof data !== "object") return retryLater();
      const next = cleanFlags(data.flags);
      const changed = JSON.stringify(next) !== JSON.stringify(flagValues);
      flagValues = next;
      flagsAt = Date.now();
      try { localStorage.setItem(flagsCacheKey(id), JSON.stringify({ at: flagsAt, flags: flagValues })); } catch {}
      if (changed) window.dispatchEvent(new CustomEvent("titan:flags-updated"));
    } catch {
      retryLater();
    }
  }
  window.titanFlags = {
    enabled: (key, fallback = false) => (typeof flagValues[key] === "boolean" ? flagValues[key] : Boolean(fallback)),
    refresh: () => refreshFlags(true),
  };
  window.addEventListener("titan:account-changing", () => { flagsRun++; flagsOwner = undefined; flagValues = {}; flagsAt = 0; });
  ["titan:account-changed", "titan:history-updated"].forEach((ev) => window.addEventListener(ev, () => refreshFlags(ev === "titan:account-changed")));
  // A tab left open for hours (a live session, the Communauté) also picks up a switched-off feature: on return to the tab, at most
  // once per TTL (refreshFlags returns early while the cached values are fresh).
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refreshFlags(false); });

  /* ---------- Legacy compatibility ---------- */
  // Long destinations use their existing DOM and event handlers. A short explanation
  // still toggles inline. Only the large, explicitly marked sections get a back path.
  function setupSections(main) {
    if (!main) return;
    let active = null;
    const find = id => main.querySelector('[data-section-key="' + CSS.escape(id) + '"]');
    const back = document.createElement("button");
    back.type = "button";
    back.className = "asc-section-back";
    const redraw = new MutationObserver(() => {
      if (!active || (active.node.isConnected && !active.node.closest("[hidden]") && active.node.open)) return;
      const next = find(active.id);
      if (next && next.open && !next.closest("[hidden]")) show(next, false);
      else clear(false);
    });
    function clear(restore) {
      if (!active) return;
      const { id, y } = active;
      active = null;
      redraw.disconnect();
      back.remove();
      main.querySelectorAll("[data-section-path],[data-section-current]").forEach(el => {
        delete el.dataset.sectionPath;
        delete el.dataset.sectionCurrent;
      });
      delete main.dataset.sectionPath;
      const row = find(id);
      if (restore && row) {
        row.open = false;
        row.querySelector("summary")?.focus({preventScroll:true});
        window.scrollTo({top:y, behavior:"instant"});
      }
    }
    function show(row, focus) {
      const current = history.state?.titanSection;
      if (!current) return;
      redraw.disconnect();
      active = { ...current, node:row };
      row.open = true;
      row.dataset.sectionCurrent = "";
      for (let ancestor = row.parentElement; ancestor; ancestor = ancestor.parentElement) {
        ancestor.dataset.sectionPath = "";
        if (ancestor === main) break;
      }
      back.innerHTML = icon("chevron") + esc(current.label || row.dataset.sectionBack);
      if (!back.isConnected) main.prepend(back);
      if (focus) {
        back.focus({preventScroll:true});
        window.scrollTo({top:0, behavior:"instant"});
      }
      redraw.observe(main, {childList:true, subtree:true, attributes:true, attributeFilter:["hidden", "open"]});
    }
    function visit(row) {
      const titanSection = {id:row.dataset.sectionKey, y:window.scrollY, label:row.dataset.sectionBack};
      const url = new URL(location.href);
      url.hash = titanSection.id;
      history.pushState({...history.state, titanSection}, "", url);
      show(row, true);
    }
    main.addEventListener("click", event => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const summary = event.target.closest("details[data-section-key] > summary");
      const link = event.target.closest("[data-section-link]");
      const row = summary?.parentElement || (link && find(link.dataset.sectionLink));
      if (!row || active || row.hidden || row.closest("[hidden]") || (summary && row.open)) return;
      event.preventDefault();
      visit(row);
    });
    back.addEventListener("click", () => history.back());
    function restore() {
      const id = history.state?.titanSection?.id;
      if (active && active.id !== id) clear(true);
      const row = id && find(id);
      if (row && !active && !row.hidden && !row.closest("[hidden]")) show(row, true);
    }
    window.addEventListener("popstate", restore);
    window.addEventListener("titan:account-changing", () => {
      if (!active) return;
      clear(false);
      const { titanSection, ...previous } = history.state || {};
      history.replaceState(previous, "", location.pathname + location.search);
    });
    window.addEventListener("pageshow", restore);
    if (history.state?.titanSection) {
      // Asynchronous panels can arrive after pageshow on reload.
      const ready = new MutationObserver(() => {
        if (!history.state?.titanSection || active) return ready.disconnect();
        restore();
      });
      ready.observe(main, {childList:true, subtree:true, attributes:true, attributeFilter:["hidden"]});
    }
  }

  setupSections(document.querySelector("#qg, #communaute, #aventure, #semaine")?.closest("main"));
  window.titanShell = { refresh, toast, sheet, confirm, user, look, territories: TERRITORIES, esc };
  window.injectSidebar = refresh;
  window.injectMobileHeader = refresh;
  window.injectMobileNav = refresh;
  window.setupNotificationSystem = () => {};
  window.showNotification = function (type, title, message) {
    if (QUIET.test(String(title || "")) || QUIET.test(String(message || ""))) {
      if (type !== "error") return;
    }
    toast({ type, title, message });
  };
  window.showToast = (message, type = "info") => toast({ type, message });
  window.titanSetSyncStatus = function (status = "local", message = "") {
    explicitSync = status === "error" ? { state: "error", label: message || "Synchronisation impossible" } : null;
    refresh();
  };

  ["titan:adventure-updated", "titan:history-updated", "titan:pending-changed", "titan:flags-updated", "online", "offline"].forEach((ev) =>
    window.addEventListener(ev, () => {
      if (ev === "online") explicitSync = null;
      refresh();
    }),
  );
  window.addEventListener("offline", () =>
    toast({ type: "warn", title: "Hors ligne", message: "Tu peux continuer : tes séances restent sur cet appareil et partiront au retour du réseau." }),
  );
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
  else render();
  // A signed-in account is served after its session is ready (account-changed / history-updated); only a visitor needs an initial read.
  setTimeout(() => { if (!flagsIdentity()) refreshFlags(false); }, 0);
})();
