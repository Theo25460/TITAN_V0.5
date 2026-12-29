/* TITAN · Communauté (HUMAN DESIGN III, lot L6) : trois vues, Fil, Défis et Clubs, la page Amis et leurs pages filles.
   Ce fichier tient ce qui est commun : le compte de chaque appel, la lecture de titan_social_overview, l'adresse de la vue, une seule
   action à la fois, et le Fil. Les autres vues s'inscrivent dans `vues` : communaute-amis.js, communaute-defis.js,
   communaute-equipe.js, clubs.js et cordee.js. Rien n'est public par défaut ; le serveur vérifie chaque accord et chaque blocage. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire } = UI;
  const T = (cle, v) => UI.texte(`communaute.${cle}`, v);
  const F = () => root.TitanFormat, SP = () => root.TitanSports;
  const SEGMENTS = ["", "defis", "clubs"];
  /** Une page fille et la vue où elle se range. */
  const PARENTE = { amis: "", equipe: "clubs", club: "clubs", sortie: "clubs", cordee: "defis", cairn: "defis" };
  /** Les anciennes ancres mènent à la vue qui les a remplacées. */
  const ANCRES = { moments: "", amis: "amis", inviter: "amis", defis: "defis", duels: "defis", duo: "defis", cordee: "defis", expedition: "defis", guilde: "clubs", clubs: "clubs" };
  /** Ce qui a changé de maison : son ancien lien y mène (« Votes et idées » dans l'Aide, la faction et les Distinctions au Carnet). */
  const PARTIS = { consultations: "/service#voter", factions: "/adventure#faction", pantheon: "/adventure#distinctions" };
  const parti = () => { const vers = PARTIS[location.hash.slice(1)]; if (vers) location.replace(vers); return !!vers; };

  /* AUD-11 : un lien reçu (/social?ami=TN-…, ?guilde=G-…, ?invitation=<64 hex>) ouvre la bonne vue et survit à l'inscription par ?next=.
     Seul un code bien formé est lu ; le serveur vérifie toujours le code, l'accord et les blocages. */
  const lireCode = (q, nom, forme) => { const v = String(q.get(nom) || "").trim(); const c = nom === "invitation" ? v.toLowerCase() : v.toUpperCase(); return forme.test(c) ? c : ""; };
  function lireCodes() {
    const q = new URLSearchParams(location.search);
    return { ami: lireCode(q, "ami", /^TN-[A-Z0-9]{4,10}$/), equipe: lireCode(q, "guilde", /^G-[A-Z0-9]{4,10}$/), invitation: lireCode(q, "invitation", /^[0-9a-f]{64}$/), rdv: Boolean(q.get("rdv")) };
  }
  let codes = lireCodes();

  let page = null, zone = null, cote = null;
  let donnees = null, sequence = 0;
  let etat = "chargement"; // chargement, pret, visiteur, session, erreur, horsLigne
  let erreur = "", bientot = false, rapport = "COMMUNITY_LOAD_FAILED";
  /** Le compte des données à l'écran, et celui de la dernière lecture demandée. */
  let job = null, demande = null;
  /** La seule action en cours : { job }. */
  let envoi = null, aRedessiner = false, appui = false;
  /** L'invitation personnelle ouverte : null, { valid, inviter, own, friends } ou { faite: true }. */
  let invitation = null;
  /** Ce que l'adresse demandait d'ouvrir une fois les données là : { quoi, code }. */
  let arrivee = null;
  let place = 0;
  const Suite = () => root.TitanFilContinu;
  const vues = {}, gestes = {}, formes = {};
  /** La semaine des amis (communaute-semaine.js) s'ajoute à ce que ce fichier partage. */
  const C = () => root.TitanCommunaute;
  /* La Cordée commune (N8) : derrière le drapeau « screens.cordee_commune », ses écrans prennent la place de « Ton équipe », du Fil et des
     Défis. Ses fichiers ne se demandent qu'à ce moment-là. Tant que le serveur ne la connaît pas, les vues d'ici restent. */
  const poserFichier = (nom, champs) => new Promise((ok, non) => { const x = Object.assign(document.createElement(nom), champs); x.onload = ok; x.onerror = non; document.head.append(x); });
  const commune = {
    vol: null, rate: false,
    voulue: () => !commune.rate && root.titanFlags?.enabled?.("screens.cordee_commune", false) === true,
    /** Ses fichiers arrivent : l'écran attend un moment au lieu de montrer l'ancien puis le nouveau. */
    enRoute: () => commune.voulue() && !root.TitanProfilSportif,
    /** « Pierre après pierre » (F15), derrière son propre drapeau. Sans ses fichiers, la Cordée reste entière. */
    cairn: null,
    chargerCairn: () => (commune.cairn ||= root.titanFlags?.enabled?.("screens.cairn", false) !== true ? null : ["/js/core/cairn.js?v=1", "/js/core/hameau.js?v=1", "/js/core/cairn-image.js?v=1", "/js/core/cairn-calques.js?v=1", "/js/textes/cairn.js?v=1", "/js/app/cairn-suivi.js?v=1", "/js/app/cairn.js?v=1"]
      .reduce((avant, src) => avant.then(() => poserFichier("script", { src })), poserFichier("link", { rel: "stylesheet", href: "/css/titan/cairn.css?v=1" })).then(() => { if (etat !== "pret") return; vueDe(ici.vue)?.lire?.(false); dessiner(); }, () => { commune.cairn = null; })),
    charger() {
      if (!commune.voulue()) return commune.vol;
      if (commune.vol) { if (root.TitanProfilSportif) void commune.chargerCairn(); return commune.vol; }
      const style = poserFichier("link", { rel: "stylesheet", href: "/css/titan/commune.css?v=1" });
      // Dans l'ordre : les règles, les textes, la Cordée, les sorties, les défis, ce qu'il y a autour.
      commune.vol = ["/js/core/cordee-commune.js?v=1", "/js/textes/commune.js?v=1", "/js/app/commune.js?v=1", "/js/app/sorties.js?v=1", "/js/app/defis-communs.js?v=1", "/js/app/commune-profil.js?v=1"]
        .reduce((avant, src) => avant.then(() => poserFichier("script", { src })), style).then(() => commune.chargerCairn()).then(() => {
          if (etat !== "pret") return;
          // Un serveur sans la migration : l'écran d'avant reste, et il lui faut sa propre lecture.
          Promise.resolve(root.TitanCommune.lireClubs(false)).finally(() => { if (!root.TitanCommune.ouverte()) vues[ici.vue]?.lire?.(false); });
          vueDe(ici.vue)?.lire?.(false);
        }, () => { commune.rate = true; }).then(() => { if (etat === "pret") dessiner(); });
      return commune.vol;
    },
  };
  const vueDe = (nom) => (root.TitanProfilSportif && commune.voulue() && root.TitanCommune.ouverte() && root.TitanCommune.page(nom)) || vues[nom];
  const grand = root.matchMedia("(min-width: 1100px)"), large = root.matchMedia("(min-width: 1000px)");

  /* ---------- Le compte ---------- */
  const compte = () => root.state?.user?.id || null;
  const visiteur = () => !compte() || String(compte()).startsWith("guest_");
  const contexte = () => ({ owner: compte(), client: root.titanClient, epoch: root.titanAccountTransition?.epoch });
  const courant = (j) => !!j && !visiteur() && j.owner === compte() && j.client === root.titanClient
    && j.epoch === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
  async function rpc(nom, params = {}, j = job) {
    if (!courant(j)) throw new Error("COMMUNITY_SESSION_CHANGED");
    const { data: auth, error: refus } = await j.client.auth.getSession();
    if (!courant(j)) throw new Error("COMMUNITY_SESSION_CHANGED");
    const session = auth?.session;
    if (refus || !session?.access_token || session.user?.id !== j.owner) throw Object.assign(new Error("COMMUNITY_SESSION_CHANGED"), { sansSession: true });
    // Le SDK peut relire une autre session plus tard, dans fetchWithAuth : l'appel garde le compte qui l'a demandé.
    const { data, error } = await j.client.rpc(nom, params).setHeader("Authorization", `Bearer ${session.access_token}`);
    if (!courant(j)) throw new Error("COMMUNITY_SESSION_CHANGED");
    if (error) throw error;
    return data;
  }
  const MESSAGES = {
    FRIEND_CODE_NOT_FOUND: "Aucun profil trouvable avec ce code.",
    INVALID_FRIEND_CODE: "Un code ami ressemble à TN-AB12.",
    CANNOT_ADD_SELF: "C’est ton propre code.",
    SOCIAL_RATE_LIMIT: "Beaucoup d’actions en peu de temps. Réessaie plus tard.",
    RATE_LIMITED: "Beaucoup de changements en peu de temps. Réessaie dans un moment.",
    CHALLENGE_INVITEES: "Choisis entre un et dix amis.",
    CHALLENGE_INVALID: "Vérifie l’objectif et la durée.",
    EXPEDITION_CLOSED: "Ce défi est terminé.",
    GUILD_OWNER_REQUIRED: "Seul le responsable règle l’objectif.",
    CHAT_RATE_LIMIT: "Doucement : cinq messages par minute au plus.",
    INSUFFICIENT_CREDITS: "Cette action demande encore des crédits.",
    INVALID_GUILD_CODE: "Un code d’équipe ressemble à G-AB12.",
    GUILD_NOT_FOUND: "Aucune équipe avec ce code.",
    REQUEST_NOT_FOUND: "Cette demande n’existe plus.",
    CHALLENGE_TRANSITION_INVALID: "Ce défi a déjà changé.",
    CHALLENGE_NOT_FOUND: "Ce défi n’existe plus.",
    CHALLENGE_ENDED: "Ce défi est terminé.",
    CHALLENGE_RUNNING: "Ce défi n’est pas encore terminé.",
    QUEST_ENDED: "Cette semaine est terminée.",
    GOAL_ENDED: "Cet objectif est terminé.",
    NOT_ELIGIBLE: "Ce sera possible un jour après la création du compte.",
    MOMENT_NOT_FOUND: "Ce partage n’est plus visible.",
    LINK_INVALID: "Ce lien ne marche plus. Demande-en un nouveau.",
    LINK_OWN: "C’est ton propre lien. Envoie-le à un ami.",
    LINK_LIMIT_5: "Cinq liens attendent déjà. Retires-en un.",
    ACCOUNT_SUSPENDED: "Ce compte ne peut pas faire cette action.",
    CONTENT_NOT_FOUND: "Ce contenu n’existe plus.",
  };
  const absente = (e) => e?.code === "PGRST202" || String(e?.message || "").includes("Could not find the function");
  /** Un refus du serveur, en français. */
  function dire(e) {
    if (e?.dit) return e.dit;
    const brut = String(e?.message || e || ""), commun = root.TitanCordeeCommune?.refus(e);
    if (commun && root.TITAN_TEXTES.commune) return UI.texte(`commune.refus.${commun}`);
    const code = Object.keys(MESSAGES).find((x) => brut.includes(x));
    if (code) return MESSAGES[code];
    if (absente(e)) return "Cette fonction est indisponible pour le moment.";
    return navigator.onLine ? "Action impossible. Réessaie dans un instant." : "Pas de réseau. Réessaie une fois en ligne.";
  }

  /* ---------- Les feuilles : elles se redessinent avec les données et se ferment au changement de compte ---------- */
  const feuilles = new Set();
  /** La phrase d'un refus, à mettre dans le pied : au bas du contenu, le bouton collé la couvrait. */
  const REFUS = `<p class="t-secondaire e" role="alert" data-erreur></p>`;
  /** html : une fonction. Elle rend null quand son objet n'existe plus : la feuille se ferme. pied : de même, ou rien. */
  function feuille({ titre, html, pied = null, attrs = {}, surFermeture = null }) {
    const contenu = html();
    if (contenu === null) return null;
    const f = { html, pied, d: null }, bas = pied?.() || "";
    f.d = UI.feuille({ titre, contenu, pied: bas, surFermeture: () => { feuilles.delete(f); surFermeture?.(); } });
    f.d.classList.add("titan");
    // Le premier dessin est connu : une lecture qui n'apprend rien ne réécrit pas la feuille.
    f.d.querySelector(".feuille-corps").__html = contenu;
    if (bas) f.d.querySelector(".feuille-pied").__html = bas;
    for (const [nom, valeur] of Object.entries(attrs)) f.d.setAttribute(nom, valeur);
    feuilles.add(f);
    return f.d;
  }
  /** lecture : le dessin vient de données arrivées, pas d'un choix de la personne ; le refus qu'elle lit reste affiché. */
  function redessinerFeuilles(lecture = false) {
    if (appui) { aRedessiner = true; return; }
    for (const f of [...feuilles]) {
      if (!f.d.open || f.d.getAttribute("aria-busy") === "true") continue;
      const contenu = f.html();
      if (contenu === null) { f.d.close(); continue; }
      const dit = () => f.d.querySelector("[data-erreur]"), change = f.d.querySelector(".feuille-corps").__html !== contenu, refus = lecture || !change ? dit()?.textContent || "" : "";
      poser(f.d.querySelector(".feuille-corps"), contenu);
      const pied = f.d.querySelector(".feuille-pied");
      if (pied && f.pied) poser(pied, f.pied() || "");
      const ligne = dit();
      if (ligne && ligne.textContent !== refus) ligne.textContent = refus;
    }
  }
  function fermerTout() {
    // Une feuille peut montrer les noms et les gestes de l'ancien compte. Le rapport d'assistance garde les siens.
    for (const d of [...document.querySelectorAll("dialog[open]")].reverse()) if (!d.matches(".help-report")) d.close();
  }

  /* ---------- Une action à la fois ---------- */
  const occupe = () => Boolean(envoi && courant(envoi.job));
  /** Fermer la feuille d'où part un geste, même si une lecture a redessiné ce bouton ou ce formulaire entre-temps. */
  const origines = new WeakMap();
  const origine = (el) => { const d = el.closest("dialog"); if (d) origines.set(el, d); return el; };
  const fermer = (el) => (el?.closest?.("dialog") || origines.get(el))?.close();
  /** Joue une action du serveur. b : ce qui a été touché ; tout ce qui agit autour attend la réponse. Rend { ok, valeur } ; l'erreur se
      dit dans la feuille si elle a une ligne [data-erreur], sinon dans un message. */
  async function faire(b, action, { dit = "", relire = true, muet = false, social = false } = {}) {
    const j = job;
    if (!courant(j) || occupe()) return { ok: false };
    // social : ce geste montre ton nom à quelqu'un. S'il est encore provisoire, la feuille « Choisir ton nom » passe d'abord (js/app/nom.js).
    const nomme = !social || root.TitanNom.avant();
    if (nomme !== true && (!(await nomme) || !courant(j) || occupe())) return { ok: false, ferme: true };
    if (!navigator.onLine) { UI.message({ texte: dire("") }); return { ok: false }; }
    const tache = envoi = { job: j };
    const d = b?.closest?.("dialog") || null;
    const autour = [...(d ? d.querySelectorAll("button, input, textarea") : document.querySelectorAll("#contenu [data-geste], #contenu [type=submit], #contenu form input"))].filter((c) => !c.disabled);
    autour.forEach((c) => { c.disabled = true; });
    b?.setAttribute?.("aria-busy", "true");
    d?.setAttribute("aria-busy", "true");
    const dirErreur = d?.querySelector("[data-erreur]") || b?.closest?.("form")?.querySelector("[data-erreur]") || null;
    if (dirErreur) dirErreur.textContent = "";
    const attente = muet ? 0 : root.setTimeout(() => { if (envoi === tache && courant(j)) UI.message({ texte: T("envoi") }); }, 1500);
    let sortie = { ok: false };
    try {
      const valeur = await action(j);
      if (courant(j)) sortie = { ok: true, valeur };
    } catch (e) {
      if (courant(j)) { if (dirErreur?.isConnected) dirErreur.textContent = dire(e); else UI.message({ texte: dire(e) }); }
    } finally {
      clearTimeout(attente);
      if (envoi === tache) envoi = null;
      autour.forEach((c) => { c.disabled = false; });
      b?.removeAttribute?.("aria-busy");
      d?.removeAttribute("aria-busy");
    }
    if (!courant(j)) return { ok: false };
    if (sortie.ok) {
      // Ce que l'Accueil gardait de cette page (js/app/cercle.js) vient de changer : il la relira.
      try { sessionStorage.removeItem("titan_cercle_v1"); } catch { /* rien n'était gardé */ }
      if (dit) UI.message({ texte: dit });
      if (relire) await charger();
    }
    if (aRedessiner) { aRedessiner = false; dessiner(); }
    // Le clavier reste où il était : un bouton éteint pendant l'envoi a perdu le focus.
    if (b?.isConnected && (document.activeElement === document.body || !document.activeElement)) b.focus?.({ preventScroll: true });
    return sortie;
  }
  /** La même chose après une question. */
  async function confirmer(question, action, suite) {
    const j = job;
    if (!courant(j) || occupe()) return { ok: false };
    if ((await UI.demander({ danger: true, ...question })) !== true || !courant(j)) return { ok: false };
    return faire(null, action, suite);
  }

  /* ---------- La lecture ---------- */
  const oublierVues = () => { for (const v of [...Object.values(vues), root.TitanCommune]) v?.oublier?.(); };
  function vider(prochain) {
    ++sequence;
    donnees = job = demande = null;
    envoi = null; aRedessiner = false;
    erreur = ""; bientot = false; invitation = null; Suite()?.oublier();
    oublierVues();
    etat = prochain;
    fermerTout();
    document.querySelector(".messages")?.replaceChildren();
    dessiner();
  }
  async function charger() {
    if (root.titanAccountTransition?.active) return vider("session");
    if (visiteur()) return vider("visiteur");
    if (!root.titanClient) { vider("erreur"); return; }
    if (!navigator.onLine) { if (etat !== "pret" || !courant(job)) vider("horsLigne"); return; }
    // Une relecture en arrière-plan attend la réponse de l'action en cours : le texte écrit reste en place.
    if (etat === "pret" && occupe()) return;
    if (demande && !courant(demande)) fermerTout();
    const j = contexte(), n = ++sequence;
    const dernier = () => n === sequence && courant(j);
    // Après une action du même compte, l'écran reste en place jusqu'à la réponse : rien ne se replie sous le doigt.
    const doux = etat === "pret" && donnees && courant(job);
    demande = j;
    if (!doux) { donnees = job = null; bientot = false; etat = "chargement"; dessiner(); }
    // La cordée et le duo ont leurs propres lectures. La vue Défis les attend un moment : son premier bloc ne change pas sous l'œil.
    const voisins = Promise.race([Promise.allSettled([root.TitanCordeeView?.ready?.(), root.TitanBuddy?.ready?.()]), new Promise((ok) => root.setTimeout(ok, !doux && ici.vue === "defis" ? 1200 : 0))]);
    // Le Fil commence par la semaine des amis : « Encourager » arrive avec elle, pas après.
    const encouragements = ici.vue ? null : Promise.race([C().semaine?.lire(doux), new Promise((ok) => root.setTimeout(ok, doux ? 0 : 800))]);
    const ecrans = Promise.race([commune.charger(), new Promise((ok) => root.setTimeout(ok, commune.enRoute() ? 1500 : 0))]);
    try {
      const vue = await rpc("titan_social_overview", {}, j);
      if (!dernier()) return;
      if (vue?.me?.id !== j.owner) throw new Error("INVALID_COMMUNITY_RESPONSE");
      if (codes.invitation && !invitation) {
        const lue = await rpc("titan_friend_link_preview_v1", { p_token: codes.invitation }, j).catch(() => ({ valid: false }));
        if (!dernier()) return;
        invitation = lue && typeof lue === "object" ? lue : { valid: false };
      }
      await Promise.all([voisins, ecrans, encouragements]);
      if (!dernier()) return;
      donnees = vue; job = j; etat = "pret";
    } catch (e) {
      if (!dernier()) return;
      // Une lecture ratée garde l'écran. Une session absente, ou d'un autre, ne laisse rien de privé à l'écran.
      if (doux && !e?.sansSession) { UI.message({ texte: T("etats.erreur") }); return; }
      if (e?.sansSession) { fermerTout(); oublierVues(); }
      donnees = job = null;
      erreur = dire(e); bientot = absente(e);
      rapport = e?.message === "INVALID_COMMUNITY_RESPONSE" ? "COMMUNITY_RESPONSE_INVALID" : "COMMUNITY_LOAD_FAILED";
      etat = "erreur";
    }
    dessiner();
    if (etat !== "pret") return;
    vueDe(ici.vue)?.lire?.(doux);
    if (place) { const y = place; place = 0; root.requestAnimationFrame(() => root.scrollTo(0, y)); }
    ouvrirArrivee();
  }

  /* ---------- Les lectures à part : le duo, la cordée, les clubs, les défis communs, le classement ----------
     Une seule demande à la fois, liée au compte qui l'a faite. Une fonction absente du serveur, ou fermée par son drapeau, ne montre rien. */
  const drapeau = (nom) => !nom || root.titanFlags?.enabled?.(nom, false) === true;
  function lecture({ nom, flag = "", params = () => ({}), recevoir = (x) => x, fraicheur = 60000, evenement = "" }) {
    let valeur = null, lue = false, pour = null, vol = null, heure = 0, manque = false, panne = "";
    const oublier = () => { valeur = null; lue = false; pour = null; vol = null; heure = 0; manque = false; panne = ""; };
    /** Une action du serveur a rendu l'état entier : c'est la lecture la plus fraîche, celle qui volait ne la remplace pas. */
    const poser = (neuve) => { pour = contexte(); vol = null; valeur = recevoir(neuve); lue = true; heure = Date.now(); panne = ""; };
    const verifier = () => { if (pour && !courant(pour)) oublier(); };
    const ouverte = () => { verifier(); return !visiteur() && !root.titanAccountTransition?.active && !manque && drapeau(flag); };
    function demander(force = false) {
      if (!ouverte() || !navigator.onLine) return Promise.resolve(valeur);
      if (vol && !force) return vol.promesse;
      if (!force && lue && Date.now() - heure < fraicheur) return Promise.resolve(valeur);
      const j = pour = contexte(), tour = vol = {};
      tour.promesse = (async () => {
        try {
          const recue = recevoir(await rpc(nom, params(), j));
          if (vol === tour && courant(j)) { valeur = recue; lue = true; heure = Date.now(); panne = ""; }
        } catch (e) {
          if (vol === tour && courant(j)) { if (absente(e)) manque = true; else panne = dire(e); }
        }
        if (vol !== tour) return vol ? vol.promesse : valeur;
        vol = null;
        if (courant(j)) { if (evenement) root.dispatchEvent(new CustomEvent(evenement)); quandDonnees(); }
        return valeur;
      })();
      return tour.promesse;
    }
    return { demander, oublier, poser, ouverte, valeur: () => { verifier(); return ouverte() ? valeur : null; }, lue: () => { verifier(); return lue; }, panne: () => { verifier(); return lue ? "" : panne; }, enCours: () => Boolean(vol) };
  }
  /** Le bloc d'une lecture qui n'a pas répondu : une phrase et « Réessayer ». Le reste de l'écran vit. */
  const enPanne = (phrase, quoi) => `<div class="cm-panne" role="status"><p class="t-texte">${ecrire(phrase)}</p>${UI.bouton({ libelle: UI.texte("commun.reessayer"), genre: "second", petit: true, attrs: { "data-geste": "relire", "data-quoi": quoi } })}</div>`;
  const relectures = {};

  /* ---------- L'adresse ---------- */
  const lireAdresse = () => {
    const q = new URLSearchParams(location.search), v = q.get("vue") || "";
    return { vue: SEGMENTS.includes(v) || v in PARENTE ? v : "", id: q.get("id") || "", onglet: q.get("onglet") || "" };
  };
  const adresse = (vue, id = "") => `/social${vue ? `?vue=${vue}${id ? `&id=${encodeURIComponent(id)}` : ""}` : ""}`;
  /** Ce qu'un lien reçu ou une ancienne ancre demande : la vue, et ce qu'il faut y ouvrir. */
  function lireArrivee() {
    const ancre = location.hash.slice(1);
    codes = lireCodes();
    if (codes.invitation) return { vue: "amis", quoi: "" };
    if (codes.ami) return { vue: "amis", quoi: "code", code: codes.ami };
    if (codes.equipe) return { vue: "clubs", quoi: "equipe", code: codes.equipe };
    if (codes.rdv) return { vue: "clubs", quoi: "" };
    if (ancre in ANCRES) return { vue: ANCRES[ancre], quoi: ancre === "inviter" ? "inviter" : ["duo", "cordee", "expedition"].includes(ancre) ? "ancre" : "", code: ancre === "expedition" ? ancre : "defis" };
    return null;
  }
  let ici = { vue: "", id: "", onglet: "" };
  function arriver() {
    const demandee = lireArrivee();
    if (!demandee) return;
    arrivee = demandee.quoi ? demandee : null;
    ici = { vue: demandee.vue, id: "", onglet: "" };
    // Un visiteur garde l'adresse entière : elle part avec lui vers l'inscription. L'invitation attend sa réponse.
    if (!visiteur() && !codes.invitation && !codes.rdv && !root.titanAccountTransition?.active) history.replaceState(history.state, "", adresse(ici.vue));
  }
  function ouvrirArrivee() {
    if (!arrivee || etat !== "pret") return;
    const { quoi, code } = arrivee;
    arrivee = null;
    if (!codes.invitation && !codes.rdv) history.replaceState(history.state, "", adresse(ici.vue, ici.id));
    if (quoi === "ancre") return document.querySelector(`[data-ancre="${code}"]`)?.scrollIntoView({ block: "center" });
    (vueDe(ici.vue)?.ouvrir || vues[ici.vue]?.ouvrir)?.(quoi, code);
  }
  const garderPlace = () => { if (!document.querySelector("dialog[open]") && !history.state?.titanCouche) history.replaceState({ ...history.state, titanDefile: Math.round(root.scrollY), titanFil: Suite()?.place() || null }, ""); };
  function montrer(y = 0) {
    Suite()?.entrer();
    if (y && !ici.vue) Suite()?.revenir(history.state?.titanFil);
    dessiner();
    root.scrollTo(0, y);
    if (etat === "pret") { vueDe(ici.vue)?.lire?.(false); ouvrirArrivee(); }
  }
  /** Change de vue sans recharger la page : le Fil, les Défis et les Clubs partagent la même lecture. */
  function aller(vue, id = "", { remplacer = false } = {}) {
    if (vue === ici.vue && id === ici.id) return;
    UI.surLaPage(() => {
      if (!remplacer) garderPlace();
      history[remplacer ? "replaceState" : "pushState"](remplacer ? history.state : { titanVue: true }, "", adresse(vue, id));
      ici = lireAdresse();
      root.titanShellNav?.situer?.();
      montrer(0);
      if (vue in PARENTE) page.querySelector("header h1")?.focus({ preventScroll: true });
    });
  }
  /** Le retour d'une page fille : d'où l'on vient si c'est TITAN, sinon la vue où elle se range. */
  function revenir() {
    let deTitan = Boolean(history.state?.titanVue);
    if (!deTitan) try { deTitan = history.length > 1 && new URL(document.referrer).origin === location.origin; } catch { /* pas de page précédente */ }
    if (deTitan) UI.reculer(); else aller(PARENTE[ici.vue] || "", "", { remplacer: true });
  }

  /* ---------- Le dessin ---------- */
  const reperer = (a) => {
    if (a.id) return `#${CSS.escape(a.id)}`;
    const reperes = [...a.attributes].filter((x) => x.name.startsWith("data-")).map((x) => `[${x.name}="${CSS.escape(x.value)}"]`).join("");
    return reperes ? `${a.tagName.toLowerCase()}${reperes}` : "";
  };
  /** Remplace le contenu. Dans le Fil, ce qui n'a pas changé ne quitte pas la page : les images restent, et la bande des amis garde sa place. */
  function remplacer(el, html) {
    const neuf = document.createElement("template"), fil = (x) => [...x.children].find((e) => e.matches(".cm-fil"));
    neuf.innerHTML = html;
    if (fil(el) && fil(neuf.content)) return raccorder(el, neuf.content);
    for (const x of [neuf.content, fil(neuf.content)]) for (const e of x?.children || []) e.__dessin = e.outerHTML;
    el.replaceChildren(neuf.content);
  }
  /** Même suite d'éléments que « neuf », en gardant à leur place ceux dont le dessin est le même. */
  function raccorder(el, neuf) {
    const avant = new Map([...el.children].map((e) => [e.__dessin, e])), gardes = new Set();
    const voulus = [...neuf.childNodes].map((e) => {
      if (e.nodeType !== 1) return e;
      const dessin = e.outerHTML, fil = e.matches(".cm-fil"), meme = fil ? [...el.children].find((x) => x.matches(".cm-fil")) : avant.get(dessin);
      if (!meme || gardes.has(meme)) { e.__dessin = dessin; return e; }
      if (fil) { meme.toggleAttribute("aria-busy", false); for (const a of e.attributes) meme.setAttribute(a.name, a.value); raccorder(meme, e); }
      gardes.add(meme);
      return meme;
    });
    for (const e of [...el.childNodes]) if (!gardes.has(e)) e.remove();
    let suivant = el.firstChild;
    for (const e of voulus) if (e === suivant) suivant = suivant.nextSibling; else el.insertBefore(e, suivant);
  }
  /** Pose un nouveau dessin sans perdre le clavier, ni ce qui est écrit dans un champ. Le même dessin ne touche à rien. */
  function poser(el, html) {
    if (!el || el.__html === html) return;
    const actif = document.activeElement, dedans = actif && actif !== el && el.contains(actif) ? actif : null;
    const repere = dedans ? reperer(dedans) : "", geste = dedans?.dataset?.geste || "";
    const ecrits = [...el.querySelectorAll("input[id]:not([type=checkbox]):not([type=radio]), textarea[id]")].filter((c) => c.value !== c.defaultValue).map((c) => [c.id, c.value]);
    el.__html = html;
    remplacer(el, html);
    for (const [id, valeur] of ecrits) { const c = document.getElementById(id); if (c && el.contains(c)) c.value = valeur; }
    if (!dedans) return;
    const cible = (repere && el.querySelector(repere)) || (geste && el.querySelector(`[data-geste="${CSS.escape(geste)}"]`));
    if (cible) cible.focus({ preventScroll: true });
    else { if (!el.hasAttribute("tabindex")) el.tabIndex = -1; el.focus({ preventScroll: true }); }
  }
  /** Le début d'un message ou d'une annonce, coupé à un mot : la suite est dans sa page. */
  const debut = (texte, max = 48) => { const s = String(texte || "").replace(/\s+/g, " ").trim(); return s.length <= max ? s : `${s.slice(0, max).replace(/[\s,;:.!?—-]*\s\S*$/, "")}…`; };
  const prenom = (nom) => String(nom || "").trim().split(/\s+/)[0] || T("ami");
  /** Une personne : le portrait qu'elle a choisi, sinon sa montagne. Sans rien pour la reconnaître, son initiale. */
  const portrait = (p, classe = "") => (p && (p.id || root.TitanCime.choisi(p.avatar))
    ? `<img class="av${classe ? ` ${classe}` : ""}" src="${root.TitanCime.adresse(p.avatar, p.id)}" alt="" width="44" height="44" decoding="async">`
    : `<span class="av cm-lettre${classe ? ` ${classe}` : ""}" aria-hidden="true">${esc(String(p?.name || "?").trim().charAt(0).toUpperCase())}</span>`);
  const moiMeme = () => ({ id: compte(), name: T("toi"), avatar: root.titanShell?.user?.()?.avatar || "scout" });
  const connue = (id) => (id && id === compte() ? moiMeme() : id ? (donnees?.friends || []).find((f) => f.id === id) || null : null);
  const demandes = () => (donnees?.requests_in || []).length;
  const aRepondre = () => Boolean(codes.invitation && invitation && invitation.valid && !invitation.own && !invitation.friends && !invitation.faite);

  function entete() {
    const h = page.querySelector("header"), fille = etat === "pret" && ici.vue in PARENTE, titre = (fille && vueDe(ici.vue)?.titre?.(ici)) || T("titre");
    const h1 = h.querySelector("h1"), outils = h.querySelector("[data-outils]"), nav = h.querySelector("nav");
    h.classList.toggle("fille", fille);
    page.dataset.vue = fille ? ici.vue : "";
    document.body.toggleAttribute("data-fille", fille);
    // Sur un ordinateur, la colonne ouvre « Fil », « Défis » ou « Clubs » : la page porte le même mot.
    const dit = titre === T("titre") && etat === "pret" && root.matchMedia("(min-width: 1100px)").matches && ["fil", "defis", "clubs"].includes(ici.vue) ? T(`vues.${ici.vue}`) : titre;
    if (h1.textContent !== dit) h1.textContent = dit;
    h1.tabIndex = -1;
    document.title = `${titre === T("titre") ? (ici.vue === "defis" || ici.vue === "clubs" ? `${T(`vues.${ici.vue}`)}, ${titre}` : titre) : `${titre}, ${T("titre")}`} — TITAN`;
    // Le retour déjà là reste le même bouton : une lecture qui arrive ne lui prend pas le focus.
    const retour = h.querySelector("[data-geste=revenir]"), vers = fille ? adresse(PARENTE[ici.vue]) : "";
    if (retour && retour.getAttribute("href") !== vers) retour.remove();
    if (fille && !retour?.isConnected) h.insertAdjacentHTML("afterbegin", UI.boutonIcone({ icone: "chevronLeft", nom: UI.texte("commun.retour"), href: vers, attrs: { "data-geste": "revenir" } }));
    nav.hidden = fille || etat === "visiteur";
    for (const a of nav.querySelectorAll("a")) if (a.getAttribute("href") === adresse(ici.vue)) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    const n = demandes() + (aRepondre() ? 1 : 0);
    poser(outils, etat !== "pret" ? "" : fille ? vueDe(ici.vue)?.outils?.(ici) || ""
      : UI.boutonIcone({ icone: "userPlus", nom: n ? T("amisAttente", { n }) : T("amis"), href: adresse("amis"), point: n > 0, attrs: { "data-amis": true } }));
  }
  const suiteInscription = () => (codes.ami || codes.equipe || codes.invitation || codes.rdv ? `&next=${encodeURIComponent(location.pathname + location.search)}` : "&next=%2Fsocial");
  function corps() {
    if (etat === "chargement") return UI.ouverture(zone, { nombre: 4 });
    if (etat === "session") return `<p class="t-texte" role="status">${ecrire(T("etats.session"))}</p>`;
    if (etat === "visiteur") {
      const invite = codes.ami || codes.equipe || codes.invitation;
      return `<section class="cm-accueil"><h2 class="t-section">${ecrire(T("visiteur.titre"))}</h2><p class="t-texte">${ecrire(T(invite ? "visiteur.invite" : "visiteur.phrase"))}</p>${invite ? "" : exempleHtml()}${UI.bouton({ libelle: T("visiteur.bouton"), href: `/login?mode=signup${suiteInscription()}`, attrs: { "data-inscription": true } })}</section>`;
    }
    if (etat === "erreur" || etat === "horsLigne") {
      const phrase = etat === "horsLigne" ? T("etats.horsLigne") : bientot ? T("etats.bientot") : T("etats.erreur");
      const suite = etat === "erreur" ? `<div class="cm-secours">${UI.bouton({ libelle: T("etats.aide"), genre: "texte", petit: true, href: "/service#help-communaute" })}${!bientot && courant(demande) && document.body.dataset.supportEnabled === "true" ? UI.bouton({ libelle: T("etats.rapport"), genre: "texte", petit: true, attrs: { "data-support-report": true } }) : ""}</div>` : "";
      return `<div role="status">${UI.vide({ phrase, bouton: { libelle: UI.texte("commun.reessayer"), genre: "second", attrs: { "data-geste": "reessayer" } } })}</div>${suite}`;
    }
    // La page du cairn, demandée par un lien alors que son drapeau est fermé ou que ses fichiers arrivent encore.
    if (ici.vue === "cairn" && !vueDe("cairn")) return commune.vol && !commune.rate && commune.cairn && !root.TitanCairnVue ? UI.squelette({ nombre: 4 }) : UI.vide({ phrase: T("etats.pasEncore"), bouton: { libelle: T("vues.defis"), genre: "second", href: adresse("defis") } });
    return vueDe(ici.vue)?.html?.(ici, { vide: filVide, sansAmi, semaine: C().semaine?.html() || "" }) ?? "";
  }
  function dessiner() {
    if (!zone) return;
    // Pendant un envoi, ou tant que le doigt ou la touche est enfoncé, rien ne bouge : le dessin attend.
    if (etat === "pret" && (occupe() || appui)) { aRedessiner = true; return; }
    zone.dataset.etat = etat;
    entete();
    poser(zone, corps());
    Suite()?.dessine(zone);
    const avecCote = grand.matches && etat === "pret" && !vueDe(ici.vue)?.seule;
    cote.hidden = !avecCote;
    poser(cote, avecCote ? Object.keys(vues).map((nom) => (nom === ici.vue ? "" : vueDe(nom).cote?.(ici) || "")).join("") : "");
    zone.setAttribute("aria-busy", String(etat === "chargement"));
    redessinerFeuilles(true);
    root.dispatchEvent(new CustomEvent("titan:community-updated"));
  }
  /** Une lecture arrivée pendant un appui remplacerait le bouton entre l'appui et le clic : le geste serait perdu. */
  function appuyer() { appui = true; }
  function relacher() {
    if (!appui) return;
    appui = false;
    root.setTimeout(() => { if (aRedessiner && !appui && !occupe()) { aRedessiner = false; dessiner(); } }, 0);
  }
  const quandDonnees = () => { if (etat === "pret") dessiner(); };

  /* ---------- Le Fil : ce que les amis ont choisi de partager, le plus récent d'abord ---------- */
  function quand(iso) {
    const jour = F().relativeDay(iso), recent = F().daysSince(iso) !== null && F().daysSince(iso) < 7;
    const texte = jour.charAt(0).toUpperCase() + jour.slice(1);
    return recent ? `${texte}, ${F().time(iso).replace(/^0/, "")}` : texte;
  }
  function partageHtml(m) {
    const auteur = m.mine ? moiMeme() : m.author || {}, nom = m.mine ? T("toi") : auteur.name || T("personne"), n = Number(m.cheers) || 0;
    const qui = `${portrait(auteur)}<span class="c"><span class="t-ligne">${ecrire(nom)}</span><time class="t-secondaire" datetime="${esc(m.created_at)}">${ecrire(quand(m.created_at))}</time></span>`;
    const ouvre = m.mine ? { geste: "mon-partage", id: m.id, dit: T("fil.sien") } : connue(auteur.id) ? { geste: "personne", id: auteur.id, dit: "" } : null;
    const tete = ouvre ? `<button type="button" class="cm-qui" data-geste="${ouvre.geste}" data-id="${esc(ouvre.id)}" aria-haspopup="dialog">${qui}</button>` : `<div class="cm-qui">${qui}</div>`;
    const P = root.TitanPublication;
    const bravo = m.mine ? (n ? `<p class="cm-recus" data-recus>${UI.icone("bravo")}${ecrire(T("fil.recus", { n }))}</p>` : "")
      : `<button type="button" class="cm-bravo" data-geste="bravo" data-id="${esc(m.id)}" aria-pressed="${m.cheered === true}">${UI.icone("bravo")}${bravoTexte(n, m.title)}</button>`;
    return `<article class="cm-partage" data-partage="${esc(m.id)}" aria-labelledby="partage-${esc(m.id)}"><div class="cm-tete">${tete}${P.signe(m)}${m.mine ? "" : signalerBouton("partage", m.id, nom)}</div>${P.partage(m, { id: `partage-${m.id}`, large: large.matches, geste: bravo })}</article>`;
  }
  /** « … » à côté d'un contenu, ou une rangée dans une feuille : la même feuille « Signaler » s'ouvre (communaute-amis.js). */
  const signalables = {};
  const signalerAttrs = (dans, id) => ({ "data-geste": "signaler", "data-dans": dans, "data-id": id, "aria-haspopup": "dialog" });
  const signalerBouton = (dans, id, nom) => UI.boutonIcone({ icone: "more", nom: T("signalement.autour", { nom }), attrs: signalerAttrs(dans, id) });
  const signalerRangee = (dans, id, titre = T("signalement.titre")) => (signalables[dans](id).some((c) => c.id) ? `<div class="cm-liste">${UI.rangee({ titre, action: true, attrs: signalerAttrs(dans, id) })}</div>` : "");
  signalables.partage = (id) => (donnees?.moments || []).filter((m) => m.id === id && !m.mine).flatMap((m) => [{ type: "moment", id }, { type: "profile", id: m.author?.id, nom: m.author?.name }]);
  const bravoTexte = (n, titre) => `<span>${ecrire(n ? T("fil.bravos", { n: F().number(n) }) : T("fil.bravo"))}</span><span class="hors-ecran">, ${esc(titre)}</span>`;
  function filHtml() {
    const liste = donnees.moments || [], semaine = C().semaine?.html() || "";
    // Au téléphone, la semaine des amis prend la place d'un partage.
    const montres = grand.matches ? 5 : 3 - (semaine ? 1 : 0);
    if (!liste.length && !(donnees.friends || []).length) return sansAmi();
    if (!liste.length) return `${semaine}${filVide()}`;
    return `${semaine}${Suite().html({ liste, suite: null, premiers: montres, article: partageHtml, provisoire: commune.enRoute() })}`;
  }
  /** Personne n'a rien partagé. Sous la semaine des amis, la phrase suffit : l'écran n'est pas vide. */
  const filVide = () => UI.vide({ phrase: T(C().semaine?.la() ? "semaineAmis.vide" : C().semaine?.aVenir() ? "semaineAmis.aVenir" : "fil.vide"), bouton: { libelle: T("fil.partagerSeance"), genre: "second", href: "/journal" }, formes: `${C().semaine?.montrerHtml() || ""}${C().semaine?.la() ? "" : filAVenir()}` });
  /** La place des partages à venir : le mien, celui d'un ami, puis une ligne libre. Des montagnes grises : personne n'est en train de charger. */
  function filAVenir() {
    const place = (qui, nom, titre) => `<div class="cm-partage"><div class="cm-tete">${qui}<span class="c">${UI.trace(nom)}${UI.trace(nom * 0.7)}</span></div>${titre ? UI.trace(titre, "h") : ""}</div>`;
    return `<div class="a-venir cm-a-venir" inert aria-hidden="true">${place(portrait({ id: compte() }, "gris"), 24, 62)}${place(portrait({ id: "ami-8" }, "gris"), 38, 48)}${place('<span class="av libre"></span>', 30, 0)}</div>`;
  }
  /** Ce qu'un partage donne à voir, avant le premier ami. La personne est inventée, et le mot le dit sur l'image ; rien ne s'y touche. */
  function exempleHtml() {
    const m = { id: "exemple", kind: "session", sport: "running", title: T("fil.exemple.titre"), detail: "8,2 km, 45 min, 5:29 /km" };
    const qui = `<div class="cm-qui">${portrait({ id: "ami-8" })}<span class="c"><span class="t-ligne">${ecrire(T("fil.exemple.nom"))}</span><span class="t-secondaire">${ecrire(T("fil.exemple.quand"))}</span></span></div>`;
    return `<div class="bloc cm-exemple" inert data-exemple-partage><p class="t-etiquette">${ecrire(T("fil.exemple.mot"))}</p><div class="cm-partage"><div class="cm-tete">${qui}${root.TitanPublication.signe(m)}</div>${root.TitanPublication.partage(m, { id: "partage-exemple", geste: `<span class="cm-bravo">${UI.icone("bravo")}${ecrire(T("fil.bravos", { n: 3 }))}</span>` })}</div></div>`;
  }
  /** suite : ce que la Cordée commune ajoute sous l'invitation. */
  function sansAmi(suite = "") {
    const ouvert = vueDe("").html === filHtml ? vues.defis?.ouvertATous?.() || "" : "";
    return `<section class="cm-accueil"><h2 class="t-section">${ecrire(T("fil.titre"))}</h2><p class="t-texte">${ecrire(T("fil.phrase"))}</p>${exempleHtml()}${UI.bouton({ libelle: T("amiPage.inviterQuelquun"), attrs: { "data-geste": "inviter", "aria-haspopup": "dialog" } })}</section>${suite}${ouvert}`;
  }
  vues[""] = { html: filHtml, lire: (force) => C().semaine?.lire(force), oublier: () => C().semaine?.oublier() };

  gestes["fil-suite"] = () => Suite().toucher();
  gestes.reessayer = () => charger();
  gestes.relire = (b) => relectures[b.dataset.quoi]?.();
  gestes.revenir = () => revenir();
  gestes.bravo = async (b) => {
    const { ok, valeur } = await faire(b, (j) => rpc("titan_moment_cheer", { p_id: b.dataset.id }, j), { relire: false, muet: true });
    if (!ok) return;
    const m = (donnees.moments || []).find((x) => x.id === b.dataset.id);
    if (m) { m.cheered = valeur?.cheered === true; m.cheers = Number(valeur?.count) || 0; }
    dessiner();
  };
  /** Son propre partage, pour les deux formes du Fil : ce qu'il montre, son tracé qui se retire d'un toucher s'il en montre un (F41), et l'effacer.
      trouver : le partage tel qu'il est maintenant, ou rien. supprimer : le geste qui l'efface. */
  function feuilleSien(id, trouver, supprimer) {
    if (!trouver()) return;
    feuille({ titre: T("fil.sien"), html: () => {
      const x = trouver();
      return x ? `<div><p class="t-ligne">${ecrire(x.title)}</p>${x.detail ? `<p class="t-secondaire">${ecrire(x.detail)}</p>` : ""}</div>${root.TitanTracesAmis?.connu(id) ? UI.bouton({ libelle: T("fil.retirerTrace"), genre: "second", attrs: { "data-geste": "retirer-trace", "data-id": id } }) : ""}` : null;
    }, pied: () => UI.bouton({ libelle: T("fil.supprimer"), genre: "danger", attrs: { "data-geste": supprimer, "data-id": id } }) });
  }
  gestes["retirer-trace"] = async (b) => {
    origine(b);
    const { ok } = await faire(b, () => root.TitanTracesAmis.retirer(b.dataset.id), { dit: T("fil.traceRetire"), relire: false });
    if (ok) { fermer(b); dessiner(); }
  };
  gestes["mon-partage"] = (b) => feuilleSien(b.dataset.id, () => (donnees?.moments || []).find((x) => x.id === b.dataset.id), "supprimer-partage");
  gestes["supprimer-partage"] = (b) => {
    const m = (donnees?.moments || []).find((x) => x.id === b.dataset.id);
    if (m) confirmer({ titre: T("fil.supprimerTitre", { titre: m.title }), phrase: T("fil.supprimerPhrase"), oui: T("fil.supprimerOui") }, (j) => rpc("titan_moment_delete", { p_id: m.id }, j), { dit: T("fil.supprime") });
  };

  /* ---------- Les écouteurs ---------- */
  /** Un geste d'un compte qui n'est plus là ne fait rien. Si personne ne lit pour le nouveau, on lit. */
  function autreCompte() {
    if (demande && courant(demande)) return;
    vider("session");
    void charger();
  }
  function cliquer(e) {
    if (e.defaultPrevented || e.button) return;
    const cible = e.target instanceof Element ? e.target : null;
    const b = cible?.closest("[data-geste], [data-support-report]");
    if (b && (page.contains(b) || b.closest("dialog"))) {
      if (b.tagName === "A") { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); }
      if (b.hasAttribute("data-support-report")) { if (etat === "erreur" && !bientot && courant(demande)) root.TitanSupportReports?.open(rapport, demande, b); return; }
      if (["reessayer", "revenir"].includes(b.dataset.geste)) return gestes[b.dataset.geste](b);
      if (!courant(job)) return autreCompte();
      if (!occupe()) gestes[b.dataset.geste]?.(origine(b), e);
      return;
    }
    // Un lien vers une autre vue de la Communauté ne recharge pas la page.
    const a = cible?.closest("a[href]");
    if (!a || !(page.contains(a) || a.closest(".coq-groupes")) || a.target || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const vers = new URL(a.href, location.href);
    if (vers.origin !== location.origin || vers.pathname !== "/social" || vers.hash) return;
    const q = vers.searchParams, vue = q.get("vue") || "";
    if ([...q.keys()].some((k) => k !== "vue" && k !== "id") || !(SEGMENTS.includes(vue) || vue in PARENTE)) return;
    e.preventDefault();
    aller(vue, q.get("id") || "");
  }
  function envoyer(e) {
    const f = e.target;
    if (!(f instanceof HTMLFormElement) || !f.dataset.forme || !(page.contains(f) || f.closest("dialog"))) return;
    e.preventDefault();
    if (!courant(job)) return autreCompte();
    if (!occupe()) formes[f.dataset.forme]?.(origine(f), (nom) => String(f.elements.namedItem(nom)?.value || "").trim());
  }

  const enAttente = () => (root.state?.history || []).filter((l) => l?.syncStatus && l.syncStatus !== "confirmed").length;
  let commence = false;
  function commencer() {
    zone = document.getElementById("communaute");
    if (!zone || !root.state?.user) return;
    if (commence) { if (!courant(demande) && !root.titanAccountTransition?.active) charger(); return; }
    commence = true;
    page = document.getElementById("contenu");
    cote = document.getElementById("cm-cote");
    ici = lireAdresse();
    const retour = root.performance?.getEntriesByType?.("navigation")[0]?.type;
    if (retour === "back_forward" || retour === "reload") { place = Number(history.state?.titanDefile) || 0; Suite()?.revenir(history.state?.titanFil); }
    if (parti()) return;
    arriver();
    SP()?.ensure?.();
    document.addEventListener("click", cliquer);
    document.addEventListener("submit", envoyer);
    document.addEventListener("pointerdown", appuyer, true);
    ["pointerup", "pointercancel"].forEach((nom) => document.addEventListener(nom, relacher, true));
    document.addEventListener("keydown", (e) => { if (e.key === " ") appuyer(); }, true); // Entrée agit tout de suite, Espace au relâchement.
    document.addEventListener("keyup", relacher, true);
    root.addEventListener("blur", relacher);
    root.addEventListener("popstate", () => {
      const vers = lireAdresse();
      if (vers.vue === ici.vue && vers.id === ici.id) return;
      ici = vers;
      root.titanShellNav?.situer?.();
      montrer(Number(history.state?.titanDefile) || 0);
      const y = Number(history.state?.titanDefile) || 0;
      root.requestAnimationFrame(() => { if (Math.abs(root.scrollY - y) > 1) root.scrollTo(0, y); });
    });
    root.addEventListener("hashchange", () => { if (parti() || !(location.hash.slice(1) in ANCRES)) return; arriver(); montrer(0); });
    let arret = 0;
    root.addEventListener("scroll", () => { clearTimeout(arret); arret = root.setTimeout(garderPlace, 250); }, { passive: true });
    root.addEventListener("pagehide", garderPlace);
    for (const m of [grand, large]) m.addEventListener("change", quandDonnees);
    ["titan:flags-updated"].forEach((nom) => root.addEventListener(nom, () => { if (etat === "pret") { void commune.charger(); Object.values(vues).forEach((v) => v.veiller?.()); vueDe(ici.vue)?.lire?.(false); dessiner(); } }));
    // Une séance qui attendait et que le serveur vient de confirmer change le duo, la cordée et les défis : on relit. Le journal qui
    // arrive au chargement n'apprend rien au serveur : aucune lecture de plus.
    let attendaient = enAttente();
    root.addEventListener("titan:history-updated", () => {
      const n = enAttente(), parties = n < attendaient;
      attendaient = n;
      if (etat !== "pret" || !parties) return quandDonnees();
      Object.values(vues).forEach((v) => v.veiller?.(true));
      vueDe(ici.vue)?.lire?.(true);
      quandDonnees();
    });
    root.addEventListener("titan:adventure-updated", quandDonnees); // son propre portrait arrive avec l'aventure
    root.addEventListener("online", charger);
    root.addEventListener("offline", () => { if (etat !== "pret") vider("horsLigne"); });
    root.addEventListener("titan:account-changing", () => vider("session"));
    root.addEventListener("titan:account-changed", () => { arriver(); charger(); });
    ["focus", "pageshow"].forEach((nom) => root.addEventListener(nom, () => { if (!courant(demande) && !visiteur() && !root.titanAccountTransition?.active) charger(); }));
    dessiner();
    charger();
  }
  /** Ce qui attend une réponse, pour la cloche : la même règle de compte que partout (shell-nav.js, pendingCount). null : pas encore lu. */
  root.TitanCommunityPending = () => {
    if (etat !== "pret" || !courant(job) || typeof root.titanShellNav?.pendingCount !== "function") return null;
    const k = root.TitanCordeeView?.state?.();
    return root.titanShellNav.pendingCount({ requestsIn: demandes(), invitation: aRepondre(), challenges: donnees.challenges || [], cordees: k?.on ? k.cordees : [], buddy: root.TitanBuddy?.state?.() || null }) + (root.TitanCommune?.attend?.() || 0);
  };
  root.TitanCommunaute = {
    T, messages: MESSAGES, redessinerFeuilles, vues, gestes, formes, relectures, rpc, lecture, enPanne, drapeau, contexte, faire, fermer, confirmer, feuille, REFUS, dire, aller, dessiner, signalables, signalerBouton, signalerRangee, feuilleSien, portrait, prenom, debut, connue, moiMeme, poser, courant, absente, charger, arriver, compte,
    donnees: () => donnees, job: () => job, ici: () => ici, grand, etat: () => etat, occupe,
    invitation: (v) => { if (v !== undefined) { invitation = v; if (v?.faite) { codes = { ...codes, invitation: "" }; history.replaceState(history.state, "", adresse(ici.vue)); } } return codes.invitation || invitation?.faite ? invitation : null; },
    jeton: () => codes.invitation,
  };
  root.addEventListener("titan:history-updated", () => root.setTimeout(commencer, 0));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => root.setTimeout(commencer, 0));
  else root.setTimeout(commencer, 0);
})(window);
