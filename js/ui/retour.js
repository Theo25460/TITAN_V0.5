/* TITAN · Le retour ferme d'abord ce qui est ouvert (PLT-01). Une feuille ou un écran complet ouvert ajoute une entrée
   d'historique ; le bouton ou le geste retour la dépile et ferme, dans tous les navigateurs (Safari iOS ne ferme pas une boîte de
   dialogue au retour). Fermer autrement (croix, Échap, voile) retire aussi l'entrée : il ne reste jamais un retour « pour rien ».
   Aucune donnée, aucun texte. Chargé avant js/app/shell.js. */
(function (root) {
  "use strict";
  const CLE = "titanCouche";
  /** @type {{ id: string, ouverte: boolean, fermer: (parRetour: boolean) => void, peutFermer: () => boolean, avant: string, url: string, defilement: number | null }[]} */
  const couches = [];
  let serie = 0;
  let attendu = null; // la remontée que nous avons demandée nous-mêmes, et ce qu'il faut faire ensuite
  let quitte = false;
  let programme = null;
  const ici = () => (history.state && typeof history.state === "object" ? history.state[CLE] : undefined);
  const haut = () => couches[couches.length - 1];

  /** Ajoute une couche au-dessus de l'écran. Rend la fonction à appeler quand elle s'est fermée autrement que par le retour.
      fermer(parRetour) la ferme vraiment. url : son adresse, si elle en a une. rendreDefilement : écran complet, la page retrouve sa place. */
  function empiler({ fermer, peutFermer = () => true, url = "", rendreDefilement = false }) {
    const id = `${Date.now().toString(36)}-${++serie}`;
    const couche = { id, ouverte: true, fermer, peutFermer, avant: location.href, url, defilement: rendreDefilement ? window.scrollY : null };
    // Le navigateur remettrait l'ancienne position de défilement à la fermeture d'une feuille, alors que la page a pu bouger.
    history.scrollRestoration = "manual";
    history.pushState({ ...(history.state && typeof history.state === "object" ? history.state : {}), [CLE]: id }, "", url || location.href);
    couches.push(couche);
    return () => retirer(couche);
  }

  function retirer(couche) {
    if (!couche.ouverte) return;
    couche.ouverte = false;
    rendre(couche);
    clearTimeout(programme);
    // Une tâche plus tard : une page qui ferme puis navigue, ou qui ouvre une autre feuille, garde la main sur l'historique.
    programme = setTimeout(remonter, 0);
  }
  const rendre = (couche) => { if (couche.defilement !== null) window.scrollTo(0, couche.defilement); };

  /** Remonte d'un coup toutes les entrées déjà fermées qui sont au sommet, puis appelle ensuite(). */
  function remonter(ensuite) {
    const suite = typeof ensuite === "function" ? ensuite : null;
    if (attendu) { if (suite) attendu.suites.push(suite); return; }
    let n = 0;
    if (!quitte && haut() && haut().id === ici()) while (haut() && !haut().ouverte) { couches.pop(); n++; }
    else while (haut() && !haut().ouverte) couches.pop();
    if (!n) { fini(); suite?.(); return; }
    const y = window.scrollY;
    attendu = { suites: suite ? [suite] : [], y, secours: setTimeout(() => arrive(), 600) };
    history.go(-n);
  }
  function arrive() {
    if (!attendu) return;
    const { suites, y, secours } = attendu;
    clearTimeout(secours);
    attendu = null;
    if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
    fini();
    suites.forEach((s) => s());
    if (haut() && !haut().ouverte) remonter();
  }
  const fini = () => { if (!couches.length) history.scrollRestoration = "auto"; };

  // En capture : une entrée qui n'appartient qu'à une feuille ne concerne aucun autre écouteur de la page.
  window.addEventListener("popstate", (e) => {
    if (attendu) { e.stopImmediatePropagation(); arrive(); return; }
    if (!couches.length) return;
    const garde = couches.findIndex((c) => c.id === ici());
    if (garde === couches.length - 1) return;
    const memeEndroit = location.href === couches[garde + 1].avant;
    if (memeEndroit) e.stopImmediatePropagation();
    // Une action est en cours : l'entrée revient, rien ne se ferme.
    if (haut().ouverte && !haut().peutFermer()) {
      const c = haut();
      history.pushState({ ...(history.state || {}), [CLE]: c.id }, "", c.url || c.avant);
      return;
    }
    while (couches.length - 1 > garde) {
      const c = couches.pop();
      if (!c.ouverte) continue;
      c.ouverte = false;
      c.fermer(true);
      rendre(c);
    }
    // En dessous, une couche déjà fermée (remplacée par celle qui vient de partir) : on descend jusqu'à la page.
    if (haut() && !haut().ouverte) remonter();
    else fini();
  }, true);

  // Un lien touché dans une feuille : on retire d'abord ses entrées, pour que le retour ramène à la page et non à une feuille fermée.
  window.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !couches.some((c) => c.ouverte)) return;
    const lien = e.target instanceof Element ? e.target.closest("a[href]") : null;
    if (!lien || lien.target || lien.hasAttribute("download") || !lien.closest("dialog, [data-ecran-complet]")) return;
    const vers = new URL(lien.href, location.href);
    if (!/^https?:$/.test(vers.protocol) || (vers.origin === location.origin && vers.pathname === location.pathname && vers.search === location.search && vers.hash)) return;
    e.preventDefault();
    for (const c of [...couches].reverse()) if (c.ouverte) { c.ouverte = false; c.fermer(false); }
    clearTimeout(programme);
    remonter(() => location.assign(vers.href));
  });

  window.addEventListener("beforeunload", () => { quitte = true; setTimeout(() => { quitte = false; }, 1500); });
  // Page rouverte sur l'entrée d'une feuille qui n'existe plus (navigation lancée depuis elle, rechargement) : on se remet en dessous.
  const orpheline = () => { quitte = false; if (ici() && !couches.some((c) => c.ouverte && c.id === ici())) { couches.length = 0; attendu = { suites: [], y: window.scrollY, secours: setTimeout(() => arrive(), 600) }; history.back(); } };
  window.addEventListener("pageshow", orpheline);

  /** Suit une boîte de dialogue déjà ouverte par showModal(). Une boîte occupée (aria-busy) refuse de se fermer. @param {HTMLDialogElement} d */
  function suivreRetour(d, { url = "" } = {}) {
    if (!d.open || d.dataset.retour) return d;
    d.dataset.retour = "1";
    const retirerCouche = empiler({ url, fermer: () => { if (d.open) d.close(); }, peutFermer: () => d.getAttribute("aria-busy") !== "true" });
    d.addEventListener("close", () => { delete d.dataset.retour; retirerCouche(); }, { once: true });
    return d;
  }

  root.TitanUI = Object.assign(root.TitanUI || {}, { empiler, suivreRetour });
})(window);
