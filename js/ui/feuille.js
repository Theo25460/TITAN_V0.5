/* TITAN · La feuille et le message court. Une feuille est un <dialog> ouvert par showModal() : le fond est inerte, Échap ferme, la
   croix reste visible, le retour ferme d'abord la feuille (js/ui/retour.js). */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { ecrire, texte } = UI;
  let serie = 0;
  /** Ce que l'on voit au premier plan : la dernière feuille ouverte, sinon la page. */
  const dessus = () => [...document.querySelectorAll("dialog[open]")].pop() || document.body;

  /** contenu et pied : du HTML déjà construit par les composants, ou un nœud. large : jusqu'à 720 px sur un ordinateur. */
  function feuille({ titre, contenu = "", pied = "", large = false, espace = "", url = "", surFermeture = null }) {
    const d = document.createElement("dialog"), id = `feuille-${++serie}`;
    d.className = `titan feuille${large ? " large" : ""}`;
    d.setAttribute("aria-labelledby", id);
    // Toucher à côté ferme, à partir du premier appui sur la feuille : ouverte par un appui long, elle ne se ferme pas quand le doigt se lève.
    d.setAttribute("closedby", "closerequest");
    d.addEventListener("pointerdown", () => d.setAttribute("closedby", "any"), { once: true, capture: true });
    if (espace) d.dataset.space = espace;
    d.innerHTML = `<div class="feuille-tete"><h2 class="t-section" id="${id}" tabindex="-1" autofocus>${ecrire(titre)}</h2>${UI.boutonIcone({ icone: "close", nom: texte("commun.fermer"), attrs: { "data-fermer": true } })}</div><div class="feuille-corps"></div>${pied ? '<div class="feuille-pied"></div>' : ""}`;
    const poser = (ou, quoi) => { if (quoi instanceof Node) ou.append(quoi); else ou.innerHTML = quoi; };
    poser(d.querySelector(".feuille-corps"), contenu);
    if (pied) poser(d.querySelector(".feuille-pied"), pied);
    d.addEventListener("click", (e) => {
      const cible = /** @type {Element} */ (e.target);
      if (cible.closest("[data-fermer]")) d.close();
      // Safari ne connaît pas closedby : toucher le voile ferme aussi. Le clic du voile vise la boîte elle-même.
      else if (cible === d && !("closedBy" in HTMLDialogElement.prototype)) {
        const r = d.getBoundingClientRect();
        if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) d.close();
      }
    });
    d.addEventListener("cancel", (e) => { if (e.target === d && d.getAttribute("aria-busy") === "true") e.preventDefault(); });
    d.addEventListener("close", () => {
      // Le message affiché dans la feuille continue sur ce qui reste à l'écran.
      const zone = d.querySelector(".messages");
      if (zone?.firstElementChild) dessus().append(zone);
      d.remove();
      surFermeture?.();
    });
    document.body.append(d);
    d.showModal();
    UI.suivreRetour(d, { url });
    return d;
  }

  let minuterie = null;
  /** Une phrase, une action, cinq secondes, au-dessus de la barre. Un seul message à la fois ; il attend tant qu'on le lit. */
  function message({ texte: phrase, action = null, duree = 5000 }) {
    let zone = document.querySelector(".messages");
    if (!zone) {
      zone = document.createElement("div");
      zone.className = "messages";
      zone.setAttribute("role", "status");
      document.body.append(zone);
    }
    // Une feuille ouverte rend le reste de la page inerte : le message s'affiche dans la feuille du dessus.
    const hote = dessus();
    if (zone.parentElement !== hote) hote.append(zone);
    clearTimeout(minuterie);
    const m = document.createElement("div");
    m.className = "toast";
    m.innerHTML = `<span>${ecrire(phrase)}</span>${action ? UI.bouton({ libelle: action.libelle, genre: "texte", petit: true }) : ""}`;
    const fermer = () => { clearTimeout(minuterie); m.remove(); };
    const lancer = () => { clearTimeout(minuterie); minuterie = setTimeout(fermer, duree); };
    if (action) m.querySelector(".bt").addEventListener("click", () => { fermer(); action.faire(); });
    // Lire garde le message affiché. Une souris immobile sous laquelle il apparaît ne le lit pas : seul son mouvement compte, sinon il
    // resterait là et couvrirait le bouton du dessous.
    for (const debut of ["pointermove", "focusin"]) m.addEventListener(debut, () => clearTimeout(minuterie));
    for (const fin of ["pointerleave", "focusout"]) m.addEventListener(fin, lancer);
    zone.replaceChildren(m);
    // La carte de l'Aventure lui fait sa place (css/titan/aventure.css).
    document.body.style.setProperty("--message-h", `${m.offsetHeight}px`);
    lancer();
    return { fermer };
  }

  /** Une question : une phrase, un bouton qui nomme l'action, un autre qui laisse tout en place. La réponse : true, false, ou null si
      la personne ferme sans répondre. Avec autre, une seconde action se place entre les deux : la réponse est alors "autre". */
  function demander({ titre, phrase = "", details = "", oui, autre = "", non = texte("commun.annuler"), danger = false, espace = "" }) {
    return new Promise((repondre) => {
      let reponse = null;
      const d = feuille({
        titre, espace, contenu: `${phrase ? `<p class="t-texte">${ecrire(phrase)}</p>` : ""}${details}`,
        pied: `<div class="question">${UI.bouton({ libelle: oui, genre: danger ? "danger" : "principal", attrs: { "data-reponse": "oui" } })}${autre ? UI.bouton({ libelle: autre, genre: "second", attrs: { "data-reponse": "autre" } }) : ""}${UI.bouton({ libelle: non, genre: "second", attrs: { "data-reponse": "non" } })}</div>`,
        surFermeture: () => repondre(reponse),
      });
      d.addEventListener("click", (e) => {
        const b = e.target instanceof Element ? e.target.closest("[data-reponse]") : null;
        if (b instanceof HTMLElement) { reponse = b.dataset.reponse === "autre" ? "autre" : b.dataset.reponse === "oui"; d.close(); }
      });
    });
  }

  /** Une réponse par ligne, choisie d'un toucher. Rend l'identifiant touché, ou null si la feuille se ferme sans choix. */
  function choisir({ titre, options, actif, espace = "" }) {
    return new Promise((repondre) => {
      let reponse = null;
      const d = feuille({ titre, espace, contenu: UI.choix({ nom: titre, options, actif, liste: true }), surFermeture: () => repondre(reponse) });
      d.addEventListener("click", (e) => {
        const b = e.target instanceof Element ? e.target.closest("[data-choix]") : null;
        if (b instanceof HTMLElement) { reponse = b.dataset.choix || ""; d.close(); }
      });
    });
  }

  Object.assign(UI, { feuille, message, demander, choisir });
})(window);
