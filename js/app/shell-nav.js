/* TITAN · La navigation, dessinée avant la page (HUMAN DESIGN III, lot L1).
   Ce petit fichier est le premier script d'une page de l'application (après icons.js). Il dessine aussitôt la colonne (ordinateur),
   le rail (tablette), la cloche et le portrait, et la barre du bas (téléphone), avec ce que cet appareil retient du compte : la
   navigation est là dès la première image. shell.js rappelle ensuite `mount` avec le vrai compte ; un dessin identique ne touche à rien.
   Cinq entrées, dans le même ordre partout. « Planning » ne s'ajoute que dans la colonne d'un ordinateur. Aucun menu.
   Rien ici ne parle au serveur et rien ne décide quoi que ce soit. Les styles sont dans css/titan/coquille.css. */
(function () {
  "use strict";
  const icon = (n, c) => (window.titanIcon ? window.titanIcon(n, c) : "");
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const ENTREES = [
    { id: "accueil", label: "Accueil", href: "/aujourdhui", icon: "home" },
    { id: "progres", label: "Progrès", href: "/journal", icon: "chart" },
    { id: "seance", label: "Séance", href: "/training", icon: "plus" },
    { id: "aventure", label: "Aventure", href: "/adventure", icon: "compass" },
    { id: "communaute", label: "Communauté", href: "/social", icon: "group" },
  ];
  const [ACCUEIL, PROGRES, SEANCE, AVENTURE, COMMUNAUTE] = ENTREES;
  const PLANNING = { id: "planning", label: "Planning", href: "/prevoir", icon: "calendar" };
  const COACH = { id: "coach", label: "Espace coach", href: "/coaching?vue=coach", icon: "shield" };
  const REGLAGES = { id: "reglages", label: "Réglages", href: "/reglages", icon: "settings" };
  /* L'espace d'une page (data-territory) et l'entrée où elle se range. data-entree précise les pages qui n'ont pas la leur. */
  const RANGEMENT = { qg: "accueil", progres: "progres", journal: "progres", seance: "seance", aventure: "aventure", communaute: "communaute" };

  /* « scout » est la valeur du serveur pour qui n'a rien choisi : ce compte porte sa montagne (js/core/cime.js). */
  const AVATARS = ["scout", "ranger", "keeper", "artisan", "navigator", "sentinel"];
  const KEY = "titan_shell_nav_v1", KEY_COACH = "titan_coach_v1:", KEY_AVIS = "titan_avis_v1:";
  const GUEST = { id: null, guest: true, name: "Découverte", avatar: "scout", frame: null };

  const path = () => (window.location?.pathname || "").replace(/\.html$/, "").replace(/\/$/, "");
  const vueCoach = () => path() === "/coaching" && new URLSearchParams(window.location?.search || "").get("vue") === "coach";
  /** Le Camp de base s'ouvre à l'adresse de la séance en direct, mais il appartient à l'Aventure. */
  const vueCamp = () => path() === "/seance-live" && new URLSearchParams(window.location?.search || "").get("vue") === "camp";
  const territory = () => (vueCamp() ? "aventure" : document.body?.dataset.territory || "");
  /** L'entrée de la page ouverte : « planning » n'existe que dans la colonne ; ailleurs, Planning se range dans Accueil. */
  const ici = () => (vueCoach() ? "coach" : document.body?.dataset.entree || RANGEMENT[territory()] || "");
  const marque = (t, id = ici()) => (t.id !== id ? "" : ` aria-current="${t.id === "coach" || path() === t.href ? "page" : "true"}"`);

  const lire = (cle) => { try { return localStorage.getItem(cle); } catch { return null; } };
  const ecrire = (cle, valeur) => { try { if (valeur === null) localStorage.removeItem(cle); else localStorage.setItem(cle, valeur); } catch { /* mémoire fermée : la page suivante repart sans */ } };

  /* Ce que l'appareil retient du compte, lu strictement : une mémoire abîmée ne peut que redonner le visiteur. */
  function remembered() {
    try {
      const v = JSON.parse(lire(KEY) || "null");
      if (!v || typeof v !== "object" || v.guest) return GUEST;
      const name = typeof v.name === "string" ? v.name.slice(0, 60) : "";
      if (!name) return GUEST;
      return {
        id: typeof v.id === "string" ? v.id.slice(0, 64) : null,
        guest: false,
        name,
        avatar: AVATARS.includes(v.avatar) ? v.avatar : "scout",
        frame: typeof v.frame === "string" && /^[a-z]+-[a-z]+$/.test(v.frame) ? v.frame : null,
      };
    } catch {
      return GUEST;
    }
  }
  function remember(u) {
    ecrire(KEY, !u || u.guest ? null : JSON.stringify({ id: u.id, guest: false, name: u.name, avatar: u.avatar, frame: u.frame || null }));
  }

  /* « Espace coach » n'est proposé qu'à une personne qui accompagne des sportifs : la page Coaching l'apprend du serveur et le dit ici. */
  const estCoach = (u) => Boolean(u && !u.guest && u.id && lire(KEY_COACH + u.id) === "1");
  function coach(id, oui) {
    if (!id) return;
    ecrire(KEY_COACH + id, oui ? "1" : null);
    remount();
  }

  /* ---------- La cloche ----------
     Le nombre de choses qui attendent une réponse. La Communauté le connaît en entier quand elle est ouverte ; ailleurs, on garde
     ce que ce compte y a vu, corrigé par la Cordée et le Duo quand la page les a chargés. La cloche ne déclenche aucune lecture. */
  function pendingCount(parts) {
    const p = parts || {};
    const n = (v) => (Number.isInteger(v) && v > 0 ? v : 0);
    const list = (v) => (Array.isArray(v) ? v : []);
    return n(p.requestsIn) + (p.invitation ? 1 : 0)
      + list(p.challenges).filter((c) => c && c.my_status === "invited" && c.status !== "ended").length
      + list(p.cordees).filter((c) => c && c.status === "active" && c.myStatus === "invited").length
      + (p.buddy && p.buddy.status === "pending" && p.buddy.role === "invitee" ? 1 : 0);
  }
  function memoireAvis(id) {
    let v = null;
    try { v = JSON.parse(lire(KEY_AVIS + id) || "null"); } catch { /* mémoire abîmée : rien n'attend */ }
    const n = (x) => (Number.isInteger(x) && x > 0 ? Math.min(x, 99) : 0);
    return { communaute: n(v?.communaute), coach: n(v?.coach), messages: n(v?.messages) };
  }
  /** @param id le compte qui a lu : pendant un changement de compte, le dernier dessiné peut être un autre. */
  function avis(id, nouveau) {
    if (!id) return;
    garderAvis(id, { ...memoireAvis(id), ...nouveau });
    remount();
  }
  /** Une conversation du coaching vient d'être lue, sur une page qui ne connaît pas les autres : une de moins, sans rien redemander. */
  function conversationLue(id) {
    const { messages } = memoireAvis(id);
    if (messages) avis(id, { messages: messages - 1 });
  }
  /** La lecture de l'Accueil ne voit ni les cordées ni le duo : elle peut ajouter à ce qui attend, jamais l'effacer. */
  function auMoins(id, n) {
    if (!id || !(Number.isInteger(n) && n > memoireAvis(id).communaute)) return;
    avis(id, { communaute: n });
  }
  function garderAvis(id, v) {
    const garde = {};
    for (const k of ["communaute", "coach", "messages"]) if (v[k] > 0) garde[k] = v[k];
    ecrire(KEY_AVIS + id, Object.keys(garde).length ? JSON.stringify(garde) : null);
  }
  let vuIci = 0; // ce que la Cordée et le Duo montraient au dernier dessin de cette page
  function enAttente(u) {
    if (!u || u.guest || !u.id) return 0;
    // Le coaching : ce qui attend une réponse, et les conversations non lues. L'Accueil relit celles-ci, à zéro comme à trois.
    const m = memoireAvis(u.id), duCoaching = m.coach + m.messages;
    try {
      const tout = window.TitanCommunityPending ? window.TitanCommunityPending() : null;
      if (Number.isInteger(tout) && tout >= 0) {
        if (tout !== m.communaute) garderAvis(u.id, { ...m, communaute: tout });
        return tout + duCoaching;
      }
      const k = window.TitanCordeeView?.state?.();
      const partie = pendingCount({ cordees: k && k.on ? k.cordees : [], buddy: window.TitanBuddy?.state?.() || null });
      // Une réponse donnée ici : la mémoire suit, sans attendre la prochaine visite de la Communauté.
      if (partie < vuIci && m.communaute) { m.communaute = Math.max(0, m.communaute - (vuIci - partie)); garderAvis(u.id, m); }
      vuIci = partie;
      return Math.max(m.communaute, partie) + duCoaching;
    } catch {
      return m.communaute + duCoaching;
    }
  }

  function avatarImg(u) {
    return `<span class="asc-avatar"${u.frame ? ` data-frame="${esc(u.frame)}"` : ""}><img src="${window.TitanCime.adresse(u.avatar, u.guest ? null : u.id)}" alt="" width="64" height="64" decoding="async"></span>`;
  }

  // Un dessin identique ne touche à rien : aucun élément remplacé, aucun focus ni survol perdu.
  function put(el, html) {
    if (el.__shellHtml === html) return;
    el.__shellHtml = html;
    el.innerHTML = html;
  }
  function zone(selecteur, balise, nom, placer) {
    let el = document.querySelector("." + selecteur);
    if (el) return el;
    el = document.createElement(balise);
    el.className = selecteur;
    if (nom) el.setAttribute("aria-label", nom);
    placer(el);
    return el;
  }

  const lien = (t, classe, marqueur) => `<a class="asc-rail-link${classe ? " " + classe : ""}" href="${t.href}"${marqueur ?? marque(t)}>${icon(t.icon)}<span>${t.label}</span></a>`;
  /* Sur Planning, la colonne montre Planning ; le rail d'une tablette, qui ne l'a pas, montre Accueil. */
  const accueil = () => (ici() === "planning" ? lien(ACCUEIL, "coq-large") + lien(ACCUEIL, "coq-etroit coq-parent", ' aria-current="true"') : lien(ACCUEIL));

  /** @type {any} le compte du dernier dessin */
  let last = null;
  /** Dessine, ou met à jour, la colonne, la barre du haut et la barre du bas pour le compte `u`. */
  function mount(u) {
    const root = document.body;
    if (!root || !root.classList.contains("asc") || root.dataset.shell === "none") return;
    if (last && last.id !== u.id) vuIci = 0;
    last = u;

    put(zone("asc-rail", "nav", "Navigation principale", (el) => root.prepend(el)), `
      <a class="asc-brand" href="/aujourdhui" aria-label="TITAN, Accueil">${window.titanMark ? window.titanMark() : ""}<span>TITAN</span></a>
      <a class="coq-nouvelle coq-large" href="/training" aria-keyshortcuts="N"${path() === SEANCE.href ? ' aria-current="page"' : ""}>${icon("plus")}<span>Nouvelle séance</span></a>
      <div class="asc-rail-nav">
        ${accueil()}${lien(PLANNING, "coq-large")}${lien(PROGRES)}${lien(SEANCE, "coq-etroit coq-seance")}${lien(AVENTURE)}${lien(COMMUNAUTE)}
      </div>
      <div class="asc-rail-sub">
        ${estCoach(u) ? lien(COACH, "coq-large") : ""}${lien(REGLAGES, "coq-large")}
        <a class="asc-rail-foot" href="/profile" aria-label="Profil : ${esc(u.name)}"${path() === "/profile" ? ' aria-current="page"' : ""}>${avatarImg(u)}<span class="coq-nom">${esc(u.name)}</span></a>
      </div>`);

    const n = enAttente(u);
    put(zone("asc-topbar", "div", "", (el) => root.prepend(el)), `
      <a class="coq-outil coq-cloche" href="/notifications" aria-label="Notifications${n ? `, ${n} en attente` : ""}"${path() === "/notifications" ? ' aria-current="page"' : ""}>${icon("bell")}${n ? '<span class="pt"></span>' : ""}</a>
      ${path() === "/profile"
        ? `<a class="coq-outil coq-roue" href="/reglages" aria-label="Réglages">${icon("settings")}</a>`
        : `<a class="coq-outil coq-portrait" href="/profile" aria-label="Profil">${avatarImg(u)}</a>`}`);

    const page = ici() === "planning" ? "accueil" : ici();
    put(zone("asc-tabbar", "nav", "Navigation principale", (el) => root.append(el)), ENTREES.map((t) =>
      `<a class="asc-tab${t === SEANCE ? " asc-tab-record" : ""}" href="${t.href}"${marque(t, page)}>${icon(t.icon)}<span>${t.label}</span></a>`).join(""));
  }

  /* Un nouveau dessin garde le clavier où il était : si le lien qui a le focus est remplacé, la même destination le reprend. */
  function garderFocus() {
    const active = document.activeElement;
    const region = active?.closest?.(".asc-rail, .asc-topbar, .asc-tabbar");
    if (!region || !active.matches("a[href]")) return () => {};
    const href = active.getAttribute("href");
    const pareils = () => [...region.querySelectorAll("a[href]")].filter((el) => el.getAttribute("href") === href);
    const rang = pareils().indexOf(active);
    return () => {
      if (active.isConnected || document.activeElement !== document.body || document.querySelector("dialog[open]")) return;
      pareils()[rang]?.focus({ preventScroll: true });
    };
  }
  function remount() {
    if (!last) return;
    const rendre = garderFocus();
    mount(last);
    rendre();
  }

  // « Animations réduites » s'applique dès la première image, passage d'une page à l'autre compris (shell.js le tient à jour).
  if (lire("titan_motion_v1") === "reduced") document.documentElement.setAttribute("data-motion", "reduced");

  window.titanShellNav = { ENTREES, AVATARS, territory, mount, remember, remembered, put, garderFocus, coach, estCoach, avis, conversationLue, auMoins, pendingCount };
  window.addEventListener("titan:account-changing", () => ecrire(KEY, null));
  ["titan:community-updated", "titan:cordee-updated", "titan:buddy-updated"].forEach((name) => window.addEventListener(name, remount));
  /** Le personnage (F23) : son écran, demandé une fois et seulement drapeau ouvert ; null s'il est fermé ou hors ligne sans copie : la page reste comme avant.
      Ici et non dans shell.js, que la construction du site doit servir tel quel. */
  let personnage = null;
  const poserTete = (nom, valeurs) => new Promise((ok, non) => { const el = Object.assign(document.createElement(nom), valeurs); el.onload = ok; el.onerror = non; document.head.append(el); });
  const PERSONNAGE = ["/js/core/personnage.js?v=1", "/js/core/personnage-calques.js?v=1", "/js/textes/personnage.js?v=1", "/js/app/personnage.js?v=1"];
  window.titanPersonnage = () => {
    if (!window.titanFlags.enabled("screens.personnage", false)) return Promise.resolve(null);
    return (personnage ||= Promise.all([poserTete("link", { rel: "stylesheet", href: "/css/titan/personnage.css?v=1" }), ...PERSONNAGE.map((src) => poserTete("script", { src, async: false }))])
      .then(() => window.TitanPersonnageVue, () => { personnage = null; return null; }));
  };
  /** Le hameau (F24) : son écran, demandé une fois et seulement drapeau ouvert ; null s'il est fermé ou hors ligne sans copie : la page reste comme avant.
      Ici et non dans shell.js, que la construction du site doit servir tel quel. */
  let hameau = null;
  window.titanHameau = () => {
    if (!window.titanFlags.enabled("screens.hameau", false)) return Promise.resolve(null);
    return (hameau ||= Promise.all([poserTete("link", { rel: "stylesheet", href: "/css/titan/hameau.css?v=1" }),
      ...["/js/core/hameau.js?v=1", "/js/core/hameau-calques.js?v=1", "/js/textes/hameau.js?v=1", "/js/app/hameau.js?v=1"].map((src) => poserTete("script", { src, async: false }))])
      .then(() => window.TitanHameauVue, () => { hameau = null; return null; }));
  };
  /** Les trouvailles et le compagnon (F25) : même règle. */
  let trouvailles = null;
  window.titanTrouvailles = () => {
    if (!window.titanFlags.enabled("screens.trouvailles", false)) return Promise.resolve(null);
    return (trouvailles ||= Promise.all([poserTete("link", { rel: "stylesheet", href: "/css/titan/trouvailles.css?v=1" }),
      ...["/js/core/trouvailles.js?v=1", "/js/core/compagnon.js?v=1", "/js/textes/trouvailles.js?v=1", "/js/app/trouvailles.js?v=1"].map((src) => poserTete("script", { src, async: false }))])
      .then(() => window.TitanTrouvaillesVue, () => { trouvailles = null; return null; }));
  };
  /** Une séance confirmée pose sa pierre sur le cairn (F15), depuis n'importe quelle page : drapeau ouvert, et seulement pour un compte qui a choisi une
      mesure et dont les quatre semaines courent (js/app/cairn-suivi.js le retient). Ici et non dans shell.js, que la construction doit servir tel quel. */
  let cairn = null;
  window.addEventListener("titan:session-confirmed", (e) => {
    const jusqu = lire(`titan_cairn_v1:${e instanceof CustomEvent ? e.detail?.ownerId : ""}`);
    if (!jusqu || jusqu < new Date().toISOString().slice(0, 10) || !window.TitanRepere || window.titanFlags?.enabled("screens.cairn", false) !== true) return;
    cairn ||= window.TitanCairnSuivi ? Promise.resolve() : Promise.all(["/js/core/cairn.js?v=1", "/js/app/cairn-suivi.js?v=1"].map((src) => poserTete("script", { src, async: false })));
    cairn.then(() => window.TitanCairnSuivi.apresSeance(), () => { cairn = null; });
  });

  // Première image : le compte retenu, ou le visiteur. shell.js la confirme avec le vrai compte.
  mount(remembered());
})();
