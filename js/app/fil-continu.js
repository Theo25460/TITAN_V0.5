/* TITAN · Le Fil continue tout seul (mission F39, décision du 28/12) : la suite est là avant qu'on arrive en bas.
   Ce qui est déjà lu se montre d'abord ; le serveur ne donne une page de plus que si on descend, une à la fois, jamais dans un onglet caché.
   « Voir la suite » reste au bout pour le clavier et le lecteur d'écran : la touche Tab n'allonge pas la page, le bas reste donc atteignable.
   Les deux formes du Fil (communaute.js, commune.js) s'en servent ; une seule est à l'écran à la fois. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, C = () => root.TitanCommunaute;
  /** AVANCE : on demande la suite deux écrans avant le bas. PAS : combien de partages de plus. PAGES : au retour, combien de pages se relisent au plus. */
  const AVANCE = 2, PAS = 10, PAGES = 5;
  const T = (cle) => UI.texte(`communaute.fil.${cle}`);
  /** source : { liste, suite, premiers, article, demander, provisoire } ; provisoire : une autre forme du Fil arrive, la place l'attend ; montres : combien de partages sont ouverts ; etat : "", "vol", "panne" ou "coupe". */
  let source = null, montres = 0, etat = "", descend = false, tabule = false, retour = null, tour = 0;
  const vus = () => Math.max(montres, source?.premiers || 0);
  const resteLu = () => Boolean(source) && source.liste.length > vus();
  const reste = () => Boolean(source) && (resteLu() || Boolean(source.suite));

  function pied() {
    if (!reste()) return `<p class="cm-fin" data-fil-pied="fin">${UI.icone("check")}<span>${UI.ecrire(T("fin"))}</span></p>`;
    const dit = etat === "panne" ? T("suitePanne") : etat === "coupe" ? T("suiteCoupee") : "";
    return `<div class="cm-pied" data-fil-pied="${etat || "suite"}">${dit ? `<p class="t-secondaire" role="status">${UI.ecrire(dit)}</p>` : ""}${UI.bouton({ libelle: dit ? UI.texte("commun.reessayer") : T("suite"), genre: "second", attrs: { "data-geste": "fil-suite", "aria-busy": etat === "vol" ? "true" : null } })}</div>`;
  }
  /** Le Fil et son pied. Une image loin du haut attend qu'on s'en approche. */
  function html(s) {
    source = s;
    return `<section class="cm-fil" aria-label="${UI.esc(T("nom"))}"${etat === "vol" ? ' aria-busy="true"' : ""}>${s.liste.slice(0, vus()).map((m, i) => (i < 3 ? s.article(m) : s.article(m).replaceAll('<img class="av', '<img loading="lazy" class="av'))).join("")}</section>${pied()}`;
  }

  /** Montre la suite. voulu : la personne l'a demandée, un échec d'avant se retente. */
  async function suivre({ voulu = false } = {}) {
    if (!source || !reste() || etat === "vol" || (!voulu && (etat || root.document.hidden))) return false;
    if (resteLu()) { montres = vus() + PAS; etat = ""; C().dessiner(); return true; }
    if (!root.navigator.onLine) { etat = "coupe"; C().dessiner(); return false; }
    const n = ++tour, avant = vus();
    etat = "vol";
    C().dessiner();
    let recue = false;
    try { recue = await source.demander(); } catch { recue = false; }
    if (n !== tour) return false;
    etat = recue ? "" : root.navigator.onLine ? "panne" : "coupe";
    if (recue) montres = avant + PAS;
    C().dessiner();
    return recue;
  }
  async function toucher() {
    const avant = vus();
    if (!(await suivre({ voulu: true }))) return;
    // Le premier partage de la suite reçoit le clavier : on lit là où on en était.
    const premier = source?.liste[avant];
    if (premier) root.document.querySelector(`[data-partage="${root.CSS.escape(premier.id)}"] :is(button, a)`)?.focus({ preventScroll: true });
  }

  /* ---------- Descendre ----------
     Le Fil s'ouvre court. Le premier geste vers le bas suffit, même quand trois partages ne remplissent pas l'écran et que rien ne défile encore. */
  function regarder() {
    const p = root.document.querySelector('[data-fil-pied="suite"]');
    if (p && descend && !tabule && !retour && p.getBoundingClientRect().top < root.innerHeight * (1 + AVANCE)) void suivre();
  }
  let image = 0;
  const bientot = () => { if (!image) image = root.requestAnimationFrame(() => { image = 0; regarder(); }); };
  root.addEventListener("scroll", () => { if (root.scrollY > 0) descend = true; bientot(); }, { passive: true });
  root.addEventListener("keydown", (e) => { tabule = e.key === "Tab"; if (!tabule) lacher(); }, true);
  for (const nom of ["wheel", "touchmove", "pointerdown"]) root.addEventListener(nom, () => { tabule = false; lacher(); if (nom !== "pointerdown") { descend = true; bientot(); } }, { passive: true, capture: true });
  root.document.addEventListener("visibilitychange", () => { if (!root.document.hidden) bientot(); });
  root.addEventListener("online", () => { if (etat === "coupe") { etat = ""; C().dessiner(); } });

  /* ---------- Garder la place ---------- */
  const partages = () => [...root.document.querySelectorAll(".cm-fil > [data-partage]")];
  /** Ce qu'il faut pour revenir au même endroit : combien de partages, lequel est en haut, et à quelle hauteur. */
  function place() {
    if (retour) return { n: retour.n, id: retour.id, y: retour.y };
    if (!source || root.scrollY < 1) return null;
    const a = partages().find((x) => x.getBoundingClientRect().bottom > 0);
    return a ? { n: Math.min(vus(), source.liste.length), id: a.dataset.partage, y: Math.round(a.getBoundingClientRect().top) } : null;
  }
  /** Rouvre autant de partages qu'au départ, puis remet le même en haut. Un geste de la personne arrête tout. */
  function revenir(p) {
    if (!p?.id || !(p.n > 0)) return;
    retour = { ...p, pages: 0 };
    // Le navigateur remettrait l'ancienne hauteur par-dessus : la page a pu changer de taille entre-temps.
    root.history.scrollRestoration = "manual";
    montres = Math.max(montres, Math.min(p.n, PAGES * PAS + PAS));
  }
  const lacher = () => { if (!retour) return; retour = null; root.history.scrollRestoration = "auto"; bientot(); };
  function poserRetour() {
    if (!retour || !source || etat === "vol") return;
    const a = partages().find((x) => x.dataset.partage === retour.id);
    if (a) {
      // Ce qui entre dans l'écran prend sa vraie hauteur image après image : on cale jusqu'à ce que rien ne bouge plus.
      const r = retour; let calmes = 0, reste = 60;
      const caler = () => {
        const x = partages().find((e) => e.dataset.partage === r.id);
        if (retour !== r || !x || calmes > 5 || !reste--) { if (retour === r) lacher(); return; }
        const ecart = x.getBoundingClientRect().top - r.y;
        if (Math.abs(ecart) < 1) calmes++; else { calmes = 0; root.scrollBy(0, ecart); }
        root.requestAnimationFrame(caler);
      };
      if (!r.cale) { r.cale = true; caler(); }
      return;
    }
    if (source.liste.length < retour.n && source.suite && retour.pages++ < PAGES) void suivre({ voulu: true }); else if (!source.provisoire) lacher();
  }
  /** Après chaque dessin de la page. */
  function dessine(zone) {
    if (!zone.querySelector(".cm-fil")) return;
    if (retour) root.queueMicrotask(poserRetour); else bientot();
  }
  const oublier = () => { tour++; source = null; montres = 0; etat = ""; descend = false; };
  /** Une vue s'ouvre : ce qu'on avait fait défiler dans l'autre ne compte pas. */
  const entrer = () => { descend = false; };
  root.TitanFilContinu = { html, entrer, suivre, toucher, dessine, place, revenir, oublier };
})(window);
