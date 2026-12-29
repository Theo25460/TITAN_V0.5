/* TITAN — « le passage ». Read in the <head> of every page that opts in to cross-document view transitions (css/signature.css,
   css/titan/public.css), so it is there before the page is first shown. A transition the browser gives up (the next page does not opt
   in, the page was already revealed by the back-forward cache, the tab is hidden) rejects its promises; nothing is wrong, so the
   rejection is answered here instead of being reported as an error of the page. */
(function () {
  "use strict";
  // TITAN est sombre. Un essai de décembre 2026 gardait un choix clair ou sombre sur l'appareil : il s'oublie, sans rien changer à l'écran.
  try { localStorage.removeItem("titan_theme_v1"); } catch (e) { /* mémoire fermée */ }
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

  /* F36 — /titan-plus is the same page for everyone, but a person whose account is open on this device has neither to sign in nor to start.
     Nothing is asked to the server: the page reads what the frame of the application remembers (js/app/shell-nav.js), before it is first
     shown, and css/titan/offre.css shows [data-avec-compte] or [data-sans-compte]. Who is subscribed is not said here: the profile asks the server. */
  function account() {
    var seen = null;
    try { seen = JSON.parse(localStorage.getItem("titan_shell_nav_v1") || "null"); } catch (e) { /* closed or damaged memory: the page of a visitor */ }
    document.documentElement.toggleAttribute("data-connecte", Boolean(seen && typeof seen === "object" && !seen.guest && typeof seen.name === "string" && seen.name));
  }
  account();
  // A page kept by the browser comes back as it was: the account may have changed in between.
  window.addEventListener("pageshow", account);
})();
