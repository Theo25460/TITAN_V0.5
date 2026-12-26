/* TITAN — la page demandée avant une inscription par e-mail (R8), et l'invitation qu'elle peut être (R10). Le lien de confirmation ouvre
   /onboarding sans elle : elle attend sur cet appareil, sept jours, jusqu'à ce qu'elle serve une fois. Toujours une adresse de ce site.
   Lu par js/app/auth.js et js/app/onboarding.js. */
(function () {
  "use strict";
  const CLE = "titan_signup_next_v1", DUREE = 7 * 86400000;
  /** Les formes que js/app/defi.js et js/app/communaute.js acceptent. */
  const CODES = { ami: /^TN-[A-Z0-9]{4,10}$/, guilde: /^G-[A-Z0-9]{4,10}$/ }, JETON = /^[0-9a-f]{64}$/;

  /** @returns {URL | null} */
  function duSite(adresse) {
    if (typeof adresse !== "string" || !adresse) return null;
    try {
      const u = new URL(adresse, location.origin);
      return u.origin === location.origin && !u.pathname.startsWith("//") && !/^\/(login|connexion|onboarding)\b/i.test(u.pathname) ? u : null;
    } catch { return null; }
  }
  const chemin = (u) => (u ? u.pathname + u.search + u.hash : "");
  function retirer() {
    try { localStorage.removeItem(CLE); } catch { /* sans mémoire, rien n'était gardé */ }
  }
  /** Garde cette page pour après la confirmation ; une adresse d'un autre site n'est pas gardée. */
  function garder(adresse) {
    const u = duSite(adresse);
    if (!u) return retirer();
    try { localStorage.setItem(CLE, JSON.stringify({ next: chemin(u), at: Date.now() })); } catch { /* sans mémoire, le premier écran s'ouvre comme avant */ }
  }
  /** La page gardée, sans l'effacer ; "" s'il n'y en a pas. */
  function lire() {
    try {
      const v = JSON.parse(localStorage.getItem(CLE) || "null");
      return v && Date.now() - Number(v.at) < DUREE ? chemin(duSite(v.next)) : "";
    } catch { return ""; }
  }
  /** La même, seulement si c'est un défi, un ami, une équipe ou une invitation personnelle, réduite à son code. */
  function invitation() {
    const u = duSite(lire());
    if (!u) return "";
    const q = u.searchParams, defi = q.get("t") || "", perso = (q.get("invitation") || "").toLowerCase();
    if (u.pathname === "/defi") return JETON.test(defi) ? `/defi?t=${defi}` : "";
    if (u.pathname !== "/social") return "";
    if (JETON.test(perso)) return `/social?invitation=${perso}`;
    const nom = Object.keys(CODES).find((n) => CODES[n].test((q.get(n) || "").toUpperCase()));
    return nom ? `/social?${nom}=${q.get(nom).toUpperCase()}` : "";
  }
  window.TitanSuite = { garder, lire, invitation, retirer };
})();
