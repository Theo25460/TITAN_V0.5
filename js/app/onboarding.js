/* TITAN 300 — onboarding in under two minutes: your sports, your rhythm, your privacy, your first session.
   Nothing here grants XP or credits; it only stores preferences on the athlete's own state.
   B2 (SIM-03): a first visit opens on what the person came to do (« J'ai fini une séance » → sport → the form, start a session,
   import). Sports, rhythm and privacy are the same four steps as before, one touch away (« Régler d'abord… », and `?again`).
   Once a first session exists, the page offers an optional heading instead (main sport, cadence 1–7, a dated goal) with « Plus
   tard »; `?cap` asks for it explicitly. Nothing is removed: every step stays reachable. */
(function () {
  "use strict";
  const esc = (s) => window.titanEsc(s);
  const icon = (n, c) => window.titanIcon(n, c);
  const SP = () => window.TitanSports;
  const D = () => window.TitanData;

  const STEPS = ["sports", "rythme", "prive", "go"];
  const LAST_STEP = STEPS.length - 1;
  let step = 0;
  let shortPath = false;
  let picked = [];
  let target = 3;
  let analytics = false;
  let consentSaveFailed = false;
  let query = "";
  let limitHit = false;
  let root = null;
  let operation = null;
  let view = null;
  let draftSaveFailed = false;
  const DRAFT_PREFIX = "titan_onboarding_draft_v1:";
  const DRAFT_AGE = 48 * 3600000;
  // « Plus tard » on the optional heading: remembered on this device for this account only; nothing is sent. The account's
  // preferences (js/state.js TITAN_PROFILE_PREFS) have no field for it, and a new one would need the server and Android to learn it:
  // it stays on this device, erased with the account's other keys (js/training-store.js titanForgetOwnerDrafts, titanSafeClearCache).
  const LATER_PREFIX = "titan_onboarding_cap_later_v1:";
  // B2 C2-01: the first screen marks the account onboarded (onboardedAt, which Android reads) before it opens the session. The
  // optional heading, offered after a first session to whoever skipped the four steps, stays offered on this device until answered.
  const OFFER_PREFIX = "titan_onboarding_cap_offer_v1:";
  // "start" (what do you want to do now), "flow" (the four steps), "cap" (optional heading after a first session).
  let mode = null;
  let capSport = null;
  let linkNotice = null;
  // M1: discovery sessions this device kept before the account existed (js/app/data.js guestCandidates): a new account is told
  // where to add them (the QG's explicit button), since a confirmation e-mail brings it here and not back to the QG.
  let guestWaiting = 0;

  function current(context = view) {
    return !!context && context === view && context.owner === window.state?.user?.id
      && context.client === window.titanClient && context.epoch === window.titanAccountTransition?.epoch
      && !window.titanAccountTransition?.active;
  }
  function forgetDraft(context) {
    try { localStorage.removeItem(DRAFT_PREFIX + context.owner); }
    catch { draftSaveFailed = true; }
  }
  function readDraft(context) {
    try {
      const raw = localStorage.getItem(DRAFT_PREFIX + context.owner);
      if (!raw) return null;
      const d = JSON.parse(raw), age = Date.now() - d.updatedAt;
      if (d.version !== 1 || d.ownerId !== context.owner || d.basis !== context.basis
          || !Number.isFinite(d.updatedAt) || age < -300000 || age >= DRAFT_AGE
          || !Number.isInteger(d.step) || d.step < 0 || d.step >= STEPS.length
          || !Number.isInteger(d.target) || d.target < 1 || d.target > 7
          || !Array.isArray(d.sports) || d.sports.length > 5 || new Set(d.sports).size !== d.sports.length
          || !d.sports.every(s => typeof s === "string" && Object.hasOwn(window.SPORTS_CONFIG, s))) {
        forgetDraft(context); return null;
      }
      return d;
    } catch {
      // A malformed draft is disposable; denied storage must still leave a usable journey.
      forgetDraft(context); return null;
    }
  }
  function saveDraft() {
    // Only the four steps keep a draft: the first screen and the optional heading are answered in one go.
    if (!current() || mode !== "flow") return;
    try {
      localStorage.setItem(DRAFT_PREFIX + view.owner, JSON.stringify({ version: 1, ownerId: view.owner,
        basis: view.basis, updatedAt: Date.now(), step, sports: picked, target, shortPath }));
      draftSaveFailed = false;
    } catch { draftSaveFailed = true; }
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

  /** What a confirmation link put in the address when it could not be used (expired, already used, refused); the address is cleaned. */
  function readLinkError() {
    const q = new URLSearchParams(location.search);
    const h = new URLSearchParams(location.hash.replace(/^#/, ""));
    const raw = [q.get("error"), q.get("error_code"), q.get("error_description"), h.get("error"), h.get("error_code"), h.get("error_description")].filter(Boolean).join(" ");
    if (!raw) return null;
    try {
      ["error", "error_code", "error_description"].forEach((k) => q.delete(k));
      const rest = q.toString();
      history.replaceState(null, "", `${location.pathname}${rest ? `?${rest}` : ""}`);
    } catch {}
    return /expired|invalid|otp/i.test(raw)
      ? "Ce lien de confirmation a expiré ou a déjà servi. Si ton compte n’est pas encore activé, connecte-toi avec ton e-mail : TITAN te proposera de renvoyer le lien."
      : "Ce lien n’a pas pu être utilisé. Connecte-toi avec ton e-mail, ou crée ton compte à nouveau.";
  }

  /** B2 SIM-03 — the first screen: what the person came to do, at once. A finished session is one sport away from its form. */
  function startView() {
    const results = query ? SP().search(query, { limit: 8 }) : [];
    const wanted = intentSport();
    // The sport asked for has its own button above; the usual chips follow without it.
    const popular = SP().POPULAR.filter((s) => s !== wanted && window.SPORTS_CONFIG?.[s]).slice(0, 8);
    const chip = (id) => `<a class="seance-chip" href="/training?sport=${encodeURIComponent(id)}" data-intent="done">${icon(SP().iconOf(id))}${esc(SP().label(id))}</a>`;
    const live = flag("screens.live"), hub = flag("screens.activityhub");
    const row = (href, intent, ic, title, sub) => `<li><a class="asc-row ob-intent-row" href="${href}" data-intent="${intent}"><span class="asc-row-icon">${icon(ic)}</span><span class="asc-row-main"><span class="asc-row-title">${title}</span><span class="asc-row-sub">${sub}</span></span>${icon("chevron")}</a></li>`;
    // M1: whoever has no account is told so before entering anything, in the first view (it was under the three ways, off screen
    // on a phone), with the way in for an existing account next to it.
    const status = guest() ? `<p class="asc-small asc-muted ob-guest" data-discovery-status>${icon("phone")} <span><strong>Mode découverte, sans compte</strong> : tes séances restent sur cet appareil et pourront rejoindre un compte plus tard. <a href="/login${wanted ? `?next=${encodeURIComponent(intentHref(wanted))}` : ""}">J’ai déjà un compte</a></span></p>` : "";
    const intent = wanted ? `<p class="ob-intent-sport" data-intent-sport="${esc(wanted)}"><a class="asc-btn asc-btn-primary asc-btn-block" href="${intentHref(wanted)}" data-intent="done">${icon(SP().iconOf(wanted))} Saisir ma séance · ${esc(SP().label(wanted))}</a></p>` : "";
    return `<h1>Par quoi commences-tu&#8239;?</h1>
      <p class="asc-lead">Ta séance d’abord. Tes sports, ton rythme et le reste se règlent ensuite, quand tu veux.</p>
      ${status}
      <section class="ob-intent" aria-labelledby="ob-done">
        <h2 class="asc-h3" id="ob-done">J’ai fini une séance</h2>
        <p class="asc-small asc-muted" id="ob-done-hint">Choisis le sport : le formulaire s’ouvre, prêt à remplir.</p>
        ${intent}
        <div class="seance-search"><label class="sr-only" for="ob-q">Rechercher un sport</label><span class="seance-search-icon">${icon("search")}</span><input id="ob-q" class="asc-input" type="search" autocomplete="off" aria-describedby="ob-done-hint" placeholder="Padel, natation, escalade…" value="${esc(query)}"></div>
        ${query ? (results.length ? `<div class="seance-chips ob-results">${results.map((r) => chip(r.id)).join("")}</div>` : '<p class="asc-small asc-muted" role="status">Aucun sport ne correspond. Essaie un autre mot, ou parcours les 260 sports.</p>') : ""}
        <div class="seance-chips">${popular.map(chip).join("")}</div>
        <a class="asc-btn asc-btn-ghost asc-btn-sm ob-all" href="/training" data-intent="done">Parcourir les 260 sports</a>
      </section>
      <ul class="asc-list ob-intents">
        ${row(live ? "/seance-live" : "/training", "start", "play", "Démarrer une séance", live ? "TITAN LIVE : chrono et expédition, tu vérifies à la fin." : "Choisis ton sport, puis lance le chrono du formulaire.")}
        ${row(hub ? "/training?mode=import" : "/journal", "import", "upload", "Importer des séances", hub ? "Un fichier GPX ou une séance de ta montre." : "Ton historique (export TITAN, CSV, Strava) : en bas du journal.")}
      </ul>
      ${!guest() && guestWaiting ? `<p class="asc-note" data-guest-waiting>${icon("upload")}<span>${guestWaiting} séance${guestWaiting > 1 ? "s" : ""} de découverte sur cet appareil. <a href="/aujourdhui">Les ajouter à mon compte depuis l’Accueil</a> : rien n’est ajouté sans ton accord.</span></p>` : ""}
      <button type="button" class="asc-btn asc-btn-ghost asc-btn-block" data-customize>Régler d’abord mes sports, mon rythme et ma confidentialité</button>`;
  }

  /** B1 § 6.1 — after a first session only: an optional heading (main sport, cadence 1–7, a dated goal), with « Plus tard ». */
  function capView() {
    const own = sessions().map((l) => l.sport);
    const choices = [...new Set([...(capSport ? [capSport] : []), ...own, ...picked, ...SP().POPULAR])].filter((s) => window.SPORTS_CONFIG?.[s]).slice(0, 8);
    return `<h1>Un cap pour la suite&#8239;?</h1>
      <p class="asc-lead">Facultatif. ${own.length ? "Ta séance est enregistrée ; un" : "Un"} cap aide seulement à voir où tu vas. Tu pourras le changer dans les Réglages.</p>
      <h2 class="asc-h3" id="ob-cap-sport">Ton sport principal</h2>
      <div class="seance-chips" role="group" aria-labelledby="ob-cap-sport">${choices.map((id) => `<button type="button" class="seance-chip" data-cap-sport="${esc(id)}" aria-pressed="${id === capSport}">${icon(SP().iconOf(id))}${esc(SP().label(id))}</button>`).join("")}</div>
      <h2 class="asc-h3" id="ob-cap-target">Jours actifs par semaine</h2>
      <div class="ob-target" role="radiogroup" aria-labelledby="ob-cap-target">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button type="button" role="radio" data-target="${n}" aria-checked="${target === n}" tabindex="${target === n ? 0 : -1}">${n}</button>`).join("")}</div>
      <p class="asc-small asc-muted">Une semaine calme ne t’enlève rien.</p>
      <div class="asc-stack-sm ob-go">
        <a class="asc-btn asc-btn-primary asc-btn-block" data-finish href="/aujourdhui">Garder ce cap</a>
        <a class="asc-btn asc-btn-secondary asc-btn-block" data-finish href="/objectifs">Garder ce cap et fixer un objectif daté</a>
        <a class="asc-btn asc-btn-ghost asc-btn-block" data-later href="/aujourdhui">Plus tard</a>
      </div>`;
  }

  function progress() {
    return `<div class="ob-steps" role="progressbar" aria-valuemin="1" aria-valuemax="${STEPS.length}" aria-valuenow="${step + 1}" aria-label="Étape ${step + 1} sur ${STEPS.length}">${STEPS.map((_, i) => `<span${i <= step ? ' data-on="true"' : ""}></span>`).join("")}</div>`;
  }

  function sportsStep() {
    const results = query ? SP().search(query, { limit: 8 }) : [];
    const popular = SP().POPULAR.filter((s) => window.SPORTS_CONFIG?.[s]);
    const chips = [...new Set([...picked, ...popular])];
    return `<p class="asc-eyebrow cy">1 · Tes sports</p>
      <h1>Qu’est-ce que tu pratiques&#8239;?</h1>
      <p class="asc-lead">Choisis ton sport pour ta première séance. Tu peux garder jusqu’à 5 sports en favoris.</p>
      <div class="seance-search"><label class="sr-only" for="ob-q">Rechercher un sport</label><span class="seance-search-icon">${icon("search")}</span><input id="ob-q" class="asc-input" type="search" autocomplete="off" placeholder="Padel, natation, escalade…" value="${esc(query)}"></div>
      ${results.length ? `<div class="seance-chips ob-results">${results.map((r) => `<button type="button" class="seance-chip" data-pick="${esc(r.id)}" aria-pressed="${picked.includes(r.id)}">${icon(SP().iconOf(r.id))}${esc(r.label)}</button>`).join("")}</div>` : ""}
      <div class="seance-chips">${chips.map((id) => `<button type="button" class="seance-chip" data-pick="${esc(id)}" aria-pressed="${picked.includes(id)}">${icon(SP().iconOf(id))}${esc(SP().label(id))}</button>`).join("")}</div>
      <p class="asc-small asc-muted" aria-live="polite">${limitHit ? "5 sports maximum : retire-en un pour en choisir un autre. " : ""}${picked.length ? `Première séance · ${esc(SP().label(picked[0]))}. ${picked.length}/5 favoris.` : "Aucun sport choisi pour l’instant."}</p>
      ${picked.length ? '<button type="button" class="asc-btn asc-btn-primary asc-btn-block" data-first-victory>Préparer ma séance</button>' : ""}`;
  }

  function rhythmStep() {
    return `<p class="asc-eyebrow cy">2 · Ton rythme</p>
      <h1>Combien de jours actifs par semaine&#8239;?</h1>
      <p class="asc-lead">C’est ta cadence. Une semaine où tu l’atteins est une semaine tenue. Pas de série à casser : une semaine calme ne t’enlève rien.</p>
      <div class="ob-target" role="radiogroup" aria-label="Jours actifs par semaine">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button type="button" role="radio" data-target="${n}" aria-checked="${target === n}" tabindex="${target === n ? 0 : -1}">${n}</button>`).join("")}</div>
      <p class="asc-small asc-muted">${target <= 2 ? "Un départ solide, facile à tenir dans une semaine chargée." : target <= 4 ? "Le rythme le plus courant pour progresser durablement." : "Un rythme soutenu : pense aux jours de récupération."} Modifiable à tout moment dans les Réglages.</p>`;
  }

  function privacyStep() {
    return `<p class="asc-eyebrow cy">3 · Ce qui t’appartient</p>
      <h1>Tes données restent à toi.</h1>
      <ul class="ob-promises">
        <li>${icon("lock")}<span><strong>Profil privé par défaut.</strong> Rien n’est visible des autres tant que tu ne le partages pas.</span></li>
        <li>${icon("shield")}<span><strong>Aucune progression à acheter.</strong> L’XP vient uniquement de tes séances réelles. TITAN+ ne donne que du confort et des cosmétiques.</span></li>
        <li>${icon("download")}<span><strong>Export à tout moment.</strong> Ton journal se télécharge en CSV.</span></li>
      </ul>
      <label class="auth-check"><input type="checkbox" data-analytics ${analytics ? "checked" : ""}><span>J’aide à améliorer TITAN avec des statistiques d’usage. Jamais de santé, de poids, de GPS ni de notes. <small class="asc-faint">Facultatif.</small></span></label>`;
  }

  function goStep() {
    const first = picked[0];
    const label = first ? esc(SP().label(first)) : "";
    return `<p class="asc-eyebrow cy">4 · C’est parti</p>
      <h1>Ta première séance</h1>
      <p class="asc-lead">Note une séance que tu as faite, même courte. Elle te servira de repère dans ton journal.</p>
      ${guest() ? '<p class="asc-small asc-muted">En mode découverte, tes séances restent sur cet appareil et pourront rejoindre un compte plus tard.</p>' : ""}
      ${label ? `<article class="asc-note" aria-labelledby="ob-demo-title" data-adventure-demo>
        ${icon("compass")}
        <div class="asc-stack-sm">
          <h2 class="asc-eyebrow am" id="ob-demo-title">Démo · Aventure</h2>
          <p><strong>Séance · ${label}</strong></p>
          <p>Une séance éligible peut ajouter un jour actif à ta quête si tu as déjà lancé une campagne.</p>
        </div>
      </article>` : '<p class="asc-small asc-muted">L’aventure est facultative : démarre une campagne avant ta prochaine séance pour y faire compter tes jours actifs.</p>'}
      <div class="asc-stack-sm ob-go">
        <a class="asc-btn asc-btn-primary asc-btn-block" data-finish href="/training${first ? `?sport=${encodeURIComponent(first)}` : ""}">${icon("plus")} ${label ? `Saisir ma séance · ${label}` : "Choisir un sport pour ma séance"}</a>
        <a class="asc-btn asc-btn-secondary asc-btn-block" data-finish href="/aujourdhui">Aller à l’Accueil</a>
        <a class="asc-btn asc-btn-ghost asc-btn-block" data-finish href="/adventure">${icon("compass")} Démarrer mon aventure d’abord</a>
      </div>`;
  }

  function render() {
    if (!root) return;
    const focusedTarget = root.contains(document.activeElement) ? document.activeElement.closest('[role="radio"][data-target]')?.dataset.target : null;
    const notice = linkNotice ? `<p class="asc-note ob-link-notice" role="alert">${icon("info")}<span>${esc(linkNotice)} <a href="/login">Se connecter</a></span></p>` : "";
    if (mode !== "flow") {
      root.innerHTML = `${notice}<div class="ob-body ob-${mode}">${mode === "cap" ? capView() : startView()}</div>`;
      root.querySelector("h1")?.setAttribute("tabindex", "-1");
      if (focusedTarget && document.activeElement === document.body) root.querySelector(`[data-target="${focusedTarget}"]`)?.focus({ preventScroll: true });
      return;
    }
    const body = [sportsStep, rhythmStep, privacyStep, goStep][step]();
    const hasShortcut = step === 0 && picked.length > 0;
    root.innerHTML = `${notice}${progress()}${draftSaveFailed ? '<p class="asc-note" role="status">Tes choix restent sur cette page. Leur reprise sur cet appareil est indisponible.</p>' : ''}<div class="ob-body">${body}</div>
      <div class="ob-nav">
        ${step > 0 ? `<button type="button" class="asc-btn asc-btn-ghost" data-back>${icon("chevronLeft")} Retour</button>` : '<span></span>'}
        ${step < LAST_STEP ? `<button type="button" class="asc-btn ${hasShortcut ? "asc-btn-secondary" : "asc-btn-primary"}" data-next>${step === 0 ? (hasShortcut ? "Régler mon rythme" : "Passer") : "Continuer"}</button>` : '<span></span>'}
      </div>`;
    root.querySelector("h1")?.setAttribute("tabindex", "-1");
    if (focusedTarget && document.activeElement === document.body) root.querySelector(`[data-target="${focusedTarget}"]`)?.focus({ preventScroll: true });
  }

  function move(next, shortcut = false) {
    step = next;
    shortPath = shortcut;
    saveDraft();
    render();
    root.querySelector("h1")?.focus();
  }

  function onRadioKey(e) {
    if (operation || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) return;
    const radio = e.target.closest('[role="radio"][data-target]');
    if (!radio || !root.contains(radio) || radio.disabled) return;
    e.preventDefault();
    if (e.key === " ") {
      if (radio.getAttribute("aria-checked") !== "true") radio.click();
      return;
    }
    const radios = [...radio.closest('[role="radiogroup"]').querySelectorAll('[role="radio"]')];
    const direction = ["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : -1;
    const next = radios[(radios.indexOf(radio) + direction + radios.length) % radios.length];
    next.focus();
    next.click();
  }

  function finish(sport = null) {
    const u = window.state?.user;
    if (!u) return;
    if (mode === "start") {
      // B2 C2-01: the first useful action ends the first-run screen for the account, as the first action of Android does: onboardedAt,
      // through the same save as the four steps, and the sport chosen joins the favourites (none dropped, five at most). Cadence and
      // the statistics consent are not touched: nothing was asked about them. onboardingComplete stays unset: the optional heading
      // remains offered on this device after the first session.
      if (sport && window.SPORTS_CONFIG?.[sport] && !picked.includes(sport) && picked.length < 5) u.favoriteSports = [...picked, sport];
      u.onboardedAt = new Date().toISOString();
      offerCap(u.id);
      consentSaveFailed = false;
      return window.saveState?.({ forceCloud: true });
    }
    // The optional heading puts its sport first among the favourites it keeps; it never touches the statistics consent.
    u.favoriteSports = mode === "cap" && capSport ? [capSport, ...picked.filter((s) => s !== capSport)].slice(0, 5) : picked.slice(0, 5);
    u.weeklyGoalSessions = target;
    u.onboardedAt = new Date().toISOString();
    u.onboardingComplete = true; // kept by every server version
    consentSaveFailed = mode === "cap" ? false : window.TitanAnalytics?.setConsent(analytics) !== true;
    const saved = window.saveState?.({ forceCloud: true });
    window.TitanAnalytics?.track("onboarding_completed", { count: picked.length });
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

  async function complete(source) {
    if (operation || !current()) return;
    const task = { view, source, mode, href: source.getAttribute("href"), controls: new Map(), links: new Map(), busy: root.getAttribute("aria-busy") };
    task.cancelled = new Promise(resolve => { task.cancel = resolve; });
    operation = task;
    root.querySelectorAll(".ob-finish-error").forEach(el => el.remove());
    root.querySelectorAll("button, input, select, textarea").forEach(control => {
      task.controls.set(control, control.disabled);
      control.disabled = true;
    });
    root.querySelectorAll("[data-finish], a[data-intent]").forEach(link => {
      task.links.set(link, ["aria-disabled", "tabindex"].map(name => [name, link.getAttribute(name)]));
      link.setAttribute("aria-disabled", "true");
      link.setAttribute("tabindex", "-1");
    });
    root.setAttribute("aria-busy", "true");
    const notice = document.createElement("p");
    notice.className = "asc-small asc-muted";
    notice.setAttribute("role", "status");
    notice.textContent = "Préparation en cours…";
    root.after(notice); // Outside the busy live region so the wait can be announced now.
    task.notice = notice;
    try {
      const saved = finish(sportOf(task.href)); // Includes synchronous local writes, which can throw.
      task.consentFailed = consentSaveFailed;
      // The local journey can continue after a cloud failure or the existing 2.5 s cap.
      await Promise.race([Promise.resolve(saved).catch(() => {}), task.cancelled, new Promise(resolve => { task.timer = setTimeout(resolve, 2500); })]);
      if (!current(task.view) || operation !== task) {
        if (task.view === view && !current(task.view)) start();
        return;
      }
      if (!task.consentFailed) { forgetDraft(task.view); location.href = task.href; return; }
      restore(task);
      source.insertAdjacentHTML("beforebegin", `<p class="asc-note" role="alert">Ton choix de statistiques n’a pas été enregistré. Il vaut pour cette page ; après navigation ou rechargement, l’ancien réglage peut revenir. Vérifie-le dans les Réglages.</p>`);
      root.querySelectorAll("[data-finish]").forEach(link => link.removeAttribute("data-finish"));
      source.textContent = "Continuer";
    } catch {
      if (!current(task.view) || operation !== task) {
        if (task.view === view && !current(task.view)) start();
        return;
      }
      // The first screen never holds the session back: a device that refuses the write still opens what was chosen.
      if (task.mode === "start") { location.href = task.href; return; }
      restore(task);
      const error = document.createElement("p");
      error.className = "asc-note ob-finish-error";
      error.setAttribute("role", "alert");
      error.textContent = "La préparation n’a pas pu se terminer. Réessaie.";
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
  window.addEventListener("pageshow", event => { if (event.persisted) pendingRedirect = null; });

  function start() {
    root = document.getElementById("onboarding");
    if (!root || !window.state?.user || !window.TitanSports) return;
    if (root.dataset.ready && current()) return;
    if (operation) {
      clearTimeout(operation.timer); operation.notice?.remove(); operation.cancel(); operation = null;
    }
    root.querySelectorAll('a').forEach(link => link.removeAttribute('href'));
    root.querySelectorAll('button,input').forEach(control => { control.disabled = true; });
    root.removeAttribute('aria-busy');
    view = null;
    if (window.titanAccountTransition?.active) {
      root.innerHTML = '<p class="asc-note" role="status">Changement de compte en cours…</p>'; return;
    }
    const params = new URLSearchParams(location.search);
    SP().ensure(); // the catalogue tells a real session from a damaged one below
    // An expired or refused confirmation link lands here: say what happened and what to do, once, then clean the address.
    linkNotice = readLinkError() || linkNotice;
    // Already set up (e.g. "Commencer" clicked again from the public site): straight to the QG. An account marked by the first screen
    // of this device, whose optional heading is not answered yet, keeps this page as before (first screen, or the heading after a session).
    const startedHere = Boolean(window.state.user.onboardedAt) && !window.state.user.onboardingComplete && capStillOffered(window.state.user.id);
    if ((window.state.user.onboardedAt || window.state.user.onboardingComplete) && !startedHere && !params.has("again") && !params.has("cap")) {
      forgetDraft({owner:window.state.user.id}); return redirectOnce(intentSport() ? intentHref(intentSport()) : "/aujourdhui");
    }
    // A first session already made and « Plus tard » already said on this device: the heading is not offered again by itself.
    if (!params.has("again") && !params.has("cap") && !linkNotice && sessions().length && saidLater(window.state.user.id)
        && !readDraft({ owner: window.state.user.id, basis: String(window.state.user.onboardedAt || "") })) {
      return redirectOnce(intentSport() ? intentHref(intentSport()) : "/aujourdhui");
    }
    root.dataset.ready = "1";
    document.querySelectorAll("[data-mark]").forEach((el) => (el.innerHTML = window.titanMark?.() || ""));
    SP().ensure();
    const u = window.state.user;
    view = {owner:u.id,client:window.titanClient,epoch:window.titanAccountTransition?.epoch,basis:String(u.onboardedAt || '')};
    draftSaveFailed = false;
    const draft = readDraft(view);
    step = draft?.step ?? 0; query = ''; limitHit = false;
    shortPath = step === LAST_STEP && draft?.shortPath === true;
    picked = Array.isArray(u.favoriteSports) ? u.favoriteSports.filter((s) => window.SPORTS_CONFIG?.[s]).slice(0, 5) : [];
    target = Math.min(7, Math.max(1, parseInt(u.weeklyGoalSessions, 10) || 3));
    if (draft) { picked = draft.sports; target = draft.target; }
    analytics = window.TitanAnalytics?.consent() === "granted";
    // A draft or `?again` resumes the four steps (so does an account change while this page is already in them: the new
    // account starts them afresh); `?cap`, or a first session already made, offers the optional heading; anything else opens
    // on what the person came to do.
    // M1: someone who came to record a given sport and already has a session goes to that form; the optional heading stays offered.
    if (intentSport() && !draft && !params.has("again") && !params.has("cap") && mode !== "flow" && sessions().length) return redirectOnce(intentHref(intentSport()));
    mode = params.has("cap") ? "cap" : draft || params.has("again") || mode === "flow" ? "flow" : sessions().length ? "cap" : "start";
    capSport = sessions()[0]?.sport || picked[0] || null;
    render();
    guestWaiting = 0;
    if (!guest() && mode === "start" && D()?.guestCandidates) {
      const asked = view;
      D().guestCandidates().then((list) => { if (current(asked) && mode === "start" && list.length) { guestWaiting = list.length; render(); } }).catch(() => {});
    }
    if (root.dataset.bound) return;
    root.dataset.bound = '1';
    root.addEventListener("keydown", e => { if (acceptEvent(e)) onRadioKey(e); });
    root.addEventListener("input", (e) => {
      if (!acceptEvent(e)) return;
      if (operation) return;
      if (e.target.id !== "ob-q") return;
      query = e.target.value;
      render();
      const q = document.getElementById("ob-q");
      q.focus();
      q.setSelectionRange(q.value.length, q.value.length);
    });
    root.addEventListener("change", (e) => {
      if (!acceptEvent(e)) return;
      if (operation) return;
      if (e.target.matches("[data-analytics]")) analytics = e.target.checked;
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
      if (b.hasAttribute("data-customize")) {
        mode = "flow";
        query = "";
        return move(0);
      }
      if (b.dataset.capSport) {
        capSport = b.dataset.capSport;
        return render();
      }
      if (b.dataset.pick) {
        const id = b.dataset.pick;
        limitHit = false;
        if (picked.includes(id)) picked = picked.filter((s) => s !== id);
        else if (picked.length < 5) picked.push(id);
        else limitHit = true;
        query = "";
        saveDraft();
        return render();
      }
      if (b.dataset.target) {
        target = Number(b.dataset.target);
        saveDraft();
        return render();
      }
      if (b.hasAttribute("data-next")) {
        return move(Math.min(LAST_STEP, step + 1));
      }
      if (b.hasAttribute("data-first-victory")) {
        return move(LAST_STEP, true);
      }
      if (b.hasAttribute("data-back")) {
        move(shortPath ? 0 : Math.max(0, step - 1));
      }
    });
  }
  // The doors of the first screen follow the server's flags (TITAN LIVE, import) once they arrive.
  window.addEventListener("titan:flags-updated", () => { if (root && mode === "start" && !operation && current() && !root.contains(document.activeElement)) render(); });
  window.addEventListener("titan:history-updated", () => setTimeout(start, 0));
  window.addEventListener("titan:account-changing", start);
  window.addEventListener("titan:account-changed", start);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
  else setTimeout(start, 0);
})();
