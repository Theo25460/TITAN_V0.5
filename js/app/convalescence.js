/* TITAN · « Une blessure ? » (lot K) : la feuille, la ligne « Tu te reposes », et la question après une séance.
   Demandé par js/app/shell-nav.js (titanConvalescence) pour un compte connecté, « screens.village » ouvert ; sinon rien de tout cela n'existe.
   Donnée de santé : une seule date, gardée par le compte. Ici elle reste en mémoire : jamais dans le stockage du navigateur, jamais dans une mesure
   d'usage, jamais dans l'adresse d'une page. Le serveur décide de ce qu'elle change ; les semaines qu'elle couvre rejoignent les semaines en pause. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, { ecrire, esc } = UI, T = (cle, valeurs) => UI.texte(`convalescence.${cle}`, valeurs), R = () => root.TitanConvalescenceRegles;
  const compte = () => root.state?.user?.id || "", invite = (id) => !id || String(id).startsWith("guest_");
  const actif = (c) => c.id === compte() && c.epoque === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
  const ouvert = () => !invite(compte()) && root.titanFlags?.enabled?.("screens.village", false) === true;
  /** « Une blessure ? » se propose à qui peut donner seul cet accord. Les autres ont la pause du village, qui ne demande pas pourquoi. */
  const propose = () => ouvert() && (depuis() !== null || root.TitanAccords?.santeSeul({ age_band: root.TitanAccordsCompte?.age?.() }) === true);
  const jour = () => root.TitanFormat.dateKey(new Date());
  let connu = null, lecture = null, geste = null; // { id, depuis } de ce compte, ou null tant que le serveur n'a rien dit

  const depuis = () => (ouvert() && connu?.id === compte() ? connu.depuis : null);
  const leJour = (j) => `le ${new Date(`${j}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }).replace(/^1 /, "1er ")}`; // « le 3 janvier » : les pièces ne reviennent pas avant
  const jourDit = (j) => new Date(`${j}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

  /** La réponse du compte, d'où qu'elle vienne : cette lecture, un appui, ou le village (js/app/village-etat.js). */
  function recu(id, date) {
    if (id !== compte()) return;
    const neuf = R().lisible(date), change = connu?.id !== id || connu.depuis !== neuf;
    connu = { id, depuis: neuf };
    if (neuf) {
      const p = R().pauses(root.TitanData?.cadenceSettings().pauses || [], neuf, jour());
      if (p) root.TitanData?.garderPauses(p);
    }
    if (change) root.dispatchEvent(new CustomEvent("titan:convalescence"));
  }
  async function appeler(on) {
    const c = { id: compte(), epoque: root.titanAccountTransition?.epoch };
    const { data } = await root.titanClient.auth.getSession(), s = data?.session;
    if (!actif(c) || !s?.access_token || s.user?.id !== c.id) throw new Error("AUTH_REQUIRED");
    const r = await root.titanClient.rpc("titan_convalescence_v1", on === undefined ? {} : { p_on: on }).setHeader("Authorization", `Bearer ${s.access_token}`);
    if (!actif(c)) throw new Error("AUTH_REQUIRED");
    if (r.error) throw r.error;
    recu(c.id, r.data?.convalescence);
    return r.data;
  }
  /** Une lecture par page. Sans réponse, rien ne s'affiche : la prochaine page redemande. */
  function lire() {
    if (!ouvert() || connu?.id === compte()) return Promise.resolve();
    return (lecture ||= appeler().then(() => {}, () => {}).finally(() => { lecture = null; }));
  }
  /** Un appui à la fois. Rend la réponse, ou null si elle n'est pas arrivée : rien n'a changé et l'écran le dit. */
  function changer(on) {
    return (geste ||= appeler(on).then((vue) => {
      // Le village ouvert dans cette page se relit ; une séance envoyée d'abord compte aussi, le serveur la retrouve.
      if (root.TitanVillageEtat?.ouvert()) void root.TitanVillageEtat.relire();
      return vue;
    }, () => { UI.message({ texte: T("echec") }); return null; }).finally(() => { geste = null; }));
  }
  /** Une seule silhouette tant que la personne ne choisit pas la sienne dans le village. */
  const image = () => `<img class="cv-image" src="/assets/village/platre-1.webp" alt="${esc(T("image"))}" width="600" height="800" decoding="async">`, vignette = '<img class="cv-petit" src="/assets/village/platre-1-petit.webp" alt="" width="144" height="190" decoding="async">';

  async function reprendre() {
    if (!depuis()) return false;
    const vue = await changer(false);
    if (!vue) return false;
    const e = (vue.told || []).find((x) => x.type === "reprendre");
    UI.message({ texte: [T("repris"), e?.pieces && e.pieces > jour() && T("retour", { jour: leJour(e.pieces) })].filter(Boolean).join(" ") });
    return true;
  }
  /** « Une blessure ? » : ce qui s'arrête, dit avant ; puis un seul bouton, qui vaut accord. Déjà en convalescence : la même feuille propose de reprendre. */
  function ouvrir() {
    if (!propose()) return;
    const la = depuis(), p = (cle, classe = "t-secondaire") => `<p class="${classe}">${ecrire(T(cle))}</p>`;
    const d = UI.feuille({
      titre: la ? T("ligne") : T("rangee"),
      contenu: `<div class="cv-feuille">${image()}${la ? p("pendant", "t-texte") : `${p("phrase", "t-texte")}<p class="t-texte"><strong>${ecrire(T("pieces"))}</strong></p>${p("sante")}${p("date")}`}${la ? p("sante") : ""}</div>`,
      pied: la ? UI.bouton({ libelle: T("reprendre"), attrs: { "data-cv": "reprendre" } }) : `${UI.bouton({ libelle: T("commencer"), attrs: { "data-cv": "commencer" } })}<p class="t-etiquette cv-accord">${ecrire(T("accord"))}</p>`,
    });
    d.addEventListener("click", async (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-cv]") : null;
      if (!(b instanceof HTMLButtonElement)) return;
      b.disabled = true;
      const oui = b.dataset.cv === "commencer" ? await changer(true) : await reprendre();
      if (!oui) { b.disabled = false; return; }
      d.close();
      if (b.dataset.cv === "commencer") UI.message({ texte: T("commence") });
    });
  }
  /** La ligne de l'Accueil et du Profil, ou rien. */
  const ligneHtml = () => (depuis() ? `<div class="lig cv-ligne" role="group" aria-label="${esc(T("ligne"))}">${vignette}<span class="c"><span class="t-ligne">${ecrire(T("ligne"))}</span></span>${UI.bouton({ libelle: T("reprendre"), genre: "texte", petit: true, attrs: { "data-cv-reprendre": true } })}</div>` : "");

  /** Une séance vient d'être enregistrée : la question se pose par-dessus le résultat. « Pas encore » ne change rien. */
  let posee = false;
  async function apresSeance() {
    if (!ouvert() || posee || navigator.onLine === false) return; // sans réseau, la ligne de l'Accueil attend
    posee = true;
    try {
      await lire();
      const la = depuis();
      if (!la) return;
      const le = R().piecesLe(la, jour());
      if (await UI.demander({ titre: T("question.titre"), phrase: le ? T("question.attend", { jour: leJour(le) }) : T("question.paye"), oui: T("question.oui"), non: T("question.non") })) await reprendre();
    } finally { posee = false; }
  }

  document.addEventListener("click", (e) => {
    const b = e.target instanceof Element ? e.target.closest("[data-cv-reprendre], [data-cv-ouvrir]") : null;
    if (!(b instanceof HTMLElement)) return;
    e.preventDefault();
    if ("cvOuvrir" in b.dataset) return ouvrir();
    if (b instanceof HTMLButtonElement) b.disabled = true;
    void reprendre().then((oui) => { if (!oui && b instanceof HTMLButtonElement) b.disabled = false; });
  });
  root.addEventListener("titan:account-changing", () => { connu = null; });
  root.addEventListener("titan:account-changed", () => void lire());
  root.addEventListener("titan:flags-updated", () => void lire());

  root.TitanConvalescence = { ouvert, propose, depuis, recu, lire, ouvrir, reprendre, ligneHtml, apresSeance, jourDit };
})(window);
