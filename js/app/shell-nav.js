/* TITAN — the navigation, drawn before the page.
   This small file is the first script of an application page (after icons.js and crest.js). It draws the rail, the top row of a
   phone and the tab bar at once, from what this device remembers of the account (name, level, portrait, frame, rank), so the
   navigation is on the very first frame of every page instead of arriving once all scripts are read. shell.js then calls the
   same `mount` with the live account: identical markup touches nothing. Nothing here talks to the server or decides anything. */
(function () {
  "use strict";
  const icon = (n, c) => (window.titanIcon ? window.titanIcon(n, c) : "");
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // The destinations stay in place while account flags load. B1 retains the
  // directory, pending count and its own secondary labels.
  // Shared by the rail, the mobile shortcuts and the in-page links.
  const PROGRESS = [
    { id: "progres", label: "Semaine", href: "/stats", icon: "chart" },
    { id: "records", label: "Records", href: "/records", icon: "trophy" },
    { id: "carriere", label: "Carrière", href: "/carriere", icon: "medal" },
    { id: "objectifs", label: "Objectifs", href: "/objectifs", icon: "target" },
  ];
  const PLAN = { id: "prevoir", label: "Planifier", href: "/prevoir", icon: "calendar" };
  const GPS = { id: "sortie", label: "Sortie GPS", href: "/sortie", icon: "route", flag: "screens.gps" };
  const SETTINGS = { id: "reglages", label: "Réglages", href: "/profile#preferences", icon: "settings" };
  const path = () => (window.location?.pathname || "").replace(/\.html$/, "").replace(/\/$/, "");
  const available = t => !t.flag || path() === t.href || window.titanFlags?.enabled?.(t.flag, false) === true;
  const planning = () => [PLAN, GPS].filter(available);
  const SECONDARY = [
    { id: "coaching", label: "Coaching", href: "/coaching", icon: "shield" },
    { id: "atelier", label: "Mon Atelier", href: "/boutique", icon: "sparkle" },
    { id: "aide", label: "Assistance", href: "/service", icon: "help" },
  ];
  const TERRITORIES_B1 = [
    { id: "qg", label: "Accueil", href: "/aujourdhui", icon: "home" },
    { id: "journal", label: "Journal", href: "/journal", icon: "journal" },
    { id: "seance", label: "Séance", href: "/training", icon: "plus", record: true },
    { id: "aventure", label: "Aventure", href: "/adventure", icon: "compass" },
    { id: "communaute", label: "Communauté", href: "/social", icon: "group" },
  ];
  const TERRITORIES = [...TERRITORIES_B1];
  const SECONDARY_B1 = [
    { id: "atelier", label: "Atelier — Personnalisation", href: "/boutique", icon: "sparkle" },
    { id: "coaching", label: "Coaching", href: "/coaching", icon: "shield" },
    { id: "aide", label: "Assistance", href: "/service", icon: "help" },
    { id: "fonctions", label: "Toutes les fonctions", href: "/fonctions", icon: "search" },
  ];
  const NAV_FLAG = "screens.nav_b1";
  const AVATARS = ["scout", "ranger", "keeper", "artisan", "navigator", "sentinel"];
  const KEY = "titan_shell_nav_v1";
  const GUEST = { id: null, guest: true, name: "Découverte", level: 1, avatar: "scout", frame: null, rank: "eclaireur" };

  /* Whether navigation A is on: the live flags once shell.js has them, the flags this device cached for the account before that
     (first frame), and off otherwise. A damaged cache is off. */
  let currentId = null;
  function b1() {
    // Critique C-04: until the shell has read the account's flags, the device's cached value is the answer (no flash of the other
    // navigation at load); the cache is rewritten with every server answer, so a closed flag closes it too.
    let cached = false;
    try {
      const raw = JSON.parse(localStorage.getItem("titan_flags_v1:" + (currentId || "anon")) || "null");
      cached = raw?.flags?.[NAV_FLAG] === true;
    } catch {}
    if (window.titanFlags?.enabled) return window.titanFlags.enabled(NAV_FLAG, cached) === true;
    return cached;
  }
  /* The territory a page declares, as navigation A reads it: the Progrès pages live under the Journal tab. */
  const territory = () => {
    const t = document.body?.dataset.territory || "";
    return t === "progres" ? "journal" : t;
  };
  const model = () => (b1() ? { primary: TERRITORIES_B1, secondary: SECONDARY_B1 } : { primary: TERRITORIES, secondary: SECONDARY });

  /* What the device remembers of the navigation's account: read strictly, so a damaged entry can only fall back to the visitor. */
  function remembered() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!v || typeof v !== "object" || v.guest) return GUEST;
      const name = typeof v.name === "string" ? v.name.slice(0, 60) : "";
      const level = Math.floor(Number(v.level));
      if (!name || !(level >= 1 && level <= 500)) return GUEST;
      return {
        id: typeof v.id === "string" ? v.id.slice(0, 64) : null,
        guest: false,
        name,
        level,
        avatar: AVATARS.includes(v.avatar) ? v.avatar : "scout",
        frame: typeof v.frame === "string" && /^[a-z]+-[a-z]+$/.test(v.frame) ? v.frame : null,
        rank: typeof v.rank === "string" && /^[a-z]+$/.test(v.rank) ? v.rank : "eclaireur",
      };
    } catch {
      return GUEST;
    }
  }
  function remember(u) {
    try {
      if (!u || u.guest) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify({ id: u.id, guest: false, name: u.name, level: u.level, avatar: u.avatar, frame: u.frame || null, rank: u.rank || "eclaireur" }));
    } catch {}
  }
  function forget() {
    try { localStorage.removeItem(KEY); } catch {}
  }

  function avatarImg(u) {
    return `<span class="asc-avatar"${u.frame ? ` data-frame="${esc(u.frame)}"` : ""}><img src="/assets/renaissance/${u.avatar}-s.webp" alt="" width="64" height="64" loading="lazy" decoding="async"></span>`;
  }
  /* The rank worn in the navigation: the sculpted crest when the rank has one, nothing otherwise (the level says it in words). */
  function crestImg(u, size) {
    const c = window.TitanCrest;
    if (u.guest || !c || !c.BADGES || c.BADGES.indexOf(u.rank) < 0) return "";
    return `<img class="asc-nav-crest" src="/assets/ranks/${u.rank}-256.webp" alt="" width="${size}" height="${size}" decoding="async" draggable="false">`;
  }
  /* B2 (B1 § 10.3): the number of things waiting for an answer in the Communauté, worn by its entry in navigation A only. It is
     counted from what the page already holds, never fetched for the badge: the Communauté page itself (friend requests received, an
     opened personal invitation, challenge, Cordée and Duo invitations, through window.TitanCommunityPending), or elsewhere the
     Cordée and Duo modules when the page loads them (the QG). A page that holds none of these shows no badge. */
  function pendingCount(parts) {
    const p = parts || {};
    const n = (v) => (Number.isInteger(v) && v > 0 ? v : 0);
    const list = (v) => (Array.isArray(v) ? v : []);
    return n(p.requestsIn) + (p.invitation ? 1 : 0)
      + list(p.challenges).filter((c) => c && c.my_status === "invited" && c.status !== "ended").length
      + list(p.cordees).filter((c) => c && c.status === "active" && c.myStatus === "invited").length
      + (p.buddy && p.buddy.status === "pending" && p.buddy.role === "invitee" ? 1 : 0);
  }
  function communityPending() {
    try {
      const full = window.TitanCommunityPending ? window.TitanCommunityPending() : null;
      if (Number.isInteger(full) && full >= 0) return full;
      const k = window.TitanCordeeView?.state?.();
      return pendingCount({ cordees: k && k.on ? k.cordees : [], buddy: window.TitanBuddy?.state?.() || null });
    } catch {
      return 0;
    }
  }
  /* `count` is the number worn by the Communauté entry in this drawing (0 draws no badge): mount draws the navigation twice, with the
     count and without it, so a change of the count alone is told apart from any other change (C2-06). */
  const badgeOf = (t, count) => (t.id === "communaute" ? count : 0);
  const badgeText = (count) => (count > 9 ? "9+" : String(count));
  const badgeHtml = (count, cls) => (count > 0 ? `<span class="${cls}" aria-hidden="true">${badgeText(count)}</span>` : "");
  const badgeName = (t, count) => `${t.label}, ${count} action${count > 1 ? "s" : ""} en attente`;
  const badgeLabel = (t, count) => (count > 0 ? ` aria-label="${esc(badgeName(t, count))}"` : "");

  function navLink(t, cls, pending) {
    const page = [...PROGRESS, PLAN, GPS].find(item => item.href === path())?.id || territory();
    const current = page === t.id ? ' aria-current="page"' : "";
    const count = badgeOf(t, pending);
    return `<a class="${cls}${t.record && cls === "asc-rail-link" ? " asc-rail-record" : ""}" href="${t.href}"${current}${badgeLabel(t, count)}>${icon(t.icon)}<span>${t.record && cls === "asc-rail-link" ? "Nouvelle séance" : t.label}</span>${badgeHtml(count, "asc-nav-badge")}</a>`;
  }

  // A refresh whose markup is identical touches nothing: no node is replaced, nothing repaints, no focus or hover is lost (EQ-006).
  function put(el, html) {
    if (el.__shellHtml === html) return;
    el.__shellHtml = html;
    el.innerHTML = html;
  }

  /* B2 C2-06: when only the number of the Communauté changed, only its badge changes (text, and the name of the link): the rest of the
     navigation, and the focus a keyboard or a screen reader holds in it, are left alone. `base` is the markup drawn without any badge;
     when it differs from the last one, something else changed and the region is drawn again as before. */
  function patchBadge(el, t, count, cls) {
    if (typeof el.querySelectorAll !== "function") return false;
    const links = [...el.querySelectorAll("a[href]")].filter((a) => a.getAttribute("href") === t.href);
    if (!links.length) return false;
    for (const link of links) {
      let badge = link.querySelector("." + cls);
      if (count > 0) {
        link.setAttribute("aria-label", badgeName(t, count));
        if (!badge) {
          badge = document.createElement("span");
          badge.className = cls;
          badge.setAttribute("aria-hidden", "true");
          // The tab bar wears it between the icon and the name; the rail after the name (the markup of navLink and of the tabs).
          const name = cls === "asc-tab-badge" ? link.querySelector(":scope > span:last-child") : null;
          if (name) link.insertBefore(badge, name);
          else link.append(badge);
        }
        badge.textContent = badgeText(count);
      } else {
        link.removeAttribute("aria-label");
        badge?.remove();
      }
    }
    return true;
  }
  function place(el, html, base, t, count, cls) {
    if (el.__shellHtml === html) return;
    if (t && el.__shellBase === base && el.__shellHtml !== undefined && patchBadge(el, t, count, cls)) {
      el.__shellHtml = html;
      return;
    }
    el.__shellBase = base;
    put(el, html);
  }

  let last = null;
  /** Draws (or updates) the rail, the top row and the tab bar for account `u` and sync state `sync`. */
  function mount(u, sync) {
    const root = document.body;
    if (!root || !root.classList.contains("asc") || root.dataset.shell === "none") return;
    sync = sync || { state: "local", label: "" };
    last = [u, sync];
    currentId = u && !u.guest ? u.id : null;
    const { primary, secondary } = model();
    const isB1 = primary === TERRITORIES_B1;
    root.dataset.nav = isB1 ? "b1" : "";
    const title = root.dataset.title || document.title.split("—")[0].trim();

    let rail = document.querySelector(".asc-rail");
    if (!rail) {
      rail = document.createElement("nav");
      rail.className = "asc-rail";
      rail.setAttribute("aria-label", "Navigation principale");
      root.prepend(rail);
    }
    // B2 C2-06: the count is read once per drawing; the badge is only worn with navigation A.
    const pending = isB1 ? communityPending() : 0;
    const community = [...primary, ...secondary].find((t) => t.id === "communaute") || null;
    const railHtml = (n) => `
      <a class="asc-brand" href="/aujourdhui" aria-label="TITAN, Accueil">${window.titanMark ? window.titanMark() : ""}TITAN</a>
      <div class="asc-rail-nav">
        ${primary.slice(0, 3).map(t => navLink(t, "asc-rail-link", n)).join("")}
        ${planning().map(t => navLink(t, "asc-rail-link", n)).join("")}
        <div class="asc-rail-group" role="group" aria-label="Progression">
          ${PROGRESS.map(t => navLink(t, "asc-rail-link", n)).join("")}
        </div>
        ${primary.slice(3).map(t => navLink(t, "asc-rail-link", n)).join("")}
      </div>
      <div class="asc-rail-sub">${[...secondary, SETTINGS].map(t => navLink(t, "asc-rail-link", n)).join("")}</div>
      <a class="asc-rail-foot" href="/profile"${u ? ` aria-label="Profil : ${esc(u.name)}${u.guest ? "" : `, niveau ${u.level}`}"${territory() === "profil" ? ' aria-current="page"' : ""}` : ""}>${avatarImg(u)}<span><strong>${esc(u.name)}</strong><small><span class="asc-sync" data-state="${sync.state}" title="${esc(sync.label)}"></span>${u.guest ? "Sur cet appareil" : `Niveau ${u.level}`}</small></span>${crestImg(u, 34)}</a>`;
    place(rail, railHtml(pending), railHtml(0), community, pending, "asc-nav-badge");

    let top = document.querySelector(".asc-topbar");
    if (!top) {
      top = document.createElement("header");
      top.className = "asc-topbar";
      root.prepend(top);
    }
    const isHome = territory() === "qg";
    put(top, `
      ${isHome ? `<a class="asc-brand" href="/aujourdhui" aria-label="TITAN">${window.titanMark ? window.titanMark() : ""}TITAN</a><span class="asc-topbar-title"></span>` : `<span class="asc-topbar-title">${esc(title)}</span>`}
      ${isHome ? '<span style="flex:1"></span>' : ""}
      ${isB1 ? `<a class="asc-btn asc-btn-ghost asc-btn-icon asc-find" href="/fonctions" aria-label="Toutes les fonctions"${territory() === "fonctions" ? ' aria-current="page"' : ""}>${icon("search")}</a>` : ""}
      <button type="button" class="asc-btn asc-btn-ghost asc-btn-icon asc-more" data-shell-more aria-label="Plus de destinations" aria-haspopup="dialog"${secondary.some((t) => t.id === territory()) ? ' aria-current="page"' : ""}>${icon("menu")}</button>
      <a class="asc-me" href="/profile" aria-label="Profil : ${esc(u.name)}${u.guest ? "" : `, niveau ${u.level}`}. ${esc(sync.label)}"${territory() === "profil" ? ' aria-current="page"' : ""}>
        <span class="asc-sync" data-state="${sync.state}"></span>
        <span class="asc-me-level">${u.guest ? "Découverte" : `NIV ${u.level}`}</span>
        ${avatarImg(u)}
      </a>`);

    let tabs = document.querySelector(".asc-tabbar");
    if (!tabs) {
      tabs = document.createElement("nav");
      tabs.className = "asc-tabbar";
      tabs.setAttribute("aria-label", "Navigation principale");
      root.append(tabs);
    }
    const tabsHtml = (n) => primary.map((t) => {
      const current = territory() === t.id ? ' aria-current="page"' : "";
      if (t.record)
        return `<a class="asc-tab asc-tab-record" href="${t.href}"${current} aria-label="Enregistrer une séance"><span class="asc-tab-plus">${icon("plus")}</span><span>${t.label}</span></a>`;
      const count = badgeOf(t, n);
      return `<a class="asc-tab" href="${t.href}"${current}${badgeLabel(t, count)}>${icon(t.icon)}${badgeHtml(count, "asc-tab-badge")}<span>${t.label}</span></a>`;
    }).join("");
    place(tabs, tabsHtml(pending), tabsHtml(0), primary.includes(community) ? community : null, pending, "asc-tab-badge");
  }

  // TITAN's own « Animations réduites » applies from the first frame, page transition included (shell.js keeps it up to date).
  try { if (localStorage.getItem("titan_motion_v1") === "reduced") document.documentElement.setAttribute("data-motion", "reduced"); } catch {}

  window.titanShellNav = { PROGRESS, planning, SETTINGS, TERRITORIES, SECONDARY, TERRITORIES_B1, SECONDARY_B1, NAV_FLAG, b1, model, territory, AVATARS, mount, remember, forget, remembered, put, pendingCount, communityPending };
  window.addEventListener("titan:account-changing", forget);
  // The badge follows what the page learns: identical markup touches nothing (put), so a redraw without a change costs nothing.
  /* A redraw for the badge keeps the keyboard where it was, like every redraw of the shell (shell.js, retainNavigationFocus): if the
     focused link or « Plus » of a region is replaced, the same destination of that region takes the focus back. */
  function remount() {
    if (!last) return;
    const active = document.activeElement;
    const region = active?.closest(".asc-rail, .asc-topbar, .asc-tabbar");
    const regionClass = region ? ["asc-rail", "asc-topbar", "asc-tabbar"].find((c) => region.classList.contains(c)) : null;
    const selector = active?.matches("a[href]") ? "a[href]" : active?.matches("[data-shell-more]") ? "[data-shell-more]" : null;
    const href = active?.getAttribute("href");
    const peers = () => [...(document.querySelector("." + regionClass)?.querySelectorAll(selector) || [])].filter((el) => el.getAttribute("href") === href);
    const position = regionClass && selector ? peers().indexOf(active) : -1;
    mount(last[0], last[1]);
    if (position < 0 || active.isConnected || document.activeElement !== document.body || document.querySelector("dialog[open]")) return;
    peers()[position]?.focus({ preventScroll: true });
  }
  ["titan:community-updated", "titan:cordee-updated", "titan:buddy-updated"].forEach((name) => window.addEventListener(name, remount));
  // First frame: the remembered account (or the visitor). shell.js confirms it with the live one.
  mount(remembered(), null);
})();
