/* TITAN · Le retour ferme d'abord ce qui est ouvert (PLT-01). Une feuille ou un écran complet ouvert ajoute une entrée
   d'historique ; le bouton ou le geste retour la dépile et ferme, dans tous les navigateurs (Safari iOS ne ferme pas une boîte de
   dialogue au retour). Fermer autrement (croix, Échap, voile) retire aussi l'entrée : il ne reste jamais un retour « pour rien ».
   Aucune donnée, aucun texte. Chargé avant js/app/shell.js.
   Une page qui change elle-même l'historique passe par reculer() ou surLaPage() : une feuille peut être en train de se fermer. */
(function (root) {
  "use strict";
  const CLE = "titanCouche", ADRESSE = "titanAdresse", PLACE = "titanPlace";
  /** @typedef {{ id: string, ouverte: boolean, vivante: () => boolean, fermer: (parRetour: boolean) => void, peutFermer: () => boolean, avant: string, url: string, defilement: number | null }} Couche */
  /** @type {Couche[]} les couches posées, de la page vers le haut */
  const couches = [];
  let serie = 0;
  /** Le recul que nous avons demandé nous-mêmes, et ce qui attend qu'il soit arrivé. voir : la page doit le voir passer, c'est une étape à elle.
      @type {{ file: (() => void)[], voir: boolean, arrivee: boolean, adresse: string, y: number, secours: number } | null} */
  let traversee = null;
  let quitte = false;
  let programme = 0;
  const etat = () => (history.state && typeof history.state === "object" ? history.state : {});
  const ici = () => etat()[CLE];
  const haut = () => couches[couches.length - 1];
  // Une boîte fermée par close() n'annonce sa fermeture qu'un peu plus tard : elle compte déjà comme partie.
  const partie = (/** @type {Couche | undefined} */ c) => Boolean(c) && !(c.ouverte && c.vivante());
  const rendre = (/** @type {Couche} */ c) => { if (c.defilement !== null) window.scrollTo(0, c.defilement); };
  const fini = () => { if (!couches.length) history.scrollRestoration = "auto"; };
  // Safari remet l'ancienne position juste après popstate : le défilement automatique ne revient qu'une tâche plus tard.
  const apresLeRetour = (/** @type {() => void} */ faire) => window.setTimeout(faire, 0);
  /** La place de la page sous une couche, que son entrée retient : recharger ne remonte pas en haut. */
  const place = (/** @type {Couche} */ c) => Math.round(c.defilement ?? window.scrollY);
  const inscrire = (/** @type {Couche} */ c) => history.pushState({ ...etat(), [CLE]: c.id, [ADRESSE]: Boolean(c.url), [PLACE]: place(c) }, "", c.url || location.href);
  const retenir = () => { if (!traversee && couches.length && ici() === haut().id && etat()[PLACE] !== place(haut())) history.replaceState({ ...etat(), [PLACE]: place(haut()) }, ""); };

  function poser(/** @type {Couche} */ c) {
    if (partie(c)) return;
    // Le navigateur remettrait l'ancienne position de défilement à la fermeture d'une feuille, alors que la page a pu bouger.
    history.scrollRestoration = "manual";
    c.avant = location.href;
    inscrire(c);
    couches.push(c);
  }

  /** Ajoute une couche au-dessus de l'écran. Rend la fonction à appeler quand elle s'est fermée autrement que par le retour.
      fermer(parRetour) la ferme vraiment. url : son adresse, si elle en a une. rendreDefilement : écran complet, la page retrouve sa place. */
  function empiler({ fermer, peutFermer = () => true, vivante = () => true, url = "", rendreDefilement = false }) {
    /** @type {Couche} */
    const c = { id: `${Date.now().toString(36)}-${++serie}`, ouverte: true, vivante, fermer, peutFermer, avant: "", url, defilement: rendreDefilement ? window.scrollY : null };
    if (traversee) traversee.file.push(() => poser(c)); else poser(c);
    return () => {
      if (!c.ouverte) return;
      c.ouverte = false;
      rendre(c);
      clearTimeout(programme);
      // Une tâche plus tard : une page qui ferme puis navigue, ou qui ouvre une autre feuille, garde la main sur l'historique.
      programme = window.setTimeout(remonter, 0);
    };
  }

  function partir(n, file, { adresse = "", voir = false } = {}) {
    traversee = { file, voir, arrivee: false, adresse, y: window.scrollY, secours: window.setTimeout(arriver, 600) };
    history.go(-n);
  }
  /** Remonte d'un coup les entrées des couches parties qui sont au sommet (et `etapes` étapes de la page en plus), puis appelle suite(). */
  function remonter(suite, etapes = 0) {
    if (traversee) { if (typeof suite === "function" || etapes) traversee.file.push(() => remonter(suite, etapes)); return; }
    const surPlace = !quitte && haut()?.id === ici();
    const depart = location.href, retirees = [];
    while (partie(haut())) { const c = couches.pop(); if (c.ouverte) { c.ouverte = false; rendre(c); } retirees.push(c); }
    const n = (surPlace ? retirees.length : 0) + etapes;
    const file = typeof suite === "function" ? [suite] : [];
    if (!n) { fini(); file.forEach((f) => f()); return; }
    // Une adresse corrigée pendant que la feuille était ouverte appartient à la page : elle la suit.
    const corrigee = surPlace && retirees.length && !etapes && !retirees.some((c) => c.url) && depart !== retirees[retirees.length - 1].avant;
    partir(n, file, { adresse: corrigee ? depart : "", voir: etapes > 0 });
  }
  function arriver() {
    if (!traversee) return;
    const { file, adresse, y, secours } = traversee;
    clearTimeout(secours);
    traversee = null;
    if (adresse) history.replaceState(history.state, "", adresse);
    if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
    fini();
    while (file.length && !traversee) file.shift()();
    if (traversee) traversee.file.push(...file);
    else if (partie(haut())) remonter();
  }

  /** À utiliser dès qu'un script change de page depuis une feuille. Ferme tout ce qui est ouvert et retire ses entrées, puis fait partir la
      page : le retour ramène ensuite à la page, jamais à une feuille fermée ; une page remplacée (location.replace) l'est vraiment. */
  function quitter(faire) {
    for (const c of [...couches].reverse()) if (!partie(c)) { c.ouverte = false; c.fermer(false); }
    clearTimeout(programme);
    remonter(faire);
  }
  /** La page quitte son étape en cours (history.back), feuilles comprises. À utiliser à la place de history.back(). */
  function reculer() {
    for (const c of [...couches].reverse()) if (!partie(c)) { c.ouverte = false; c.fermer(false); }
    clearTimeout(programme);
    remonter(null, 1);
  }
  /** Change l'adresse de la page (pushState, replaceState) une fois les feuilles parties. Tout de suite s'il n'y en a pas. */
  function surLaPage(faire) {
    clearTimeout(programme);
    remonter(faire);
  }

  // En capture : une entrée qui n'appartient qu'à une feuille ne concerne aucun autre écouteur de la page.
  window.addEventListener("popstate", (e) => {
    if (traversee?.arrivee) arriver();
    if (traversee) {
      if (traversee.voir) { arriver(); return; }
      e.stopImmediatePropagation();
      traversee.arrivee = true;
      const celle = traversee;
      apresLeRetour(() => { if (traversee === celle) arriver(); });
      return;
    }
    if (!couches.length) {
      // L'entrée d'une feuille qui n'existe plus (bouton « avancer ») : on revient dessous, sans demander un second retour.
      if (ici() && !etat()[ADRESSE]) partir(1, []);
      return;
    }
    const garde = couches.findIndex((c) => c.id === ici());
    if (garde === couches.length - 1) return;
    if (location.href === couches[garde + 1].avant) e.stopImmediatePropagation();
    // Une action est en cours : l'entrée revient, rien ne se ferme.
    if (!partie(haut()) && !haut().peutFermer()) { couches.slice(garde + 1).forEach(inscrire); return; }
    // Tout ce que ce retour dépile était déjà fermé (téléphone occupé, appui rapide) : il visait la suite, qui le reçoit aussitôt.
    const dejaFermees = couches.slice(garde + 1).every(partie);
    while (couches.length - 1 > garde) {
      const c = couches.pop();
      if (!c.ouverte) continue;
      c.ouverte = false;
      if (c.vivante()) c.fermer(true);
      rendre(c);
    }
    // En dessous, une couche déjà fermée (remplacée par celle qui vient de partir) : on descend jusqu'à la page.
    if (partie(haut())) remonter(); else apresLeRetour(fini);
    if (dejaFermees) history.back();
  }, true);

  // Un lien touché dans une feuille : on retire d'abord ses entrées, pour que le retour ramène à la page et non à une feuille fermée.
  window.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !couches.some((c) => !partie(c))) return;
    const lien = e.target instanceof Element ? e.target.closest("a[href]") : null;
    if (!lien || lien.target || lien.hasAttribute("download") || !lien.closest("dialog, [data-ecran-complet]")) return;
    const vers = new URL(lien.href, location.href);
    if (!/^https?:$/.test(vers.protocol) || (vers.origin === location.origin && vers.pathname === location.pathname && vers.search === location.search && vers.hash)) return;
    e.preventDefault();
    quitter(() => location.assign(vers.href));
  });

  // La page va partir : reculer maintenant annulerait ce départ.
  const partante = () => { quitte = true; setTimeout(() => { quitte = false; }, 1500); };
  window.addEventListener("beforeunload", () => { partante(); retenir(); });
  // Safari sur iPhone et iPad n'envoie jamais beforeunload. Depuis iOS 26.2, l'interface « navigation » annonce le départ ; avant, seul
  // quitter() le protège. La place de la page se note donc à l'ouverture, puis dès que la page s'arrête de défiler.
  window.navigation?.addEventListener?.("navigate", (e) => { if (e.navigationType !== "traverse" && !e.destination.sameDocument && e.downloadRequest == null) partante(); });
  let arret = 0;
  window.addEventListener("scroll", () => { if (couches.length) { clearTimeout(arret); arret = window.setTimeout(retenir, 400); } }, { passive: true });
  /** Remet la page rouverte à sa place, y compris si elle s'allonge ou si la police arrive un peu après. Dès que la personne agit, on la laisse faire. */
  function replacer(y) {
    if (!(y > 0)) return;
    const fin = performance.now() + 2000, gestes = ["wheel", "touchstart", "pointerdown", "keydown"];
    let libre = true, calmes = 0;
    const lacher = () => { libre = false; gestes.forEach((g) => window.removeEventListener(g, lacher, true)); };
    gestes.forEach((g) => window.addEventListener(g, lacher, { capture: true, passive: true }));
    const essayer = () => {
      if (!libre) return;
      const enPlace = Math.abs(window.scrollY - y) <= 1;
      if (!enPlace) window.scrollTo(0, y);
      calmes = enPlace && document.fonts.status === "loaded" ? calmes + 1 : 0;
      if (calmes < 3 && performance.now() < fin) requestAnimationFrame(essayer); else lacher();
    };
    essayer();
  }
  // Page rouverte sur l'entrée d'une feuille qui n'existe plus (navigation lancée depuis elle, rechargement).
  window.addEventListener("pageshow", () => {
    quitte = false;
    const id = ici();
    if (!id || couches.some((c) => c.id === id && !partie(c))) return;
    couches.length = 0;
    const { [CLE]: _id, [ADRESSE]: adresse, [PLACE]: place, ...reste } = etat();
    if (!adresse) { partir(1, [() => replacer(place)]); return; }
    // Un panneau a sa propre adresse : la page le rouvre d'après elle, l'entrée devient une entrée ordinaire.
    history.replaceState(Object.keys(reste).length ? reste : null, "", location.href);
    fini();
    replacer(place);
  });

  /** Le retour pose à la boîte la même question qu'Échap : occupée (aria-busy) ou refusant l'événement cancel, elle reste ouverte.
      @param {HTMLDialogElement} d */
  const accepte = (d) => d.getAttribute("aria-busy") !== "true" && d.dispatchEvent(new Event("cancel", { cancelable: true }));
  /** Suit une boîte de dialogue déjà ouverte par showModal(). @param {HTMLDialogElement} d */
  function suivreRetour(d, { url = "", peutFermer = () => accepte(d) } = {}) {
    if (!d.open || d.dataset.retour) return d;
    d.dataset.retour = "1";
    const retirer = empiler({ url, fermer: () => { if (d.open) d.close(); }, vivante: () => d.open, peutFermer });
    d.addEventListener("close", () => { delete d.dataset.retour; retirer(); }, { once: true });
    return d;
  }

  root.TitanUI = Object.assign(root.TitanUI || {}, { empiler, suivreRetour, reculer, surLaPage, quitter });
})(window);
