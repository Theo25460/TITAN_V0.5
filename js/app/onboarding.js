/* TITAN — « Par quoi commences-tu ? » (HUMAN DESIGN III, L9, ENT-03) : neuf sports, une recherche, Importer. Choisir un sport ouvre sa
   saisie. Aucun réglage avant la première séance : les sports, les jours visés et la confidentialité sont dans Réglages.
   Après une première séance, la page propose un objectif facultatif (sport principal, jours par semaine), avec « Plus tard » ; « ?cap »
   l'ouvre exprès, « ?again » rouvre le premier écran. Rien ici ne donne d'XP ni de crédits. Styles : css/titan/entree.css. */
(function () {
  "use strict";
  const UI = window.TitanUI;
  const { esc, ecrire } = UI;
  const t = (cle, valeurs) => UI.texte(`entree.${cle}`, valeurs);
  const SP = () => window.TitanSports;
  const N = () => window.TitanNouvelle;
  const D = () => window.TitanData;
  const NEUF = 9;

  let picked = [];
  /** @type {number | null} */
  let target = null;
  let root = null;
  let operation = null;
  let view = null;
  let recherche = null;
  // Le brouillon des quatre étapes d'avant L9 : il ne se reprend plus, il s'efface à l'ouverture.
  const DRAFT_PREFIX = "titan_onboarding_draft_v1:";
  // « Plus tard » on the optional objective: remembered on this device for this account only; nothing is sent. The account's
  // preferences (js/state.js TITAN_PROFILE_PREFS) have no field for it, and a new one would need the server and Android to learn it:
  // it stays on this device, erased with the account's other keys (js/training-store.js titanForgetOwnerDrafts, titanSafeClearCache).
  const LATER_PREFIX = "titan_onboarding_cap_later_v1:";
  // B2 C2-01: the first screen marks the account onboarded (onboardedAt, which Android reads) before it opens the session. The
  // optional objective, offered after a first session, stays offered on this device until answered.
  const OFFER_PREFIX = "titan_onboarding_cap_offer_v1:";
  // "start" (what do you want to do now), "cap" (optional objective after a first session).
  let mode = null;
  let capSport = null;
  let linkNotice = null;
  // Le lien de confirmation a été ouvert là où personne n'est connecté : l'adresse est confirmée, il reste à se connecter.
  let confirmee = false;
  // Le compte vient de l'application : c'est elle que la personne retrouve d'abord.
  let depuisLApp = false;
  // Un lien valable sur tout appareil (« token_hash ») : { token, type }. Il n'est envoyé au serveur qu'au toucher, car des messageries
  // ouvrent les liens avant leur lecteur (même règle que js/app/update-password.js).
  let jeton = null, verifie = false;
  // La page demandée avant l'inscription (js/app/invitation.js la garde) : retrouvée une fois, dans ce navigateur, pendant une semaine.
  let suitePrise = "", connu = "";
  // M1: discovery sessions this device kept before the account existed (js/app/data.js guestCandidates): a new account is told
  // where to add them (the QG's explicit button), since a confirmation e-mail brings it here and not back to the QG.
  let guestWaiting = 0;

  function current(context = view) {
    return !!context && context === view && context.owner === window.state?.user?.id
      && context.client === window.titanClient && context.epoch === window.titanAccountTransition?.epoch
      && !window.titanAccountTransition?.active;
  }
  function forgetDraft(owner) {
    try { localStorage.removeItem(DRAFT_PREFIX + owner); } catch { /* storage refused: nothing to resume anyway */ }
  }
  function acceptEvent(event) {
    if (current()) return true;
    event.preventDefault(); start(); return false;
  }

  const guest = () => String(window.state?.user?.id || "").startsWith("guest_");
  const flag = (key) => window.titanFlags?.enabled?.(key, false) === true;
  /** The sessions of the account that count as a first useful action (archived ones do not). Newest first, as the journal keeps them. */
  const sessions = () => (Array.isArray(window.state?.history) ? window.state.history : []).filter((l) => l && !l.archived && window.SPORTS_CONFIG?.[l.sport]);
  function saidLater(owner) {
    try { return Boolean(localStorage.getItem(LATER_PREFIX + owner)); } catch { return false; }
  }
  function sayLater(owner) {
    try { localStorage.setItem(LATER_PREFIX + owner, String(Date.now())); } catch { /* the heading may be offered again: harmless */ }
  }
  function capStillOffered(owner) {
    try { return Boolean(localStorage.getItem(OFFER_PREFIX + owner)); } catch { return false; }
  }
  function offerCap(owner) {
    try { localStorage.setItem(OFFER_PREFIX + owner, String(Date.now())); } catch { /* the heading is then not offered after the session */ }
  }
  const sportOf = (href) => { try { return new URL(href, location.origin).searchParams.get("sport"); } catch { return null; } };
  /* M1 — the sport a visitor came for (`?sport=` from a sport page or the example of the public home). Only an id of the catalogue
     is kept; anything else is ignored. It orders the first screen and, for someone already set up, opens that sport's form. */
  function intentSport() {
    try {
      const id = new URLSearchParams(location.search).get("sport");
      return id && /^[a-z0-9_]{2,40}$/.test(id) && Object.hasOwn(window.SPORTS_CONFIG || {}, id) ? id : null;
    } catch { return null; }
  }
  const intentHref = (id) => `/training?sport=${encodeURIComponent(id)}`;

  /** Retire ces clés de l'adresse, et le fragment ; le reste demeure. */
  function nettoyer(cles) {
    try {
      const q = new URLSearchParams(location.search);
      cles.forEach((k) => q.delete(k));
      const reste = q.toString();
      history.replaceState(null, "", `${location.pathname}${reste ? `?${reste}` : ""}`);
    } catch { /* l'adresse reste telle quelle */ }
  }

  /**
   * Le serveur ajoute « code » à l'adresse après avoir confirmé l'e-mail (l'inscription est la seule à revenir ici). Le code n'ouvre la
   * session que dans le navigateur de l'inscription, jamais pour un compte créé dans l'application. getSession attend l'échange que la
   * bibliothèque a déjà lancé ; aucun appel de plus ne part.
   */
  async function lireConfirmation() {
    const q = new URLSearchParams(location.search);
    if (!q.has("code") || q.has("error")) return;
    let ouverte = null;
    try { ouverte = (await (await window.waitForTitanSupabase?.(10000))?.auth.getSession())?.data?.session; } catch { /* pas de session */ }
    if (new URLSearchParams(location.search).has("code")) nettoyer(["code"]);
    if (ouverte) return;
    confirmee = true; // dit seulement à une personne sans compte : render() le vérifie
    if (root && current() && !operation) render();
  }

  /** Un compte créé dans l'application revient avec des jetons dans l'adresse. Ils prouvent que l'adresse est confirmée ; ils ne connectent
      personne ici (js/config.js) et quittent l'adresse aussitôt. */
  function lireFragment() {
    const h = new URLSearchParams(location.hash.slice(1));
    if (!h.has("access_token") && !h.has("refresh_token")) return;
    nettoyer([]);
    if (["signup", "email", "email_change", "invite"].includes(h.get("type") || "")) confirmee = depuisLApp = true;
  }

  function lireJeton() {
    const q = new URLSearchParams(location.search), token = q.get("token_hash"), type = q.get("type") || "";
    if (token === null || q.has("error")) return;
    if (/^[\w-]{16,256}$/.test(token) && ["email", "signup", "email_change"].includes(type)) jeton = { token, type };
    else { nettoyer(["token_hash", "type"]); linkNotice = t("lienRefuse"); }
  }

  /** La page demandée avant l'inscription, une seule fois ; toujours sur ce site. */
  function suiteDemandee() {
    if (!suitePrise) suitePrise = window.TitanSuite?.partir() || "";
    return suitePrise;
  }
  /** L'invitation qui attend une personne pas encore connectée ici : adresse confirmée sur un autre appareil, lien expiré, page rouverte. */
  const invitation = () => (guest() && mode !== "confirmer" && window.TitanSuite?.invitation()) || "";

  /** « Confirmer mon adresse » : la seule action qui consomme le lien. */
  async function confirmer(bouton) {
    if (verifie || !jeton) return;
    verifie = true;
    const dire = (texte, role) => {
      root.querySelector("[data-verification]")?.remove();
      if (!texte) return;
      const p = document.createElement("p");
      p.className = role === "alert" ? "auth-msg" : "t-secondaire"; p.dataset.verification = ""; p.setAttribute("role", role); p.textContent = texte;
      bouton.after(p);
    };
    bouton.setAttribute("aria-busy", "true"); bouton.disabled = true;
    dire(t("verification"), "status");
    let use = false;
    try {
      const c = await window.waitForTitanSupabase?.(10000);
      // Un compte déjà ouvert ici reste ouvert : l'adresse se confirme à part, sans changer de compte.
      const occupe = Boolean((await c?.auth.getSession())?.data?.session), client = occupe ? window.initTitanRecoveryClient?.() : c;
      if (!client) throw new Error("SUPABASE_CLIENT_UNAVAILABLE");
      const { data, error } = await client.auth.verifyOtp({ token_hash: jeton.token, type: jeton.type });
      if (error) throw error;
      nettoyer(["token_hash", "type"]);
      // La page repart : elle lit le compte qui vient de s'ouvrir comme à toute autre arrivée.
      if (!occupe && data?.session) return location.replace(suiteDemandee() || location.pathname + location.search);
      jeton = null; confirmee = true;
    } catch (e) {
      const statut = Number(e?.status) || 0;
      use = /expired|invalid|otp/i.test(String(e?.message || "")) || (statut >= 400 && statut < 500 && statut !== 429);
      if (use) { nettoyer(["token_hash", "type"]); jeton = null; linkNotice = t("lienExpire"); }
      else { bouton.disabled = false; bouton.removeAttribute("aria-busy"); dire(t("nonVerifie"), "alert"); bouton.focus(); }
    }
    verifie = false;
    if (jeton) return;
    delete root.dataset.ready;
    start();
    root.querySelector(".ob-link-notice a")?.focus();
  }

  /** What a confirmation link put in the address when it could not be used (expired, already used, refused); the address is cleaned. */
  function readLinkError() {
    const q = new URLSearchParams(location.search);
    const h = new URLSearchParams(location.hash.replace(/^#/, ""));
    const raw = [q.get("error"), q.get("error_code"), q.get("error_description"), h.get("error"), h.get("error_code"), h.get("error_description")].filter(Boolean).join(" ");
    if (!raw) return null;
    nettoyer(["error", "error_code", "error_description", "code"]);
    return t(/expired|invalid|otp/i.test(raw) ? "lienExpire" : "lienRefuse");
  }

  /** Neuf sports : les plus courants. Celui demandé par l'adresse a son propre bouton au-dessus. */
  const tuile = (id) => `<li><a href="${esc(intentHref(id))}" data-intent="done" data-sport="${esc(id)}">${UI.sport({ icone: SP().iconOf(id), famille: SP().familyOf(id), cadre: true })}<span class="t-etiquette">${ecrire(N().nomCourt(id))}</span></a></li>`;
  /** R10 : une question facultative, posée après la première séance, jamais après un refus des statistiques. La réponse part une fois, avec la fin de cet écran ;
      elle n'est gardée ni sur l'appareil ni dans le compte. */
  const reponses = () => window.TITAN_TEXTES.entree.connuReponses;
  const direConnu = () => (connu ? t("connuPar", { reponse: reponses()[connu] }) : t("connu"));
  async function demanderConnu(bouton) {
    const asked = view, choix = await UI.choisir({ titre: t("connu"), actif: connu, options: Object.entries(reponses()).map(([id, libelle]) => ({ id, libelle })) });
    if (!choix || !current(asked)) return;
    connu = choix;
    // The screen may have been drawn again under the sheet (the flags of the server arrived): the button there is the one to write on.
    const ici = bouton.isConnected ? bouton : root.querySelector("[data-connu]");
    if (ici) ici.querySelector("span").textContent = direConnu();
  }
  function startView() {
    const wanted = intentSport(), favoris = Array.isArray(window.state.user.favoriteSports) ? window.state.user.favoriteSports : [];
    const neuf = [...new Set([...favoris, ...SP().POPULAR])].filter((s) => s !== wanted && window.SPORTS_CONFIG?.[s]).slice(0, NEUF);
    return `<h1 class="t-titre" tabindex="-1">${ecrire(t("titre"))}</h1>
      ${wanted ? `<div data-intent-sport="${esc(wanted)}">${UI.bouton({ libelle: t("noter", { sport: SP().label(wanted) }), seance: true, icone: "plus", href: intentHref(wanted), attrs: { "data-intent": "done" } })}</div>` : ""}
      <ul class="entree-sports" aria-label="${esc(t("sports"))}">${neuf.map(tuile).join("")}</ul>
      <div class="duo">${UI.bouton({ libelle: t("chercher"), genre: "second", icone: "search", attrs: { "data-chercher": true, "aria-haspopup": "dialog", "aria-label": t("chercherTous") } })}${UI.bouton({ libelle: t("importer"), genre: "second", icone: "upload", href: flag("screens.activityhub") ? "/training?mode=import" : "/reglages#importer", attrs: { "data-intent": "import" } })}</div>
      <div class="entree-suite">${UI.bouton({ libelle: t("prevuePlusTard"), genre: "texte", href: `/prevoir?seance=demain${wanted ? `&sport=${encodeURIComponent(wanted)}` : ""}`, attrs: { "data-intent": "plan" } })}
</div><small class="t-secondaire" translate="no">Relief EU-DEM, Copernicus</small>
      ${!guest() && guestWaiting ? UI.rangee({ titre: t("enAttente", { n: guestWaiting }), detail: t("enAttenteDetail"), href: "/aujourdhui", attrs: { "data-guest-waiting": true } }) : ""}`;
  }

  /** Après une première séance seulement : un objectif facultatif, avec « Plus tard ». Le même choix vit dans Réglages. */
  function capView() {
    const own = sessions().map((l) => l.sport);
    const choices = [...new Set([...(capSport ? [capSport] : []), ...own, ...picked, ...SP().POPULAR])].filter((s) => window.SPORTS_CONFIG?.[s]).slice(0, 8);
    return `<h1 class="t-titre" tabindex="-1">${ecrire(t("objectif"))}</h1>
      <div class="entree-bloc" role="group" aria-labelledby="ob-cap-sport"><h2 class="t-ligne" id="ob-cap-sport">${ecrire(t("principal"))}</h2>
        <div class="puces">${choices.map((id) => UI.filtre({ libelle: N().nomCourt(id), actif: id === capSport, icone: SP().iconOf(id), attrs: { "data-cap-sport": id } })).join("")}</div></div>
      <div class="entree-bloc"><h2 class="t-ligne">${ecrire(t("jours"))}</h2>
        ${UI.choix({ nom: t("jours"), options: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: n, libelle: n })), actif: target, attrs: { "data-jours": true } })}</div>
      <div class="entree-actions">
        ${UI.bouton({ libelle: t("garder"), href: "/aujourdhui", attrs: { "data-finish": true } })}
        ${UI.bouton({ libelle: t("dater"), genre: "second", href: "/objectifs", attrs: { "data-finish": true } })}
        ${UI.bouton({ libelle: t("plusTard"), genre: "texte", href: "/aujourdhui", attrs: { "data-later": true } })}
      </div>
      ${window.TitanAnalytics && window.TitanAnalytics.consent() !== "denied" ? UI.bouton({ libelle: direConnu(), genre: "texte", attrs: { "data-connu": true, "aria-haspopup": "dialog" } }) : ""}`;
  }

  /** Le lien reçu par e-mail : un seul geste. */
  const confirmerView = () => `<h1 class="t-titre" tabindex="-1">${ecrire(t("confirmerTitre"))}</h1>
      ${UI.bouton({ libelle: t("confirmer"), attrs: { "data-confirmer": true } })}<p class="t-secondaire">${ecrire(t("confirmerApp"))}</p>`;

  /** La tête de page : la marque et, sans compte, la porte de celui qui en a déjà un. */
  function tete() {
    const porte = document.querySelector("[data-connexion]");
    if (!porte) return;
    const wanted = intentSport();
    porte.hidden = !guest() || confirmee || mode === "confirmer" || Boolean(invitation());
    porte.setAttribute("href", `/login${wanted ? `?next=${encodeURIComponent(intentHref(wanted))}` : ""}`);
  }

  function render() {
    if (!root) return;
    const attend = invitation(), dit = attend ? t("invitationAttend") : "";
    const avis = (role, phrases, href) => `<div class="auth-note ob-link-notice" role="${role}">${phrases.filter(Boolean).map((p) => `<p>${ecrire(p)}</p>`).join("")}${href ? UI.bouton({ libelle: t("connexion"), href }) : ""}</div>`;
    const connexion = `/login?next=${encodeURIComponent(attend || location.pathname + location.search)}`;
    const notice = confirmee && !guest() ? avis("status", [t("confirmeeSimple")])
      : confirmee ? avis("status", [t(depuisLApp ? "confirmeeApp" : "confirmee"), dit], connexion)
      : linkNotice && !attend ? `<p class="auth-note ob-link-notice" role="alert">${ecrire(linkNotice)} <a href="/login">${ecrire(t("connexion"))}</a></p>`
      : attend ? avis(linkNotice ? "alert" : "status", [linkNotice, dit], connexion) : "";
    root.innerHTML = `${notice}<div class="ob-${mode}">${mode === "confirmer" ? confirmerView() : mode === "cap" ? capView() : startView()}</div>`;
    tete();
  }

  function finish(sport = null) {
    const u = window.state?.user;
    if (!u) return;
    if (mode === "start") {
      // B2 C2-01: the first useful action ends the first-run screen for the account, as the first action of Android does: onboardedAt,
      // and the sport chosen joins the favourites (none dropped, five at most). Days per week and the statistics consent are not
      // touched: nothing was asked about them. onboardingComplete stays unset: the optional objective remains offered on this device
      // after the first session.
      if (sport && window.SPORTS_CONFIG?.[sport] && !picked.includes(sport) && picked.length < 5) u.favoriteSports = [...picked, sport];
      u.onboardedAt = new Date().toISOString();
      offerCap(u.id);
      const saved = window.saveState?.({ forceCloud: true });
      window.TitanAnalytics?.track("onboarding_completed", { count: (u.favoriteSports || []).length });
      return saved;
    }
    // The optional objective puts its sport first among the favourites it keeps; it never touches the statistics consent.
    u.favoriteSports = capSport ? [capSport, ...picked.filter((s) => s !== capSport)].slice(0, 5) : picked.slice(0, 5);
    if (target) { u.weeklyGoalSessions = target; D()?.repondrePremiere?.({ choisie: true }); }
    u.onboardedAt = new Date().toISOString();
    u.onboardingComplete = true; // kept by every server version
    const saved = window.saveState?.({ forceCloud: true });
    window.TitanAnalytics?.track("onboarding_completed", { count: picked.length, ...(connu ? { source: connu } : {}) });
    return saved;
  }

  function restore(task) {
    if (task.view !== view || operation !== task || !current(task.view)) return;
    task.controls.forEach((disabled, control) => { control.disabled = disabled; });
    task.links.forEach((attrs, link) => {
      for (const [name, value] of attrs) {
        if (value === null) link.removeAttribute(name);
        else link.setAttribute(name, value);
      }
    });
    if (task.busy === null) root.removeAttribute("aria-busy");
    else root.setAttribute("aria-busy", task.busy);
    task.notice.remove();
    if (operation === task) operation = null;
  }

  async function complete(source, href = source.getAttribute("href")) {
    if (operation || !current()) return;
    const task = { view, source, mode, href, controls: new Map(), links: new Map(), busy: root.getAttribute("aria-busy") };
    task.cancelled = new Promise(resolve => { task.cancel = resolve; });
    operation = task;
    root.querySelectorAll(".ob-finish-error").forEach(el => el.remove());
    root.querySelectorAll("button, input, select, textarea").forEach(control => {
      task.controls.set(control, control.disabled);
      control.disabled = true;
    });
    root.querySelectorAll("[data-finish], [data-later], a[data-intent]").forEach(link => {
      task.links.set(link, ["aria-disabled", "tabindex"].map(name => [name, link.getAttribute(name)]));
      link.setAttribute("aria-disabled", "true");
      link.setAttribute("tabindex", "-1");
    });
    root.setAttribute("aria-busy", "true");
    const notice = document.createElement("p");
    notice.className = "t-secondaire entree-etat";
    notice.setAttribute("role", "status");
    notice.textContent = t("preparation");
    root.after(notice); // Outside the busy live region so the wait can be announced now.
    task.notice = notice;
    try {
      const saved = finish(sportOf(task.href)); // Includes synchronous local writes, which can throw.
      // The local journey can continue after a cloud failure or the existing 2.5 s cap.
      await Promise.race([Promise.resolve(saved).catch(() => {}), task.cancelled, new Promise(resolve => { task.timer = setTimeout(resolve, 2500); })]);
      if (!current(task.view) || operation !== task) {
        if (task.view === view && !current(task.view)) start();
        return;
      }
      location.href = task.href;
    } catch {
      if (!current(task.view) || operation !== task) {
        if (task.view === view && !current(task.view)) start();
        return;
      }
      // The first screen never holds the session back: a device that refuses the write still opens what was chosen.
      if (task.mode === "start") { location.href = task.href; return; }
      restore(task);
      const error = document.createElement("p");
      error.className = "auth-msg ob-finish-error";
      error.setAttribute("role", "alert");
      error.textContent = t("rate");
      source.before(error);
    } finally {
      clearTimeout(task.timer);
      if (current(task.view) && !operation && source.isConnected && document.activeElement === document.body) source.focus();
    }
  }

  // DOM readiness and history restoration can both call start before the next
  // document commits. A second replace would cancel the first navigation.
  let pendingRedirect = null;
  function redirectOnce(href) {
    const owner = window.state.user.id, epoch = window.titanAccountTransition?.epoch;
    if (pendingRedirect?.href === href && pendingRedirect.owner === owner && pendingRedirect.epoch === epoch) return;
    pendingRedirect = { href, owner, epoch };
    try { location.replace(href); }
    catch (error) { pendingRedirect = null; throw error; }
  }
  // Le bouton Retour rend la page telle qu'elle était, préparation comprise : elle s'annule et les liens répondent de nouveau.
  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    pendingRedirect = null;
    const task = operation;
    if (!task) return;
    clearTimeout(task.timer); task.cancel(); restore(task);
    if (operation) start(); // le compte a changé entre-temps
  });

  function start() {
    root = document.getElementById("onboarding");
    if (!root || !window.state?.user || !window.TitanSports) return;
    if (root.dataset.ready && current()) return;
    if (verifie) return; // la réponse du serveur décide de la suite
    recherche?.close(); recherche = null;
    if (operation) {
      clearTimeout(operation.timer); operation.notice?.remove(); operation.cancel(); operation = null;
    }
    root.querySelectorAll('a').forEach(link => link.removeAttribute('href'));
    root.querySelectorAll('button,input').forEach(control => { control.disabled = true; });
    root.removeAttribute('aria-busy');
    view = null;
    if (window.titanAccountTransition?.active) {
      root.innerHTML = `<p class="t-secondaire" role="status">${ecrire(t("changement"))}</p>`; return;
    }
    const params = new URLSearchParams(location.search);
    SP().ensure(); // the catalogue tells a real session from a damaged one below
    // An expired or refused confirmation link lands here: say what happened and what to do, once, then clean the address.
    linkNotice = readLinkError() || linkNotice;
    // Someone who already tried TITAN here without an account still reads what the link did.
    const lien = Boolean(jeton || (confirmee && !guest() && !depuisLApp)) || (guest() && Boolean(linkNotice || confirmee || params.has("code")));
    // Le compte vient de s'ouvrir par l'e-mail de confirmation : la page demandée avant l'inscription passe d'abord.
    if (!guest() && !lien && !params.has("again") && !params.has("cap")) { const suite = suiteDemandee(); if (suite) return redirectOnce(suite); }
    // Already set up (e.g. "Commencer" clicked again from the public site): straight to the QG. An account marked by the first screen
    // of this device, whose optional heading is not answered yet, keeps this page as before (first screen, or the heading after a session).
    const startedHere = Boolean(window.state.user.onboardedAt) && !window.state.user.onboardingComplete && capStillOffered(window.state.user.id);
    if ((window.state.user.onboardedAt || window.state.user.onboardingComplete) && !startedHere && !lien && !params.has("again") && !params.has("cap")) {
      forgetDraft(window.state.user.id); return redirectOnce(intentSport() ? intentHref(intentSport()) : "/aujourdhui");
    }
    // A first session already made and « Plus tard » already said on this device: the heading is not offered again by itself.
    if (!params.has("again") && !params.has("cap") && !linkNotice && !lien && sessions().length && saidLater(window.state.user.id)) {
      return redirectOnce(intentSport() ? intentHref(intentSport()) : "/aujourdhui");
    }
    root.dataset.ready = "1";
    document.querySelectorAll("[data-mark]").forEach((el) => (el.innerHTML = window.titanMark?.("") || ""));
    SP().ensure();
    const u = window.state.user;
    view = {owner:u.id,client:window.titanClient,epoch:window.titanAccountTransition?.epoch};
    forgetDraft(u.id);
    connu = "";
    picked = Array.isArray(u.favoriteSports) ? u.favoriteSports.filter((s) => window.SPORTS_CONFIG?.[s]).slice(0, 5) : [];
    // Days per week: only those the person already chose (R8). Nothing is ticked for them.
    target = D()?.cadenceSettings?.().target ?? null;
    // M1: someone who came to record a given sport and already has a session goes to that form; the optional objective stays offered.
    if (intentSport() && !lien && !params.has("again") && !params.has("cap") && sessions().length) return redirectOnce(intentHref(intentSport()));
    // « ?again » opens the first screen; « ?cap », or a first session already made, the optional objective.
    mode = jeton ? "confirmer" : params.has("again") ? "start" : params.has("cap") || sessions().length ? "cap" : "start";
    capSport = sessions()[0]?.sport || picked[0] || null;
    render();
    guestWaiting = 0;
    if (!guest() && mode === "start" && D()?.guestCandidates) {
      const asked = view;
      D().guestCandidates().then((list) => { if (current(asked) && mode === "start" && list.length) { guestWaiting = list.length; render(); } }).catch(() => {});
    }
    if (root.dataset.bound) return;
    root.dataset.bound = '1';
    root.addEventListener("titan:choix", (e) => {
      if (acceptEvent(e) && !operation && e.target.matches("[data-jours]")) target = Number(e.detail.choix) || target;
    });
    root.addEventListener("click", (e) => {
      if (!acceptEvent(e)) return;
      if (operation) { e.preventDefault(); return; }
      const later = e.target.closest("[data-later]");
      if (later) {
        // « Plus tard »: nothing about the athlete is saved, only the wish not to be asked again by itself. E4.1 (owner's decision of
        // 09/12/2026): for an account it is kept on the ACCOUNT, through onboardingComplete (a field every server version keeps), so
        // the app and the other devices do not offer the heading again either; this device's mark stays for discovery mode.
        sayLater(view.owner);
        if (connu) window.TitanAnalytics?.track("onboarding_completed", { count: picked.length, source: connu });
        const u = window.state?.user;
        if (!u || guest() || u.id !== view.owner || u.onboardingComplete === true) return;
        u.onboardingComplete = true;
        if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) { try { Promise.resolve(window.saveState?.({ forceCloud: true })).catch(() => {}); } catch { /* kept locally */ } return; }
        e.preventDefault();
        const href = later.getAttribute("href") || "/aujourdhui";
        let saving;
        try { saving = Promise.resolve(window.saveState?.({ forceCloud: true })); } catch { saving = Promise.resolve(); }
        Promise.race([saving.catch(() => {}), new Promise((r) => setTimeout(r, 4000))]).then(() => location.assign(href));
        return;
      }
      // B2 C2-01: a door of the first screen (a sport, start, import) marks the account onboarded first, then opens. A click that asks
      // for a new tab or window keeps the browser's own behaviour; the mark is written all the same.
      const door = mode === "start" && e.target.closest("a[data-intent][href]");
      if (door) {
        if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
          try { Promise.resolve(finish(sportOf(door.getAttribute("href")))).catch(() => {}); } catch { /* the page stays usable */ }
          return;
        }
        e.preventDefault();
        if (door.getAttribute("aria-disabled") !== "true") complete(door);
        return;
      }
      const fin = e.target.closest("[data-finish]");
      if (fin) {
        e.preventDefault();
        if (fin.getAttribute("aria-disabled") !== "true") complete(fin);
        return;
      }
      const b = e.target.closest("button");
      if (!b || b.disabled) return;
      if (b.hasAttribute("data-confirmer")) return void confirmer(b);
      if (b.hasAttribute("data-connu")) return void demanderConnu(b);
      if (b.dataset.capSport) {
        capSport = b.dataset.capSport;
        root.querySelectorAll("[data-cap-sport]").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); });
      }
      if (b.hasAttribute("data-chercher")) {
        const asked = view;
        recherche = N().tous({ autre: true, choisir: (id, mot) => { recherche = null; if (current(asked)) complete(b, `${intentHref(id)}${mot ? `&note=${encodeURIComponent(mot)}` : ""}`); else start(); } });
      }
    });
  }
  // The doors of the first screen follow the server's flags (En direct, import) once they arrive.
  window.addEventListener("titan:flags-updated", () => { if (root && mode === "start" && !operation && current() && !root.contains(document.activeElement)) render(); });
  window.addEventListener("titan:history-updated", () => setTimeout(start, 0));
  window.addEventListener("titan:account-changing", start);
  window.addEventListener("titan:account-changed", start);
  lireFragment(); lireJeton();
  void lireConfirmation();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
  else setTimeout(start, 0);
})();
