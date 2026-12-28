/* AID-04 : la page montrée quand une adresse n'a jamais été ouverte ici (network-error.html). Elle ne charge pas le compte : ce que l'appareil
   retient (shell-nav.js) suffit à dire la phrase juste. Au retour du réseau, l'adresse demandée s'ouvre d'elle-même, sauf si la personne
   s'en va déjà (un lien touché, une adresse tapée, un favori) : recharger la page annulerait son départ. */
(() => {
  const phrase = document.querySelector("[data-bandeau] p");
  if (phrase && window.titanShellNav?.remembered().guest) phrase.textContent = "Hors ligne, tes séances restent sur cet appareil.";
  const rouvrir = () => location.reload();
  document.querySelector("[data-reessayer]")?.addEventListener("click", (e) => { e.preventDefault(); rouvrir(); });
  let depart = false;
  document.addEventListener("click", (e) => {
    const lien = e.target.closest("a[href]");
    if (lien && !e.defaultPrevented && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) && lien.origin === location.origin && lien.pathname !== location.pathname) depart = true;
  });
  addEventListener("beforeunload", () => { depart = true; });
  addEventListener("pageshow", () => { depart = false; });
  addEventListener("online", () => { if (!depart) rouvrir(); });
})();
