/* TITAN — application shell.
   Gives the navigation (js/app/shell-nav.js) the live account, and owns the one-line banner (offline, sends waiting), the keyboard
   shortcuts, the back link, toasts and sheets. Replaces the legacy injectSidebar / showNotification / titanSetSyncStatus globals. */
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
  const AVATARS = NAV.AVATARS;

  let explicitSync = null;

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
      avatar: AVATARS.includes(s?.avatar) ? s.avatar : "scout",
      frame: guest ? null : look().frame,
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

  /* Ce qui n'est pas encore parti, en une ligne sous l'en-tête. Rien quand tout va bien : personne n'a besoin de le lire. */
  function etatEnvois() {
    const liste = window.TitanQueue?.list?.() || [], n = liste.length, refusees = liste.filter((x) => x.status === "error" && !x.deferred).length;
    const compte = (k) => `${k} séance${k > 1 ? "s" : ""}`, attente = n ? `${compte(n)} en attente` : "";
    if (!navigator.onLine) return { etat: "offline", texte: user().guest ? "Hors ligne, tes séances restent sur cet appareil." : attente ? `Hors ligne, ${attente}` : "Hors ligne, tes séances seront envoyées plus tard." };
    // Une valeur refusée ne partira pas seule : elle passe avant ce qui attend le réseau.
    if (refusees && !user().guest) return { etat: "error", texte: `${compte(refusees)} à corriger` };
    if (explicitSync) return { etat: "error", texte: attente || explicitSync };
    return attente && !user().guest ? { etat: "pending", texte: attente } : null;
  }
  /** Pose une ligne sous l'en-tête de la page, ou au début du contenu quand la page n'en a pas. */
  function sousEntete(el) {
    const main = document.querySelector("main");
    const tete = main?.querySelector(":scope > header, :scope > * > header:first-child, .asc-page-head");
    if (tete) { if (tete.nextElementSibling !== el) tete.after(el); } else if (main && main.firstElementChild !== el) main.prepend(el);
  }
  /* Ce que le lecteur d'écran entend quand l'état change. Une région n'est lue que si elle est dans la page avant ses mots : celle-ci y est
     toujours, vide ; le bandeau, lui, se voit. À l'ouverture d'une page, le bandeau se lit à sa place et rien ne s'annonce. */
  let entendu = null;
  function direEtat(v) {
    const avant = entendu, dit = v?.texte || "", revenu = avant?.etat === "offline" && v?.etat !== "offline";
    entendu = { etat: v?.etat || "", dit };
    if (!avant || (avant.etat === entendu.etat && avant.dit === dit)) return;
    const region = document.querySelector("[data-etat-dit]");
    if (region) region.textContent = revenu ? `De nouveau en ligne${dit ? `, ${dit}` : ""}.` : dit;
  }
  function bandeau() {
    let el = document.querySelector("[data-bandeau]");
    const v = etatEnvois();
    direEtat(v);
    if (!v) { el?.remove(); return; }
    if (!el) {
      el = document.createElement("div");
      el.className = "coq-bandeau";
      el.setAttribute("data-bandeau", "");
    }
    el.dataset.etat = v.etat;
    const detail = v.etat !== "offline" && document.body.dataset.entree !== "reglages";
    NAV.put(el, `<p>${esc(v.texte)}</p>${detail ? '<a href="/reglages#envois">Voir</a>' : ""}`);
    sousEntete(el);
  }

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
    const restoreFocus = NAV.garderFocus();
    const u = user();
    NAV.mount(u);
    if (!document.querySelector("[data-etat-dit]")) {
      const dit = document.createElement("p");
      dit.className = "hors-ecran";
      dit.setAttribute("role", "status");
      dit.setAttribute("data-etat-dit", "");
      root.append(dit);
    }
    bandeau();
    // The account the next page will draw before its scripts are read. A profile still loading keeps what the device remembers.
    if (window.state?.user?.id) NAV.remember(u);
    // Drawn before the content on the first frame, the tab bar goes back to the end of the page, where a keyboard meets it last.
    const tabs = document.querySelector(".asc-tabbar");
    if (tabs && document.readyState !== "loading" && !tabs.dataset.placed) {
      tabs.dataset.placed = "1";
      if (tabs.nextElementSibling) root.append(tabs);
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
  function sheet({ title = "", body = "", onClose, dock = null } = {}) {
    const restoreFocus = NAV.garderFocus();
    const d = document.createElement("dialog");
    d.className = "asc-sheet";
    d.setAttribute("aria-label", title);
    d.innerHTML = `<div class="asc-sheet-body"><div class="asc-sheet-head"><h2 class="asc-h2">${esc(title)}</h2><button type="button" class="asc-btn asc-btn-ghost asc-btn-icon" data-close aria-label="Fermer">${icon("close")}</button></div><div data-sheet-content></div></div>`;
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
      window.TitanUI?.suivreRetour(d);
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
  /** Le réglage « Animations » (js/app/reglages.js) : réduites sur demande, sinon TITAN suit l'appareil. */
  const motion = {
    reduced: motionReduced,
    set(reduites) {
      try { if (reduites) localStorage.setItem(MOTION_KEY, "reduced"); else localStorage.removeItem(MOTION_KEY); } catch {}
      applyMotion();
    },
  };

  /* ---------- Revenir ----------
     Le lien « Retour » d'un écran ouvert depuis un autre ramène là d'où l'on vient. Sans page de TITAN avant lui (lien partagé, nouvel
     onglet), il suit son adresse : l'écran parent. */
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.("a[data-retour]");
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    let deTitan = false;
    try { const d = new URL(document.referrer); deTitan = d.origin === location.origin && d.pathname + d.search !== location.pathname + location.search; } catch { /* pas de page précédente */ }
    if (!deTitan || history.length < 2) return;
    e.preventDefault();
    if (window.TitanUI?.reculer) window.TitanUI.reculer(); else history.back();
  });

  /* ---------- Clavier ----------
     N ouvre une séance, « / » va à la recherche de la page. Jamais pendant une saisie, dans une feuille, ni avec une autre touche ;
     N ne quitte pas non plus une séance commencée. */
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.isComposing || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.body.dataset.shell === "none" || document.body.classList.contains("gps-on") || document.querySelector("dialog[open]")) return;
    if (e.target.closest?.("input, textarea, select, [contenteditable], [role=slider], [role=listbox], [role=grid]")) return;
    if (e.key === "n" || e.key === "N") {
      if (["/training", "/seance-live", "/sortie"].includes(location.pathname.replace(/\.html$/, ""))) return;
      e.preventDefault();
      if (window.TitanNouvelle) window.TitanNouvelle.ouvrir(); else location.assign("/training");
    } else if (e.key === "/") {
      const champ = [...document.querySelectorAll('main input[type="search"]')].find((c) => !c.disabled && c.getClientRects().length);
      // Une page dont la recherche est fermée a son icône ; le raccourci l'ouvre, sans y écrire sa propre touche.
      const icone = champ ? null : document.querySelector('main [data-outil="chercher"]');
      if (!champ && !icone) return;
      e.preventDefault();
      if (champ) champ.focus(); else icone.click();
    }
  });

  /* ---------- Verification request alert (BOT06) ----------
     An administrator can ask a player to confirm something; the request stays readable on /recours. While one is open, the
     Accueil and Réglages say it in one line, as the app does (VerificationBanner.tsx). The other pages do not ask: a line
     that arrives late would push down the fields of a session. It informs and links; it never blocks or decides anything. */
  const PAGES_AVIS = () => document.body?.dataset?.territory === "qg" || document.body?.dataset?.entree === "reglages";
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
      el.className = "coq-bandeau";
      el.setAttribute("role", "alert");
      el.setAttribute("data-verify-alert", "");
      sousEntete(el);
    }
    el.innerHTML = `<p>L’équipe attend ${open > 1 ? `${Number(open)} réponses` : "une réponse"} de ta part.</p><a href="/recours#verification">Répondre</a>`;
  }
  async function checkVerification(force) {
    const u = user();
    const client = window.titanClient;
    if (u.guest || !u.id || !client || typeof client.rpc !== "function" || document.body?.dataset?.shell === "none" || !PAGES_AVIS()) return;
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
  let flagsInFlight = null, flagsAskedFor;
  const FLAGS_RETRY_MS = 60 * 1000;
  /** opening: the page's first read. Its failure does not start the minute: the journal's arrival asks once more. */
  function refreshFlags(force, opening = false) {
    // One request at a time and per account; a failure is not retried before a minute, so a server without the function is not
    // hammered. The visitor's request still running when the session comes back must not stand for the account's: its answer is
    // dropped, and the open features would then stay hidden until the next visit.
    const id = flagsIdentity();
    if (flagsInFlight && !force && flagsAskedFor === id) return flagsInFlight;
    flagsAskedFor = id;
    const run = doRefreshFlags(force, opening).finally(() => { if (flagsInFlight === run) flagsInFlight = null; });
    flagsInFlight = run;
    return run;
  }
  async function doRefreshFlags(force, opening) {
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
    const retryLater = () => { if (run === flagsRun && !opening) flagsAt = Math.max(flagsAt, Date.now() - FLAGS_TTL_MS + FLAGS_RETRY_MS); };
    try {
      const client = window.titanClient || (typeof window.waitForTitanSupabase === "function" ? await window.waitForTitanSupabase() : null);
      if (!client || typeof client.rpc !== "function") return retryLater();
      // Without this account's session (the sign-in service is down), the client would ask as a visitor: that answer is not the account's.
      if (id && client.auth?.getSession && (await client.auth.getSession()).data?.session?.user?.id !== id) return retryLater();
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
  /** Le village a pris la place de l'Atlas, du hameau et du carnet des trouvailles : lui ouvert, eux restent fermés partout, quoi que dise leur drapeau. */
  const REMPLACES = new Set(["screens.atlas", "screens.hameau", "screens.trouvailles"]);
  window.titanFlags = {
    enabled: (key, fallback = false) => (flagValues["screens.village"] === true && REMPLACES.has(key) ? false : typeof flagValues[key] === "boolean" ? flagValues[key] : Boolean(fallback)),
    refresh: () => refreshFlags(true),
  };
  window.addEventListener("titan:account-changing", () => { flagsRun++; flagsOwner = undefined; flagValues = {}; flagsAt = 0; });
  ["titan:account-changed", "titan:history-updated"].forEach((ev) => window.addEventListener(ev, () => refreshFlags(ev === "titan:account-changed")));
  // A tab left open for hours (a live session, the Communauté) also picks up a switched-off feature: on return to the tab, at most
  // once per TTL (refreshFlags returns early while the cached values are fresh).
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refreshFlags(false); });

  /* ---------- Les douze semaines de la colonne (shell-nav.js) ----------
     Calculées seulement sur l'écran où elles se voient, quand le carnet est lu et que rien d'autre ne presse. */
  function douzeSemaines() {
    const u = user(), D = window.TitanData, P = window.TitanProgress, F = window.TitanFormat;
    if (u.guest || !u.id || !D?.logs || !P?.summarize || !F?.weekStart || !window.matchMedia("(min-width: 1100px) and (min-height: 1040px)").matches) return;
    const lundi = F.weekStart(new Date()), logs = D.logs();
    NAV.semaines(u.id, Array.from({ length: 12 }, (_, k) => P.summarize(P.weekLogs(logs, F.addDays(lundi, 7 * (k - 11)))).minutes));
  }
  let semainesPrevues = false;
  window.addEventListener("titan:history-updated", () => {
    if (semainesPrevues) return;
    semainesPrevues = true;
    (window.requestIdleCallback || setTimeout)(() => { semainesPrevues = false; douzeSemaines(); });
  });

  /* ---------- Legacy compatibility ---------- */
  window.titanShell = { refresh, toast, sheet, confirm, user, look, motion, sousEntete, esc };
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
    // Une copie hors ligne incomplète (pwa.js, sessions.js) n'est pas un changement perdu : rien à dire ici.
    if (status === "error" && /hors ligne/i.test(message)) return;
    // Jamais le message brut d'une erreur : soit la page est en retard sur un autre appareil, soit l'envoi se refera tout seul.
    explicitSync = status !== "error" ? null : /recharge la page/i.test(message) ? "Modifié sur un autre appareil. Recharge la page." : "Tes derniers changements ne sont pas encore enregistrés";
    refresh();
  };

  ["titan:adventure-updated", "titan:history-updated", "titan:pending-changed", "titan:flags-updated", "online", "offline"].forEach((ev) =>
    window.addEventListener(ev, () => {
      if (ev === "online") explicitSync = null;
      refresh();
    }),
  );
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
  else render();
  // The first read waits until the page knows who is here (js/main.js restores the account on DOMContentLoaded): read earlier, a signed-in
  // person was served the visitor's flags, or none, until the journal had arrived. The client itself waits for the session before it asks.
  // Read in that same event, not after it: the screens that draw next find the flags in place.
  const firstFlags = () => void refreshFlags(false, true);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", firstFlags);
  else firstFlags();
})();
