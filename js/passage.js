/* TITAN — « le passage ». Read in the <head> of every page that opts in to cross-document view transitions (css/signature.css,
   css/titan/public.css), so it is there before the page is first shown. A transition the browser gives up (the next page does not opt
   in, the page was already revealed by the back-forward cache, the tab is hidden) rejects its promises; nothing is wrong, so the
   rejection is answered here instead of being reported as an error of the page. */
(function () {
  "use strict";
  /* Clair, sombre, ou comme l'appareil (F39). Ce script est lu dans l'en-tête, avant la première image : la page ne change jamais de fond
     sous les yeux. Le choix reste sur cet appareil. Une page qui a son décor de nuit (data-theme-fixe, le jeu) le garde. */
  var THEME = "titan_theme_v1", page = document.documentElement;
  function themeChoisi() {
    try { var v = localStorage.getItem(THEME); return v === "light" || v === "dark" ? v : "auto"; } catch (e) { return "auto"; }
  }
  function poserTheme() {
    if (page.hasAttribute("data-theme-fixe")) return;
    var v = themeChoisi(), metas = document.querySelectorAll('meta[name="theme-color"][media]');
    if (v === "auto") page.removeAttribute("data-theme"); else page.setAttribute("data-theme", v);
    metas.forEach(function (m) {
      if (!m.dataset.teinte) m.dataset.teinte = /dark/.test(m.media) ? "dark" : "light";
      m.media = v === "auto" ? "(prefers-color-scheme: " + m.dataset.teinte + ")" : v === m.dataset.teinte ? "all" : "not all";
    });
  }
  poserTheme();
  window.titanTheme = {
    choix: themeChoisi,
    /** Vrai quand la page est sombre, quelle qu'en soit la raison. */
    sombre: function () { var v = page.getAttribute("data-theme"); return v ? v === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches; },
    choisir: function (v) {
      try { if (v === "light" || v === "dark") localStorage.setItem(THEME, v); else localStorage.removeItem(THEME); } catch (e) { /* mémoire fermée : le choix vaut pour cette page */ }
      poserTheme();
      window.dispatchEvent(new CustomEvent("titan:theme"));
    },
  };
  window.addEventListener("storage", function (event) { if (event.key === THEME) { poserTheme(); window.dispatchEvent(new CustomEvent("titan:theme")); } });
  try { window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { window.dispatchEvent(new CustomEvent("titan:theme")); }); } catch (e) { /* vieux navigateur */ }

  function quiet(transition) {
    if (!transition) return;
    ["ready", "finished", "updateCallbackDone"].forEach(function (name) {
      var promise = transition[name];
      if (promise && typeof promise.catch === "function") promise.catch(function () {});
    });
  }
  window.addEventListener("pagereveal", function (event) { quiet(event.viewTransition); });
  window.addEventListener("pageswap", function (event) { quiet(event.viewTransition); });
  // A transition given up before the page is revealed (the page changed its own address first, for instance) never reaches
  // « pagereveal »: its promises cannot be answered there. Only that exact rejection of the browser is answered here.
  window.addEventListener("unhandledrejection", function (event) {
    var reason = event.reason;
    if (reason && (reason.name === "InvalidStateError" || reason.name === "AbortError" || reason.name === "TimeoutError") && /^Transition was (aborted|skipped)/.test(String(reason.message || ""))) event.preventDefault();
  });

  /* R10 — where a visit comes from (« ?utm_source=club ») follows the person to the first screen and to the sign-up through the address of
     the links only: nothing is written on the device. js/app/analytics.js reads it there, and sends it only with an agreement. */
  var source = "";
  try { source = new URLSearchParams(location.search).get("utm_source") || ""; } catch (e) { /* no source */ }
  if (!/^[a-z0-9._-]{1,40}$/.test(source)) source = "";
  /** An address of this site with the source of the visit, when it leads to the first screen or to the sign-in page. */
  window.titanAvecSource = function (href) {
    if (!source) return href;
    try {
      var url = new URL(href, location.origin);
      if (url.origin !== location.origin || !/^\/(onboarding|login)$/.test(url.pathname) || url.searchParams.has("utm_source")) return href;
      url.searchParams.set("utm_source", source);
      return url.pathname + url.search + url.hash;
    } catch (e) { return href; }
  };
  function follow(event) {
    var link = event.target && event.target.closest ? event.target.closest("a[href]") : null, href = link ? link.getAttribute("href") : "", next = href ? window.titanAvecSource(href) : "";
    if (next && next !== href) link.setAttribute("href", next);
  }
  if (source) ["click", "auxclick"].forEach(function (name) { document.addEventListener(name, follow, true); });
})();
