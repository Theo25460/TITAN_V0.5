/* TITAN · Les annonces sur le site : relues une fois par heure au plus, gardées sur l'appareil, les mêmes pour tout le monde. Demandé par shell-nav.js
   (titanAnnonces) quand « screens.village » est ouvert. La règle est dans js/core/annonces.js.
   Le jour d'une maintenance, une ligne le dit sous l'en-tête ; une annonce ordinaire n'ouvre rien et ne compte pas dans le point de la cloche. */
(function (root) {
  "use strict";
  const CLE = "titan_annonces_v1", UNE_HEURE = 3600000;
  let vol = null, memoire = null;
  const garde = () => { if (memoire) return memoire; try { const v = JSON.parse(root.localStorage.getItem(CLE) || "null"); return Array.isArray(v?.lignes) ? v : null; } catch { return null; } };
  const toutes = () => root.TitanAnnonces.lire(garde()?.lignes, { maintenant: Date.now(), decale: new Date().getTimezoneOffset() });
  /** Une panne garde les dernières connues. Ne lève jamais. */
  function rafraichir() {
    const le = garde()?.le;
    if (!root.titanClient?.from || root.navigator?.onLine === false || (le <= Date.now() && Date.now() - le < UNE_HEURE)) return Promise.resolve();
    return (vol ||= (async () => {
      try {
        // « * » : la colonne des traductions n'existe pas sur un serveur plus ancien.
        const { data, error } = await root.titanClient.from("announcements").select("*").eq("is_active", true).order("starts_at", { ascending: false }).limit(40);
        if (error || !Array.isArray(data)) return;
        memoire = { le: Date.now(), lignes: data };
        try { root.localStorage.setItem(CLE, JSON.stringify(memoire)); memoire = null; } catch { /* sans place, elles restent en mémoire */ }
        root.dispatchEvent(new CustomEvent("titan:annonces"));
      } catch { /* la prochaine page réessaiera */ } finally { vol = null; }
    })());
  }

  function bandeau() {
    const la = document.querySelector("[data-annonce]"), a = root.titanFlags?.enabled?.("screens.village", false) === true && toutes().find((x) => x.bandeau);
    if (!a || !root.titanShell) { la?.remove(); return; }
    const el = la || document.createElement("div"), esc = root.titanShell.esc;
    el.className = "coq-bandeau";
    el.dataset.annonce = a.id;
    root.titanShellNav.put(el, `<p>${esc(a.titre)}</p>${document.body.dataset.entree === "notifications" || root.location.pathname === "/notifications" ? "" : '<a href="/notifications">Voir</a>'}`);
    // Hors ligne ou séances en attente : cette ligne-là passe devant.
    const autre = document.querySelector("[data-bandeau]");
    if (autre) { if (autre.nextElementSibling !== el) autre.after(el); } else root.titanShell.sousEntete(el);
  }
  root.TitanAnnoncesPage = { toutes, rafraichir };
  if (typeof document === "undefined") return;
  for (const ev of ["titan:annonces", "titan:history-updated", "titan:flags-updated", "titan:pending-changed", "online", "offline"]) root.addEventListener(ev, () => requestAnimationFrame(() => requestAnimationFrame(bandeau)));
  bandeau();
})(window);
