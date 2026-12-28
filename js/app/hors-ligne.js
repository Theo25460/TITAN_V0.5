/* AID-04 : la page montrée quand une adresse n'a jamais été ouverte ici (network-error.html). Elle ne charge pas le compte : ce que l'appareil
   retient (shell-nav.js) suffit à dire la phrase juste. Au retour du réseau, l'adresse demandée s'ouvre d'elle-même. */
(() => {
  const phrase = document.querySelector("[data-bandeau] p");
  if (phrase && window.titanShellNav?.remembered().guest) phrase.textContent = "Hors ligne, tes séances restent sur cet appareil.";
  const rouvrir = () => location.reload();
  document.querySelector("[data-reessayer]")?.addEventListener("click", (e) => { e.preventDefault(); rouvrir(); });
  // Une personne qui vient de toucher un lien s'en va : recharger au retour du réseau annulerait son choix. Et un réseau qui clignote
  // annonce son retour alors qu'il est déjà reparti.
  let enPartance = false;
  addEventListener("click", (e) => { if (!e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.target instanceof Element && e.target.closest("a[href]")) enPartance = true; });
  addEventListener("pageshow", () => { enPartance = false; });
  addEventListener("online", () => { if (navigator.onLine && !enPartance) rouvrir(); });
})();
