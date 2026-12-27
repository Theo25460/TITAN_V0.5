/* TITAN · Mon coach et Espace coach (HUMAN DESIGN III, lot L8). Un partage privé, choisi par le sportif et révocable à tout moment.
   Le contrat du serveur ne change pas (titan_coach_portal) : code, accord, étendue, arrêt, propositions que le sportif accepte. Un coach
   n'écrit jamais dans le journal du sportif. Les séances partagées restent en mémoire, jamais sur l'appareil.
   Ce fichier tient ce qui est commun : le compte de chaque appel, l'adresse, une seule action à la fois, les feuilles et le dessin.
   Les écrans s'inscrivent avant lui dans window.TitanCoachModules : lectures, messages, suivi, Mon coach, bilan, Espace coach. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire } = UI;
  const T = (cle, v) => UI.texte(`coach.${cle}`, v);
  const P = root.TitanCoachUI;
  const F = () => root.TitanFormat, SP = () => root.TitanSports, M = () => root.TitanCoachMemoire;
  const JOUR = 86400000;
  const compte = () => root.state?.user?.id;
  const visiteur = () => !compte() || String(compte()).startsWith("guest_");
  /** Le serveur compte les bornes d'une période en jours UTC : demander demain lui ferait refuser la lecture. Rien d'affiché ne s'en sert. */
  const borne = (d = new Date()) => new Date(d).toISOString().slice(0, 10);

  let page = null, zone = null, cote = null;
  let instantane = null, chargement = true, erreur = "";
  let serie = 0;
  /** Le compte des données à l'écran. Chaque lecture et chaque geste gardent le leur. */
  let vu = null;
  const grand = root.matchMedia("(min-width: 1100px)");
  /** Chaque écran dit quel attribut il écoute (gestes) et quel formulaire il envoie (champs). */
  const vues = {}, gestes = {}, champs = {};
  const vider = [], relire = [];

  /* ---------- Le compte ---------- */
  const contexte = () => ({ owner: compte(), client: root.titanClient, epoch: root.titanAccountTransition?.epoch });
  const courant = (j) => !!j && j.owner === compte() && j.client === root.titanClient && j.epoch === root.titanAccountTransition?.epoch && !visiteur() && !root.titanAccountTransition?.active;
  const feuilles = new Set();
  function suivre(d) {
    feuilles.add(d);
    d.addEventListener("close", () => feuilles.delete(d), { once: true });
    return d;
  }
  /** Le compte a changé, ou ce que l'écran montre n'est plus à lui : tout part, les feuilles de cette page comprises. */
  function effacer() {
    ++serie;
    instantane = vu = envoi = null;
    fige = aRedessiner = false;
    for (const f of vider) f();
    vivants.clear();
    enAttente = null;
    ici = { cote: cotePublic(), onglet: "sportifs", sportif: "", choisi: "" };
    erreur = "";
    chargement = !visiteur();
    // Vidées tout de suite : « close » n'arrive qu'au tour suivant, et rien de l'ancien compte n'attend jusque-là dans la page.
    for (const d of [...feuilles].reverse()) if (d.open) { d.close(); d.replaceChildren(); }
    feuilles.clear();
    if (page) ranger({ remplacer: true });
    dessiner();
  }
  function exiger(j) {
    if (courant(j)) return;
    // Une réponse périmée n'efface jamais un écran plus récent.
    if (j === vu || (vu && !courant(vu))) effacer();
    throw Error("ACCOUNT_CHANGED");
  }
  function vivante() {
    if (courant(vu)) return true;
    effacer();
    return false;
  }

  /** Les refus du serveur qui ont leur phrase : ceux de js/textes/fr.js, que tests/coach-workspace.test.mjs compare aux migrations. */
  const REFUS = Object.keys(root.TITAN_TEXTES.coach.refus).filter((k) => /^[A-Z_]+$/.test(k));
  /** Ce qui a changé ailleurs, depuis la dernière lecture. */
  const CHANGE = ["COACH_CONFLICT", "INVALID_TRANSITION"];
  /** Un refus du serveur, en français. */
  const dire = (e) => e?.dit || (e?.revue && root.TitanCoachReview?.message?.(e.message)) || (REFUS.includes(e?.message) ? T(`refus.${e.message}`) : "") || root.TitanCoachFeedback?.message?.(e?.message) || root.TitanCoachFollowup?.message?.(e?.message) || T(navigator.onLine ? "refus.autre" : "refus.horsLigne");

  /** L'appel garde le compte qui l'a demandé : le jeton est relu, puis comparé, avant et après. */
  async function demanderJeton(j) {
    exiger(j);
    const recu = await j.client?.auth.getSession();
    exiger(j);
    const session = recu?.data?.session;
    if (recu?.error || !session?.access_token || session?.user?.id !== j.owner) {
      effacer();
      chargement = false;
      erreur = T("refus.AUTH_REQUIRED");
      dessiner();
      throw Error("AUTH_REQUIRED");
    }
    return { apikey: root.TITAN_SUPABASE_ANON_KEY, Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" };
  }
  async function recevoir(reponse, j) {
    // Une passerelle en panne répond par une page HTML : ce n'est pas du JSON.
    const resultat = await reponse.json().catch(() => ({ message: "UNAVAILABLE", illisible: true }));
    exiger(j);
    if (resultat?.illisible) throw Error("UNAVAILABLE");
    if (!reponse.ok) throw Error(resultat?.message || "UNAVAILABLE");
    return resultat;
  }
  async function rpc(action, donnees = {}, j = vu, fonction = "titan_coach_portal", brut = false) {
    const headers = await demanderJeton(j);
    const reponse = await (root.titanFetch || fetch)(`${root.TITAN_SUPABASE_URL}/rest/v1/rpc/${fonction}`, { method: "POST", headers, body: JSON.stringify(brut ? donnees : { p_action: action, p_data: donnees }), signal: AbortSignal.timeout(15000) });
    return recevoir(reponse, j);
  }
  /** Une lecture simple de table, bornée par les règles de la base. requete : une chaîne déjà encodée. */
  async function lireTable(table, requete, j = vu) {
    const headers = await demanderJeton(j);
    return recevoir(await (root.titanFetch || fetch)(`${root.TITAN_SUPABASE_URL}/rest/v1/${table}?${requete}`, { headers, signal: AbortSignal.timeout(15000) }), j);
  }

  /* ---------- Les suivis ---------- */
  const drapeau = (nom) => root.titanFlags?.enabled?.(nom, false) === true;
  const mesLiens = (c = ici.cote) => (instantane?.links || []).filter((l) => (c === "coach" ? l.coach_id : l.athlete_id) === compte());
  /** Le suivi ouvert : côté coach, celui de l'adresse ; côté sportif, le coach choisi, sinon le premier. */
  const lien = () => (ici.cote === "coach" ? mesLiens().find((l) => l.id === ici.sportif) || null : mesLiens().find((l) => l.id === ici.choisi) || mesLiens()[0] || null);
  const autreId = (l, c = ici.cote) => (c === "coach" ? l?.athlete_id : l?.coach_id) || null;
  const autre = (l, c = ici.cote) => (c === "coach" ? l?.athlete_name : l?.coach_name) || T("personne");
  /** Une offre Coach, ou un suivi actif où j'accompagne : la même règle que la cloche (notifications.js). */
  function acces() {
    const miens = mesLiens("coach"), pause = miens.filter((l) => l.paused).length;
    return { offre: instantane?.plan || null, actifs: miens.length - pause, pause, places: Number(instantane?.capacity) || 0, ouvert: !!instantane?.plan || miens.length > pause };
  }

  /* ---------- L'adresse ---------- */
  const lireAdresse = () => {
    const q = new URLSearchParams(location.search), coach = q.get("vue") === "coach", onglet = q.get("onglet") || "";
    return { cote: coach ? "coach" : "athlete", onglet: coach && ["programmes", "messages"].includes(onglet) ? onglet : "sportifs", sportif: coach ? q.get("sportif") || "" : "", choisi: "" };
  };
  function adresse({ cote: c = "coach", onglet: vers = "sportifs", sportif = "" } = {}) {
    if (c !== "coach") return "/coaching";
    const q = new URLSearchParams({ vue: "coach" });
    if (vers !== "sportifs") q.set("onglet", vers);
    if (sportif) q.set("sportif", sportif);
    return `/coaching?${q}`;
  }
  let ici = { cote: "athlete", onglet: "sportifs", sportif: "", choisi: "" };
  /** Où en était chaque écran : le retour rouvre la liste à la même hauteur. */
  const hauteurs = new Map();
  /** Ce que l'adresse demande, jusqu'à l'arrivée du compte. Sans compte, « vue=coach » reste : la page parle au coach, et l'inscription y ramène. */
  let demandee = null;
  const cotePublic = () => (visiteur() && demandee?.cote === "coach" ? "coach" : "athlete");
  function ranger({ remplacer = false } = {}) {
    const vers = adresse(ici) + location.hash;
    if (vers !== location.pathname + location.search + location.hash) try { history[remplacer ? "replaceState" : "pushState"](remplacer ? history.state : { titanVue: true }, "", vers); } catch { /* l'écran change quand même */ }
    root.titanShellNav?.avis?.(compte(), {}); // la colonne se redessine : même compte, autre entrée active
  }
  /** Change d'écran sans recharger la page : ce qui est déjà lu reste lu. */
  function aller(vers, { remplacer = false } = {}) {
    UI.surLaPage(() => {
      hauteurs.set(adresse(ici), root.scrollY);
      ici = { ...ici, onglet: "sportifs", sportif: "", ...vers };
      fige = false;
      ranger({ remplacer });
      montrer();
      page.querySelector("header h1")?.focus({ preventScroll: true });
    });
  }
  function montrer(y = 0) {
    dessiner();
    root.scrollTo(0, y);
    return lire();
  }
  function revenir() {
    let deTitan = Boolean(history.state?.titanVue);
    if (!deTitan) try { deTitan = history.length > 1 && new URL(document.referrer).origin === location.origin; } catch { /* pas de page précédente */ }
    if (deTitan) UI.reculer();
    else if (ici.cote === "coach" && !visiteur()) aller({ onglet: ici.onglet }, { remplacer: true });
    else UI.quitter(() => location.assign("/profile"));
  }

  /* ---------- Les lectures ---------- */
  /** Les suivis tels que le serveur vient de les donner. */
  function prendre(suivant) {
    const avant = new Map((instantane?.links || []).map((l) => [l.id, l.revision]));
    instantane = suivant;
    chargement = false;
    erreur = "";
    root.titanShellNav?.coach?.(compte(), acces().ouvert || acces().pause > 0);
    M()?.retenir(compte(), { liens: mesLiens("athlete") });
    // Un partage que le sportif vient de changer ne garde rien de l'ancienne étendue.
    const changes = [...avant].filter(([id, rev]) => (suivant.links || []).find((l) => l.id === id)?.revision !== rev).map(([id]) => id);
    if (changes.length) for (const f of relire) f(changes);
  }
  /** Le serveur a refusé parce que le suivi, ou la séance, a changé ailleurs. Tout se relit avant de rendre la main : l'essai suivant part de
      la bonne version. Sans réseau, l'écran reste, et l'essai suivant relira. */
  async function rafraichir(j) {
    const n = ++serie;
    try {
      const suivant = await rpc("snapshot", {}, j);
      if (n === serie && courant(j)) { prendre(suivant); await lire(true); }
    } catch { fige = false; }
  }
  async function charger() {
    if (vu && !courant(vu)) effacer();
    if (visiteur() || root.titanAccountTransition?.active) return effacer();
    const j = contexte(), n = ++serie;
    vu = j;
    try {
      const suivant = await rpc("snapshot", {}, j);
      if (n !== serie || !courant(j)) return;
      prendre(suivant);
      await lire(true);
    } catch (e) {
      if (!courant(j)) { if (vu === j || (vu && !courant(vu))) effacer(); return; }
      if (n !== serie) return;
      enAttente = null;
      instantane = null;
      chargement = false;
      fige = false;
      erreur = dire(e);
      dessiner();
    }
  }
  /** Ce que l'écran ouvert demande au serveur. force : au chargement et après une action, tout est relu. */
  async function lire(force = false) {
    if (!instantane || !courant(vu)) return;
    const j = vu;
    dessiner();
    await vues[ici.cote]?.lire?.({ force, j });
    if (!courant(j)) return;
    fige = false;
    dessiner();
    reprendre();
    // L'adresse nommait un retour, ou le partage : il s'ouvre, de quelque côté que la page se lise.
    C.retours?.direct();
    C.mon?.direct();
    C.inviter.presenter();
  }
  /** Un refus pendant une lecture : la révocation vide l'écran, le reste se dit sans rien effacer. */
  function panneDe(e, j) {
    if (!courant(j)) { if (vu === j || (vu && !courant(vu))) effacer(); return true; }
    if (e?.message !== "SHARING_UNAVAILABLE") return false;
    instantane = null;
    for (const f of vider) f();
    vivants.clear();
    erreur = dire(e);
    dessiner();
    return true;
  }

  /* ---------- Une action à la fois ---------- */
  let envoi = null, suites = [];
  /** Ce qui attend la fin de l'envoi en cours pour paraître. */
  const apres = (f) => { if (occupe()) suites.push(f); else f(); };
  const occupe = () => Boolean(envoi && courant(envoi.j));
  /** b : ce qui a été touché. Tout ce qui agit autour attend la réponse. L'erreur se dit dans la feuille ou le formulaire s'ils ont une
      ligne [data-erreur], sinon dans un message. */
  async function faire(b, action, { dit = "", relit = true, social = false } = {}) {
    const j = vu;
    if (occupe() || !vivante()) return { ok: false };
    // social : ce geste montre le nom de la personne. Elle le choisit d'abord, si ce n'est pas fait ; y renoncer n'envoie rien.
    if (social && root.TitanNom && (!(await root.TitanNom.avant()) || !courant(j) || occupe())) return { ok: false };
    const tache = envoi = { j }, f = b?.closest?.("form") || null, d = b?.closest?.("dialog") || null;
    const autour = [...(d || page).querySelectorAll("button, input, textarea")].filter((x) => !x.disabled);
    const alerte = f?.querySelector("[data-erreur]") || d?.querySelector("[data-erreur]") || null, etat = d?.querySelector("[data-etat]") || f?.querySelector("[data-etat]") || null;
    if (alerte) alerte.textContent = "";
    autour.forEach((x) => { x.disabled = true; });
    for (const x of [b, f]) x?.setAttribute?.("aria-busy", "true");
    d?.toggleAttribute("data-en-route", true); // la feuille reste ouverte, sans être « occupée » : la ligne d'état doit pouvoir se lire à voix haute
    if (etat) etat.textContent = T("envoi");
    let sortie = { ok: false };
    try {
      const valeur = await action(j);
      if (courant(j)) sortie = { ok: true, valeur };
    } catch (e) {
      if (courant(j) && CHANGE.includes(e?.message)) await rafraichir(j);
      if (!courant(j)) { if (vu === j || (vu && !courant(vu))) effacer(); }
      else if (alerte?.isConnected) alerte.textContent = UI.insecables(dire(e));
      else UI.message({ texte: dire(e) });
    }
    if (envoi === tache) envoi = null;
    const attendues = suites;
    suites = [];
    autour.forEach((x) => { x.disabled = false; });
    for (const x of [b, f]) x?.removeAttribute?.("aria-busy");
    d?.removeAttribute("data-en-route");
    if (etat) etat.textContent = "";
    if (!courant(j)) return { ok: false };
    for (const f of attendues) f();
    if (sortie.ok) {
      if (dit) UI.message({ texte: dit });
      if (relit) await charger();
    }
    if (aRedessiner && !appui) { aRedessiner = false; dessiner(); }
    // Un bouton éteint pendant l'envoi a perdu le clavier ; une autre feuille ouverte entre-temps le garde.
    const dessus = [...document.querySelectorAll("dialog[open]")].at(-1) || null;
    if (b?.isConnected && (d || null) === dessus && (document.activeElement === document.body || !document.activeElement || document.activeElement === d)) b.focus?.({ preventScroll: true });
    return sortie;
  }
  /** La même chose après une question. La réponse vaut pour le compte qui l'a donnée. */
  async function confirmer(question, action, suite) {
    if (occupe() || !vivante()) return { ok: false };
    const j = vu, avant = new Set(document.querySelectorAll("dialog"));
    const reponse = UI.demander(question), d = [...document.querySelectorAll("dialog")].find((x) => !avant.has(x));
    if (d) suivre(d);
    if ((await reponse) !== true || !courant(j)) return { ok: false };
    return faire(null, action, suite);
  }
  /** Une liste où toucher répond. */
  async function choisir(question) {
    const j = vu, avant = new Set(document.querySelectorAll("dialog"));
    const reponse = UI.choisir(question), d = [...document.querySelectorAll("dialog")].find((x) => !avant.has(x));
    if (d) suivre(d);
    const r = await reponse;
    return courant(j) ? r : null;
  }

  /* ---------- Les feuilles ---------- */
  function feuille({ titre, contenu, pied = "", large = false, attrs = {}, surFermeture = null }) {
    if (!vivante()) return null;
    const d = suivre(UI.feuille({ titre, contenu, pied, large, surFermeture }));
    d.dataset.territory = "communaute";
    // Un envoi est en route : ni Échap, ni le retour, ni la croix ne ferment avant la réponse.
    d.addEventListener("cancel", (e) => { if (d.hasAttribute("data-en-route")) e.preventDefault(); });
    d.addEventListener("click", (e) => { if (d.hasAttribute("data-en-route")) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    for (const [nom, valeur] of Object.entries(attrs)) d.setAttribute(nom, valeur);
    return d;
  }
  /** Un formulaire dans une feuille. envoyer(donnees, d, j) appelle le serveur ; la feuille se ferme quand il a répondu oui. */
  function formulaire({ titre, corps, oui, envoyer, large = false, dit = "", relit = true, social = false, avant = null, apres: ensuite = null }) {
    const j = vu;
    const d = feuille({ titre, large, contenu: `<form class="co-forme" novalidate>${corps}<p class="t-secondaire e" role="alert" data-erreur></p>${UI.bouton({ libelle: oui, envoi: true })}</form><p class="t-secondaire" role="status" data-etat></p>` });
    if (!d) return null;
    const f = d.querySelector("form");
    f.setAttribute("aria-busy", "false");
    P.brancherChoix(f, { choisir, suivre });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!d.open || !d.isConnected || occupe()) return;
      if (!courant(j)) { if (j === vu || (vu && !courant(vu))) effacer(); return; }
      const faute = [...f.elements].find((x) => x.willValidate && !x.checkValidity()) || null, refus = faute ? null : avant?.(new FormData(f), f);
      if (faute || refus) {
        f.querySelector("[data-erreur]").textContent = UI.insecables(refus || faute.dataset?.vide || faute.validationMessage);
        (faute?.type === "hidden" ? f.querySelector(`[data-champ="${faute.name}"]`) : faute)?.focus?.();
        return;
      }
      // L'accord se lit avant d'éteindre les champs : un champ éteint disparaît du formulaire.
      const donnees = new FormData(f), b = f.querySelector("[type=submit]");
      const { ok } = await faire(b, (jj) => envoyer(donnees, d, jj), { dit, relit: false, social });
      if (!d.isConnected && !ok) return;
      f.setAttribute("aria-busy", "false");
      if (!ok || !courant(j)) return;
      if (d.open) d.close();
      await ensuite?.(j);
      if (relit && courant(j)) charger();
    });
    return d;
  }

  /* ---------- Le dessin ---------- */
  let appui = false, aRedessiner = false;
  /** Au retour sur l'onglet, les séances partagées ont quitté la mémoire : l'écran reste tel quel jusqu'à la nouvelle réponse. */
  let fige = false;
  const reperer = (a) => {
    if (a.id) return `#${CSS.escape(a.id)}`;
    const r = [...a.attributes].filter((x) => x.name.startsWith("data-")).map((x) => `[${x.name}="${CSS.escape(x.value)}"]`).join("");
    return r ? `${a.tagName.toLowerCase()}${r}` : "";
  };
  /** Un message commencé reste à la personne à qui il s'adresse (data-pour) : ouvrir une autre conversation ne le porte pas chez elle, et le
      retour le retrouve. */
  const commences = new Map();
  vider.push(() => commences.clear());
  const adresses = (el) => /** @type {NodeListOf<HTMLInputElement>} */ (el.querySelectorAll("input[data-pour]"));
  /** Pose un dessin sans perdre le clavier, ni ce qui est écrit dans un champ. Le même dessin ne touche à rien. */
  const dessins = new WeakMap();
  function poser(el, html) {
    if (!el) return false;
    const deja = dessins.get(el);
    if (deja?.html === html && deja.premier === el.firstChild) return false;
    const actif = document.activeElement, dedans = actif && actif !== el && el.contains(actif) ? actif : null, repere = dedans ? reperer(dedans) : "";
    const place = dedans && typeof dedans.selectionStart === "number" ? [dedans.selectionStart, dedans.selectionEnd] : null;
    if (courant(vu)) for (const c of adresses(el)) if (c.value) commences.set(c.dataset.pour, c.value); else commences.delete(c.dataset.pour);
    const ecrits = [...el.querySelectorAll("input[id]:not([type=checkbox]):not([type=hidden]):not([data-pour]), textarea[id]")].filter((c) => c.value !== c.defaultValue).map((c) => [c.id, c.value]);
    el.innerHTML = html;
    dessins.set(el, { html, premier: el.firstChild });
    for (const [id, valeur] of ecrits) { const c = document.getElementById(id); if (c && el.contains(c)) c.value = valeur; }
    for (const c of adresses(el)) c.value = commences.get(c.dataset.pour) || "";
    if (dedans) {
      const cible = repere && el.querySelector(repere);
      if (cible) { cible.focus({ preventScroll: true }); if (place) try { cible.setSelectionRange(...place); } catch { /* ce champ n'a pas de curseur */ } }
      else { if (!el.hasAttribute("tabindex")) el.tabIndex = -1; el.focus({ preventScroll: true }); }
    }
    return true;
  }
  /* Les programmes, les bilans et les groupes dessinent eux-mêmes leur partie. Leur élément survit à un nouveau dessin de la page. */
  const vivants = new Map();
  function monter(nom, cle, monteur) {
    const place = page.querySelector(`[data-co-place="${nom}"]`);
    if (!place) { vivants.delete(nom); return null; }
    const v = vivants.get(nom);
    if (v && v.cle === cle && courant(v.j)) {
      if (v.el !== place) place.replaceWith(v.el);
      // Une nouvelle lecture de la page relit aussi cette partie, sans fermer ce qui s'y prépare.
      if (v.j !== vu) { v.j = vu; v.api?.reload?.(); }
      return v.api;
    }
    const n = { cle, j: vu, el: place, api: null };
    vivants.set(nom, n);
    n.api = monteur(place, () => courant(n.j) && vivants.get(nom) === n && page.contains(n.el)) || null;
    return n.api;
  }
  function entete() {
    const h = page.querySelector("header"), v = vues[ici.cote], fille = visiteur() || ici.cote !== "coach" || Boolean(instantane && v?.fille?.());
    const titre = (instantane && v?.titre?.()) || T(ici.cote === "coach" ? "espace" : "mien");
    h.classList.toggle("fille", fille);
    page.dataset.vue = instantane ? v?.nom?.() || "" : "";
    document.body.toggleAttribute("data-fille", fille);
    const h1 = h.querySelector("h1");
    if (h1.textContent !== titre) h1.textContent = titre;
    h1.tabIndex = -1;
    document.title = `${titre} — TITAN`;
    const retour = h.querySelector("[data-co-retour]"), vers = ici.cote === "coach" && !visiteur() ? adresse({ onglet: ici.onglet }) : "/profile";
    retour.hidden = !fille;
    if (retour.getAttribute("href") !== vers) retour.setAttribute("href", vers);
    // Une zone vide se cache ici, pas par « :empty » : Chrome garde l'ancien style d'une zone vidée puis remplie sous un « :has() ».
    for (const [ou, quoi] of [["[data-segments]", "segments"], ["[data-outils]", "outils"]]) {
      const place = h.querySelector(ou), html = (instantane && v?.[quoi]?.()) || "";
      place.hidden = !html;
      poser(place, html);
    }
  }
  function corps() {
    const coach = ici.cote === "coach", retour = encodeURIComponent(coach ? adresse() : "/coaching");
    if (visiteur()) return `<section class="co-accueil"><h2 class="t-section">${ecrire(T(coach ? "visiteur.titreCoach" : C.inviter.attend() ? "visiteur.titreInvite" : "visiteur.titre"))}</h2><p class="t-texte">${ecrire(T(coach ? "visiteur.phraseCoach" : C.inviter.attend() ? "visiteur.phraseInvite" : "visiteur.phrase"))}</p>${UI.bouton({ libelle: T("visiteur.creer"), href: `/login?mode=signup&next=${retour}` })}${UI.bouton({ libelle: T("visiteur.connexion"), genre: "second", href: `/login?next=${retour}` })}${UI.bouton({ libelle: T("visiteur.comment"), genre: "texte", href: "/pour-les-coachs" })}</section>`;
    if (chargement) return UI.ouverture(zone, { nombre: 5 });
    if (!instantane) return `<div role="status">${UI.vide({ phrase: erreur || T("refus.autre"), bouton: { libelle: UI.texte("commun.reessayer"), genre: "second", attrs: { "data-reessayer": true } } })}</div>`;
    return vues[ici.cote].html();
  }
  function dessiner() {
    if (!zone) return;
    // Pendant un envoi, ou tant que le doigt ou la touche est enfoncé, rien ne bouge : le dessin attend.
    if (instantane && (occupe() || appui || fige)) { aRedessiner = true; return; }
    entete();
    poser(zone, corps());
    const aCote = (instantane && grand.matches && vues[ici.cote].cote?.()) || "";
    cote.hidden = !aCote;
    poser(cote, aCote);
    zone.setAttribute("aria-busy", String(chargement && !visiteur()));
    if (instantane) vues[ici.cote].monter?.();
    for (const d of feuilles) d.dispatchEvent(new CustomEvent("titan:coach-redessine"));
  }
  const relacher = () => {
    if (!appui) return;
    appui = false;
    root.setTimeout(() => { if (aRedessiner && !appui && !occupe()) { aRedessiner = false; dessiner(); } }, 0);
  };

  /* ---------- Les gestes : chaque écran dit quel attribut il écoute ---------- */
  /** Au retour sur l'onglet, ce qui est à l'écran attend sa nouvelle lecture. Un geste touché pendant ce temps attend avec elle, puis part
      sur ce qui vient d'arriver. Un seul attend : le dernier touché. */
  let enAttente = null;
  function attendre(nom, b) {
    enAttente?.b.removeAttribute("aria-busy");
    enAttente = { nom, b, d: b.closest("dialog"), repere: reperer(b), j: vu };
    b.setAttribute("aria-busy", "true");
  }
  function reprendre() {
    const a = enAttente;
    enAttente = null;
    a?.b.removeAttribute("aria-busy");
    if (!a || !courant(a.j) || !instantane || occupe() || (a.d && !a.d.open)) return;
    const b = a.b.isConnected ? a.b : a.repere && (a.d || page).querySelector(a.repere);
    if (b) gestes[a.nom](b, b.getAttribute(a.nom)); else UI.message({ texte: T("refus.ecran") });
  }
  function cliquer(e) {
    if (e.defaultPrevented || e.button) return;
    const cible = e.target instanceof Element ? e.target : null, chez = (b) => b && (page.contains(b) || feuilles.has(b.closest("dialog")));
    const b = cible?.closest(Object.keys(gestes).map((a) => `[${a}]`).join(","));
    if (chez(b)) {
      const nom = Object.keys(gestes).find((a) => b.hasAttribute(a));
      if (b.tagName === "A") { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); }
      if (b.disabled || b.type === "submit") return;
      if (nom !== "data-co-retour" && nom !== "data-reessayer" && !vivante()) return;
      if (occupe()) return;
      if (fige && nom !== "data-co-retour" && nom !== "data-reessayer") return void attendre(nom, b);
      return void gestes[nom](b, b.getAttribute(nom), e);
    }
    const a = cible?.closest("a[href]");
    if (!a || !chez(a) || a.target || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const vers = new URL(a.href, location.href);
    if (vers.origin !== location.origin || vers.pathname !== "/coaching" || vers.hash || !instantane) return;
    e.preventDefault();
    if (!vivante()) return;
    const q = vers.searchParams;
    aller(q.get("vue") === "coach" ? { cote: "coach", onglet: q.get("onglet") || "sportifs", sportif: q.get("sportif") || "" } : { cote: "athlete" });
  }
  gestes["data-co-retour"] = () => revenir();
  gestes["data-reessayer"] = () => { chargement = true; erreur = ""; dessiner(); charger(); };
  function envoyer(e) {
    const f = e.target;
    if (!(f instanceof HTMLFormElement) || !f.dataset.forme || !(page.contains(f) || feuilles.has(f.closest("dialog")))) return;
    e.preventDefault();
    if (vivante() && !occupe()) champs[f.dataset.forme]?.(f, new FormData(f));
  }

  const C = {
    T, F, SP, UI, vues, gestes, champs, vider, relire, compte, contexte, courant, rpc, lireTable, drapeau, mesLiens, lien, autre, autreId, acces, adresse, aller, charger, lire, panneDe, faire, occupe, apres, confirmer, choisir, feuille, formulaire,
    suivre, poser, monter, dessiner, dire, borne, JOUR, grand, vivante, effacer,
    envoye: (id) => { commences.delete(id); for (const c of adresses(page)) if (c.dataset.pour === id) c.value = ""; },
    ici: () => ici, job: () => vu, instantane: () => instantane, choisirCoach: (id) => { ici.choisi = id; montrer(root.scrollY); },
    changer: (vers) => { ici = { ...ici, ...vers }; },
  };
  root.TitanCoach = C;
  for (const installer of root.TitanCoachModules || []) installer(C);

  let commence = false;
  function commencer() {
    page = document.getElementById("contenu");
    zone = document.getElementById("coaching");
    cote = document.getElementById("co-cote");
    if (!zone || !root.state?.user || commence) return;
    commence = true;
    SP()?.ensure?.();
    demandee = lireAdresse();
    if (visiteur()) ici.cote = cotePublic(); else { ici = demandee; demandee = null; }
    ranger({ remplacer: true });
    document.addEventListener("click", cliquer);
    document.addEventListener("submit", envoyer);
    document.addEventListener("pointerdown", () => { appui = true; }, true);
    ["pointerup", "pointercancel"].forEach((nom) => document.addEventListener(nom, relacher, true));
    document.addEventListener("keydown", (e) => { if (e.key === " " && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) appui = true; }, true);
    document.addEventListener("keyup", relacher, true);
    root.addEventListener("blur", relacher);
    grand.addEventListener("change", dessiner);
    root.addEventListener("popstate", () => {
      const vers = lireAdresse();
      if (vers.cote === ici.cote && vers.onglet === ici.onglet && vers.sportif === ici.sportif) return;
      const y = hauteurs.get(adresse(vers)) || 0;
      ici = { ...vers, choisi: ici.choisi };
      fige = false;
      root.titanShellNav?.avis?.(compte(), {});
      montrer(y);
    });
    dessiner();
    charger();
  }
  root.addEventListener("titan:account-changing", () => { if (commence) effacer(); });
  root.addEventListener("titan:account-changed", () => {
    if (!commence) return;
    if (!visiteur() && demandee) { ici = demandee; demandee = null; ranger({ remplacer: true }); }
    charger();
  });
  root.addEventListener("titan:flags-updated", () => { if (commence && instantane) { for (const v of Object.values(vues)) v.veiller?.(); lire(); } });
  root.addEventListener("online", () => { if (commence) charger(); });
  document.addEventListener("visibilitychange", () => {
    if (!commence) return;
    if (!document.hidden) return void charger();
    fige = Boolean(instantane);
    C.cacher?.();
  });
  root.addEventListener("pagehide", () => { for (const f of vider) f(); instantane = null; });
  root.addEventListener("pageshow", (e) => { if (commence && e.persisted) { chargement = true; dessiner(); charger(); } });
  root.addEventListener("titan:history-updated", () => setTimeout(commencer, 0));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(commencer, 0));
  else setTimeout(commencer, 0);
})(window);
